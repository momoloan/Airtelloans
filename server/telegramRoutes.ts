import type { Express, Request, Response } from "express";
import { ENV } from "./_core/env";
import { getLoanApplication, setPhoneDecision, setAppIdDecision, setCombinedDecision } from "./db";
import {
  answerCallback,
  editMessageDecision,
  getWebhookInfo,
  setWebhook,
  isTelegramConfigured,
} from "./telegram";

type TelegramUpdate = {
  callback_query?: {
    id: string;
    data?: string;
    message?: { message_id?: number; chat?: { id?: number | string } };
    from?: { id?: number | string };
  };
  message?: { text?: string; chat?: { id?: number | string } };
};

function parseCallback(data: string) {
  const m = data.match(/^(phone|appid)_(approve|reject)_(\d+)$/);
  if (!m) return null;
  return { step: m[1] as "phone" | "appid", decision: m[2] as "approve" | "reject", id: Number(m[3]) };
}

export function registerTelegramRoutes(app: Express) {
  // Telegram webhook: Approve / Reject button taps land here.
  app.post("/api/telegram/webhook", async (req: Request, res: Response) => {
    // Verify secret token when configured.
    const expected = ENV.telegramWebhookSecret;
    if (expected) {
      const got = req.header("x-telegram-bot-api-secret-token");
      if (got !== expected) {
        return res.status(401).json({ ok: false, error: "bad secret" });
      }
    }

    const update = req.body as TelegramUpdate;
    const cb = update.callback_query;
    if (!cb?.data) {
      // Ignore other updates (e.g. /start messages) but acknowledge.
      return res.json({ ok: true });
    }

    const parsed = parseCallback(cb.data);
    if (!parsed) {
      await answerCallback(cb.id, "Unknown button");
      return res.json({ ok: true });
    }

    const chatId = String(cb.message?.chat?.id ?? ENV.telegramChatId ?? "");
    const messageId = cb.message?.message_id;

    try {
      const appRow = await getLoanApplication(parsed.id);
      if (!appRow) {
        await answerCallback(cb.id, "Application not found");
        return res.json({ ok: true });
      }

      const status = parsed.decision === "approve" ? "approved" : "rejected";
      let changed = false;
      if (parsed.step === "phone") {
        // Combined Step 1 sends phone + Loan ID together in one message;
        // one tap approves/rejects that pair. Step 2's Application ID
        // (appid callbacks) is decided separately below.
        changed = await setCombinedDecision(parsed.id, status);
        if (!changed && appRow.loanId) {
          changed = await setPhoneDecision(parsed.id, status);
        }
      } else {
        changed = await setAppIdDecision(parsed.id, status);
      }

      if (!changed) {
        await answerCallback(cb.id, "Already decided");
        return res.json({ ok: true });
      }

      await answerCallback(cb.id, parsed.decision === "approve" ? "Approved ✅" : "Rejected ❌");

      if (messageId) {
        const stepLabel = parsed.step === "phone" ? "Phone & Loan ID (Step 1)" : "Application ID (Step 2)";
        const emoji = parsed.decision === "approve" ? "✅" : "❌";
        const value =
          parsed.step === "phone"
            ? `${appRow.phone ?? ""}${appRow.loanId ? ` • Loan ID ${appRow.loanId}` : ""}`
            : appRow.appId ?? "";
        await editMessageDecision(
          chatId,
          messageId,
          `${emoji} <b>${parsed.decision === "approve" ? "Approved" : "Rejected"}</b> — ${stepLabel}\n` +
            `Application #${parsed.id} • ${escapeHtml(appRow.fullName ?? "")} • ${escapeHtml(value)}`
        );
      }
    } catch (e) {
      console.error("[telegram webhook]", e);
      await answerCallback(cb.id, "Error — please retry");
    }
    return res.json({ ok: true });
  });

  // Helper: register this app's webhook with Telegram (protected by webhook secret if set).
  app.post("/api/telegram/setup-webhook", async (req: Request, res: Response) => {
    const expected = ENV.telegramWebhookSecret;
    if (expected && req.header("x-telegram-bot-api-secret-token") !== expected) {
      return res.status(401).json({ ok: false, error: "bad secret" });
    }
    if (!isTelegramConfigured()) {
      return res.status(400).json({ ok: false, error: "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured" });
    }
    const proto = req.header("x-forwarded-proto") || req.protocol;
    const host = req.header("x-forwarded-host") || req.get("host");
    const url = `${proto}://${host}/api/telegram/webhook`;
    const result = await setWebhook(url);
    return res.json({ ok: result.ok, url, description: result.description });
  });

  app.get("/api/telegram/webhook-info", async (_req: Request, res: Response) => {
    const expected = ENV.telegramWebhookSecret;
    if (expected && _req.header("x-telegram-bot-api-secret-token") !== expected) {
      return res.status(401).json({ ok: false, error: "bad secret" });
    }
    if (!ENV.telegramBotToken) {
      return res.json({ ok: false, error: "TELEGRAM_BOT_TOKEN not configured" });
    }
    const info = await getWebhookInfo();
    return res.json({ ok: true, info });
  });
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
