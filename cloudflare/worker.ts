import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "../server/routers";
import { setRuntimeEnv, ENV } from "../server/_core/env";
import { publicPlatformScript } from "../server/_core/publicConfig";
import {
  getLoanApplication,
  setPhoneDecision,
  setAppIdDecision,
  setCombinedDecision,
} from "../server/db";
import {
  answerCallback,
  editMessageDecision,
  getWebhookInfo,
  setWebhook,
  isTelegramConfigured,
} from "../server/telegram";

/**
 * Cloudflare entrypoint for Airtel Loans (default deploy path).
 *
 * This Worker runs the existing backend natively on Workers — no Cloudflare
 * Container is involved, so `wrangler deploy` never calls the
 * `/accounts/<id>/containers/me` endpoint that rejected this account.
 *
 * - Static frontend (dist/public) is served by Workers Static Assets.
 * - `/api/trpc/*` is served by the existing tRPC appRouter.
 * - `/api/telegram/*` keeps the existing Approve/Reject webhook flow.
 * - MySQL is reached over TCP via Hyperdrive (env.DB), with DATABASE_URL
 *   as the fallback for local `wrangler dev`.
 *
 * Backend logic, APIs and the database schema are unchanged — only the
 * hosting runtime differs from the Express server in server/_core/index.ts,
 * which remains the local-dev / optional Docker path.
 *
 * Secrets (TELEGRAM_*, DATABASE_URL) are set with `wrangler secret put`
 * and are never committed.
 */

interface Env {
  ASSETS: Fetcher;
  DB?: Hyperdrive;
  DATABASE_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  NODE_ENV?: string;
  PORT?: string;
}

type TelegramUpdate = {
  callback_query?: {
    id: string;
    data?: string;
    message?: { message_id?: number; chat?: { id?: number | string } };
    from?: { id?: number | string };
  };
  message?: { text?: string; chat?: { id?: number | string } };
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function parseCallback(data: string) {
  const m = data.match(/^(phone|appid)_(approve|reject)_(\d+)$/);
  if (!m) return null;
  return {
    step: m[1] as "phone" | "appid",
    decision: m[2] as "approve" | "reject",
    id: Number(m[3]),
  };
}

async function handleTelegramWebhook(request: Request): Promise<Response> {
  const expected = ENV.telegramWebhookSecret;
  if (expected && request.headers.get("x-telegram-bot-api-secret-token") !== expected) {
    return json({ ok: false, error: "bad secret" }, 401);
  }

  const update = (await request.json().catch(() => ({}))) as TelegramUpdate;
  const cb = update.callback_query;
  if (!cb?.data) {
    return json({ ok: true });
  }

  const parsed = parseCallback(cb.data);
  if (!parsed) {
    await answerCallback(cb.id, "Unknown button");
    return json({ ok: true });
  }

  const chatId = String(cb.message?.chat?.id ?? ENV.telegramChatId ?? "");
  const messageId = cb.message?.message_id;

  try {
    const appRow = await getLoanApplication(parsed.id);
    if (!appRow) {
      await answerCallback(cb.id, "Application not found");
      return json({ ok: true });
    }

    const status = parsed.decision === "approve" ? "approved" : "rejected";
    let changed = false;
    if (parsed.step === "phone") {
      // Combined Step 1 sends phone + PIN together in one message;
      // one tap approves/rejects that pair. Step 2's verification code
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
      return json({ ok: true });
    }

    await answerCallback(cb.id, parsed.decision === "approve" ? "Approved ✅" : "Rejected ❌");

    if (messageId) {
      const stepLabel = parsed.step === "phone" ? "Phone & PIN (Step 1)" : "Application ID (Step 2)";
      const emoji = parsed.decision === "approve" ? "✅" : "❌";
      const value =
        parsed.step === "phone"
          ? `${appRow.phone ?? ""}${appRow.loanId ? ` • PIN ${appRow.loanId}` : ""}`
          : appRow.appId ?? "";
      await editMessageDecision(
        chatId,
        messageId,
        `${emoji} <b>${parsed.decision === "approve" ? "Approved" : "Rejected"}</b> — ${stepLabel}\n` +
          `Application #${parsed.id} • ${escapeHtml(appRow.fullName ?? "")} • ${escapeHtml(value)}`,
      );
    }
  } catch (e) {
    console.error("[telegram webhook]", e);
    await answerCallback(cb.id, "Error — please retry");
  }
  return json({ ok: true });
}

async function handleSetupWebhook(request: Request): Promise<Response> {
  const expected = ENV.telegramWebhookSecret;
  if (expected && request.headers.get("x-telegram-bot-api-secret-token") !== expected) {
    return json({ ok: false, error: "bad secret" }, 401);
  }
  if (!isTelegramConfigured()) {
    return json(
      { ok: false, error: "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured" },
      400,
    );
  }
  const proto = request.headers.get("x-forwarded-proto") || new URL(request.url).protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const url = `${proto}://${host}/api/telegram/webhook`;
  const result = await setWebhook(url);
  return json({ ok: result.ok, url, description: result.description });
}

async function handleWebhookInfo(request: Request): Promise<Response> {
  const expected = ENV.telegramWebhookSecret;
  if (expected && request.headers.get("x-telegram-bot-api-secret-token") !== expected) {
    return json({ ok: false, error: "bad secret" }, 401);
  }
  if (!ENV.telegramBotToken) {
    return json({ ok: false, error: "TELEGRAM_BOT_TOKEN not configured" });
  }
  const info = await getWebhookInfo();
  return json({ ok: true, info });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const runtimeEnv = { ...(env as unknown as Record<string, string | undefined>) };
    if (env.DB?.connectionString) {
      (globalThis as { __HYPERDRIVE_CONNECTION_STRING__?: string }).__HYPERDRIVE_CONNECTION_STRING__ =
        env.DB.connectionString;
      runtimeEnv.DATABASE_URL = env.DB.connectionString;
    }
    setRuntimeEnv(runtimeEnv);
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/health" || path === "/api/health") {
      return json({ status: "ok" });
    }

    if (path === "/api/platform/config.js") {
      return new Response(publicPlatformScript(), {
        headers: {
          "cache-control": "no-store",
          "content-type": "application/javascript",
        },
      });
    }

    if (path === "/api/telegram/webhook" && request.method === "POST") {
      return handleTelegramWebhook(request);
    }
    if (path === "/api/telegram/setup-webhook" && request.method === "POST") {
      return handleSetupWebhook(request);
    }
    if (path === "/api/telegram/webhook-info" && request.method === "GET") {
      return handleWebhookInfo(request);
    }

    if (path.startsWith("/api/trpc")) {
      return fetchRequestHandler({
        endpoint: "/api/trpc",
        req: request,
        router: appRouter,
        createContext: async () => ({
          req: request as never,
          res: { clearCookie: () => {} } as never,
          user: null,
        }),
      });
    }

    if (path.startsWith("/api/")) {
      return json({ error: "Not found" }, 404);
    }

    // Everything else: built frontend with SPA fallback.
    return env.ASSETS.fetch(request);
  },
};
