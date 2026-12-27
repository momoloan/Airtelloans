// Platform values are read at use time. See the Webdev service/authentication skills.
//
// The same server code runs in two runtimes:
// - Node/Express (local dev and the optional Docker container path), where
//   values come from process.env.
// - Cloudflare Workers (the default `wrangler deploy` path in
//   cloudflare/worker.ts), where there is no process.env: the Worker calls
//   setRuntimeEnv() with its bindings/secrets on every request.
let runtimeEnv: Record<string, string | undefined> | undefined;

export function setRuntimeEnv(env: Record<string, string | undefined>): void {
  runtimeEnv = env;
}

function read(key: string): string {
  if (runtimeEnv && key in runtimeEnv) return runtimeEnv[key] ?? "";
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[key] ?? "";
}

export const ENV = {
  get appId() { return read("MANUS_PROJECT_ID"); },
  get cookieSecret() { return read("MANUS_JWT_SECRET"); },
  get databaseUrl() { return read("DATABASE_URL"); },
  get oAuthServerUrl() { return read("MANUS_OAUTH_API_URL"); },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() { return read("OWNER_OPEN_ID"); },
  get isProduction() { return read("NODE_ENV") === "production"; },
  get forgeApiUrl() { return read("MANUS_API_URL"); },
  get forgeApiKey() { return read("MANUS_API_KEY"); },
  get telegramBotToken() { return read("TELEGRAM_BOT_TOKEN"); },
  get telegramChatId() { return read("TELEGRAM_CHAT_ID"); },
  get telegramWebhookSecret() { return read("TELEGRAM_WEBHOOK_SECRET"); },
};
