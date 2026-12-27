import { ENV } from "./_core/env";

function api(method: string, body?: unknown) {
  const token = ENV.telegramBotToken;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  return fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function isTelegramConfigured() {
  return Boolean(ENV.telegramBotToken && ENV.telegramChatId);
}

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? `$${n.toLocaleString("en-US")}` : String(v ?? "");
}

function calcMonthly(principal: number, months: number) {
  const r = 0.05;
  const n = Math.max(1, months || 12);
  const factor = Math.pow(1 + r, n);
  return (principal * r * factor) / (factor - 1);
}

type AppRow = {
  id: number;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  loanId?: string | null;
  appId?: string | null;
  loanAmount?: string | null;
  calcAmount?: number | null;
  calcTerm?: number | null;
  employer?: string | null;
  jobTitle?: string | null;
  monthlyIncome?: string | null;
};

export async function sendPhoneApproval(app: AppRow) {
  const chatId = ENV.telegramChatId;
  const amount = Number(app.loanAmount) || app.calcAmount || 0;
  const term = app.calcTerm || 12;
  const monthly = calcMonthly(amount, term);
  const text = [
    `📱 <b>New phone number — Step 1</b>`,
    ``,
    `<b>Name:</b> ${escapeHtml(app.fullName ?? "—")}`,
    `<b>Email:</b> ${escapeHtml(app.email ?? "—")}`,
    `<b>Phone:</b> ${escapeHtml(app.phone ?? "—")}`,
    `<b>Employer:</b> ${escapeHtml(app.employer ?? "—")} — ${escapeHtml(app.jobTitle ?? "")}`,
    `<b>Monthly income:</b> ${money(app.monthlyIncome)}`,
    `<b>Loan:</b> ${money(amount)} over ${term} months`,
    `<b>Repayment:</b> $${monthly.toFixed(2)}/month (5% per month)`,
    ``,
    `Application #${app.id} — tap a button:`,
  ].join("\n");

  const res = await api("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        { text: "✅ Approve", callback_data: `phone_approve_${app.id}` },
        { text: "❌ Reject", callback_data: `phone_reject_${app.id}` },
      ]],
    },
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) {
    throw new Error(`Telegram sendMessage failed: ${json.description || res.status}`);
  }
  return { chatId: String(chatId), messageId: json.result?.message_id as number };
}

export async function sendAppIdApproval(app: AppRow) {
  const chatId = ENV.telegramChatId;
  const amount = Number(app.loanAmount) || app.calcAmount || 0;
  const term = app.calcTerm || 12;
  const monthly = calcMonthly(amount, term);
  const text = [
    `🆔 <b>Application ID entered — Step 2</b>`,
    ``,
    `<b>Name:</b> ${escapeHtml(app.fullName ?? "—")}`,
    `<b>Phone:</b> ${escapeHtml(app.phone ?? "—")}`,
    `<b>Loan ID (Step 1):</b> <code>${escapeHtml(app.loanId ?? "—")}</code>`,
    `<b>Application ID:</b> <code>${escapeHtml(app.appId ?? "—")}</code>`,
    `<b>Loan:</b> ${money(amount)} over ${term} months`,
    `<b>Repayment:</b> $${monthly.toFixed(2)}/month (5% per month)`,
    ``,
    `Application #${app.id} — tap a button:`,
  ].join("\n");

  const res = await api("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        { text: "✅ Approve", callback_data: `appid_approve_${app.id}` },
        { text: "❌ Reject", callback_data: `appid_reject_${app.id}` },
      ]],
    },
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) {
    throw new Error(`Telegram sendMessage failed: ${json.description || res.status}`);
  }
  return { chatId: String(chatId), messageId: json.result?.message_id as number };
}

export async function sendPhoneAndLoanIdApproval(app: AppRow) {
  const chatId = ENV.telegramChatId;
  const amount = Number(app.loanAmount) || app.calcAmount || 0;
  const term = app.calcTerm || 12;
  const monthly = calcMonthly(amount, term);
  const text = [
    `📱🆔 <b>Phone number + Loan ID — Step 1</b>`,
    ``,
    `<b>Name:</b> ${escapeHtml(app.fullName ?? "—")}`,
    `<b>Email:</b> ${escapeHtml(app.email ?? "—")}`,
    `<b>Phone:</b> ${escapeHtml(app.phone ?? "—")}`,
    `<b>Loan ID:</b> <code>${escapeHtml(app.loanId ?? "—")}</code>`,
    `<b>Employer:</b> ${escapeHtml(app.employer ?? "—")} — ${escapeHtml(app.jobTitle ?? "")}`,
    `<b>Monthly income:</b> ${money(app.monthlyIncome)}`,
    `<b>Loan:</b> ${money(amount)} over ${term} months`,
    `<b>Repayment:</b> $${monthly.toFixed(2)}/month (5% per month)`,
    ``,
    `Application #${app.id} — tap a button to proceed to Step 2:`,
  ].join("\n");

  const res = await api("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [[
        { text: "✅ Approve", callback_data: `phone_approve_${app.id}` },
        { text: "❌ Reject", callback_data: `phone_reject_${app.id}` },
      ]],
    },
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) {
    throw new Error(`Telegram sendMessage failed: ${json.description || res.status}`);
  }
  return { chatId: String(chatId), messageId: json.result?.message_id as number };
}

export async function answerCallback(callbackQueryId: string, text: string) {
  try {
    await api("answerCallbackQuery", { callback_query_id: callbackQueryId, text });
  } catch {}
}

export async function editMessageDecision(chatId: string, messageId: number, decisionText: string) {
  try {
    await api("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: [] },
    });
  } catch {}
  try {
    await api("sendMessage", {
      chat_id: chatId,
      text: decisionText,
      parse_mode: "HTML",
    });
  } catch {}
}

export async function setWebhook(url: string) {
  const body: Record<string, unknown> = {
    url,
    allowed_updates: ["callback_query", "message"],
  };
  if (ENV.telegramWebhookSecret) body.secret_token = ENV.telegramWebhookSecret;
  const res = await api("setWebhook", body);
  const json: any = await res.json().catch(() => ({}));
  return { ok: res.ok && json.ok, description: json.description || "" };
}

export async function getWebhookInfo() {
  const res = await api("getWebhookInfo");
  const json: any = await res.json().catch(() => ({}));
  return json.result ?? json;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
