import { DurableObject } from "cloudflare:workers";

/**
 * Cloudflare entrypoint for Warm Brass Loans.
 *
 * - Static frontend (dist/public) is served by Workers Static Assets.
 * - All /api/* requests (tRPC + Telegram webhook) are forwarded to a
 *   single Cloudflare Container running the existing Express server
 *   from ./Dockerfile. Backend logic, APIs and DB connections are
 *   unchanged — only the hosting environment differs.
 *
 * Secrets (TELEGRAM_*, DATABASE_URL) are set with `wrangler secret put`
 * and passed into the container when it starts. They are never committed.
 */

const CONTAINER_PORT = 3000;
const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;

interface ContainerEnv {
  DATABASE_URL?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  NODE_ENV?: string;
  PORT?: string;
}

interface Env extends ContainerEnv {
  LOAN_APP_CONTAINER: DurableObjectNamespace<LoanAppContainer>;
  ASSETS: Fetcher;
}

export class LoanAppContainer extends DurableObject<Env> {
  private starting: Promise<void> | undefined;
  private monitoring: Promise<void> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = this.ctx.container;
    if (container?.running) {
      void this.ctx.blockConcurrencyWhile(() =>
        container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS),
      );
      this.observeExit();
    }
  }

  async fetch(request: Request): Promise<Response> {
    this.starting ??= this.startAndWaitForPort().finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    const container = this.ctx.container;
    if (!container) {
      return new Response("Container not available", { status: 503 });
    }

    const url = new URL(request.url);
    url.protocol = "http:";
    url.host = "container";
    const forwarded = new Request(url, request);
    forwarded.headers.delete("host");
    return container.getTcpPort(CONTAINER_PORT).fetch(forwarded);
  }

  private async startAndWaitForPort(): Promise<void> {
    const container = this.ctx.container;
    if (!container) {
      throw new Error("Durable Object container API is not available");
    }

    if (!container.running) {
      const env = this.env;
      container.start({
        image: container.images.base,
        instance: "basic",
        // The Express server needs outbound internet for the Telegram
        // Bot API and to reach the external MySQL database.
        enableInternet: true,
        env: {
          NODE_ENV: env.NODE_ENV ?? "production",
          PORT: String(CONTAINER_PORT),
          DATABASE_URL: env.DATABASE_URL ?? "",
          TELEGRAM_BOT_TOKEN: env.TELEGRAM_BOT_TOKEN ?? "",
          TELEGRAM_CHAT_ID: env.TELEGRAM_CHAT_ID ?? "",
          TELEGRAM_WEBHOOK_SECRET: env.TELEGRAM_WEBHOOK_SECRET ?? "",
        },
      });
    }
    this.observeExit();
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const port = container.getTcpPort(CONTAINER_PORT);
    for (let attempt = 0; attempt < 150; attempt++) {
      try {
        const response = await port.fetch("http://container/health", {
          signal: AbortSignal.timeout(1000),
        });
        await response.body?.cancel();
        if (response.ok) return;
      } catch {
        // Container still booting — retry the readiness probe only.
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error("Container did not become ready on port 3000");
  }

  private observeExit(): void {
    if (this.monitoring) return;
    const container = this.ctx.container;
    if (!container) return;
    this.monitoring = container
      .monitor()
      .then(() => console.log("Loan app container exited"))
      .catch((error: unknown) => console.error("Loan app container failed:", error))
      .finally(() => {
        this.monitoring = undefined;
      });
    this.ctx.waitUntil(this.monitoring);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Backend: Express + tRPC + Telegram webhook run in the container.
    // A single named instance keeps the app stateful-safe with MySQL.
    if (url.pathname.startsWith("/api/")) {
      const stub = env.LOAN_APP_CONTAINER.getByName("loan-app");
      return stub.fetch(request);
    }

    // Everything else: built frontend with SPA fallback.
    return env.ASSETS.fetch(request);
  },
};
