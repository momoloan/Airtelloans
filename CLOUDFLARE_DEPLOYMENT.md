# Cloudflare deployment — Airtel Loans

This project runs entirely on Cloudflare Workers. Nothing about the app itself changes: the same React frontend, tRPC backend, MySQL database, and Telegram approval flow are reused.

- **Frontend** — `dist/public` is served by Workers Static Assets (with SPA fallback, so `/step1`, `/step2`, etc. load correctly).
- **Backend** — the Worker (`cloudflare/worker.ts`) runs the existing tRPC `appRouter` and Telegram webhook handlers natively, and reaches MySQL over TCP through Hyperdrive. There is no Cloudflare Container in the default deploy path, so `wrangler deploy` never calls the `/accounts/<id>/containers/me` endpoint.

```
Browser ──► Worker ──┬─► Static Assets (frontend)
                     ├─► /api/trpc/* ──► appRouter ──► MySQL (Hyperdrive)
                     └─► /api/telegram/* ──► webhook ──► MySQL + Telegram API
```

The previous Container-based setup (Dockerfile + Durable Object) was removed from the default path after repeated `/containers/me` rejections on account `f3e25705703945618e53652fa165b686`. The Express server in `server/_core/index.ts` is unchanged and remains the local-dev path; the `Dockerfile` is kept only for reference and is no longer built by `wrangler deploy`.

## Prerequisites

- A Cloudflare account with Workers access. Workers Paid is recommended for Hyperdrive limits, but the deploy itself no longer requires the Containers entitlement.
- Node.js 22+ and pnpm 10 (`package.json` pins `pnpm@10.18.0` via Corepack).
- A MySQL database reachable from Hyperdrive, plus Telegram bot credentials. These stay secret; they are never committed.
- Docker is **not** required for the Cloudflare deploy anymore.

## One-time setup: Hyperdrive

Workers cannot open raw TCP connections to MySQL, so the Worker reaches the database through Hyperdrive. Create one Hyperdrive config pointing at your existing MySQL `DATABASE_URL`, then put its ID in `wrangler.jsonc`:

```bash
# Create the Hyperdrive config (uses your existing MySQL origin)
pnpm wrangler hyperdrive create airtel-loans-mysql --connection-string "mysql://user:password@host:3306/database"
```

Copy the returned config ID into `wrangler.jsonc` under `hyperdrive[0].id` (replacing `REPLACE_WITH_HYPERDRIVE_ID`), and set `hyperdrive[0].localConnectionString` to your local MySQL URL for `wrangler dev`. Commit only the ID — never a real password. The Worker injects `env.DB.connectionString` as `DATABASE_URL` for the existing Drizzle/mysql2 layer at request time.

## Secrets (never commit real values)

Set these once per Cloudflare account/environment with Wrangler. The Worker reads them directly at request time:

```bash
pnpm wrangler secret put TELEGRAM_BOT_TOKEN
pnpm wrangler secret put TELEGRAM_CHAT_ID
pnpm wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

`DATABASE_URL` is only needed as a fallback for local `wrangler dev` (via `.dev.vars`); in production the Hyperdrive connection string takes precedence. Placeholders only are in `.dev.vars.example` (local) and `.env.example` (Node runs).

For local Cloudflare development, copy `.dev.vars.example` to `.dev.vars` and fill it in — `.dev.vars` is git-ignored.

## Deploy

```bash
# 1. Build frontend + backend exactly as production does today
pnpm build

# 2. (Optional, recommended first time) validate without deploying
pnpm cf:deploy:dry-run

# 3. Deploy Worker + Static Assets
pnpm cf:deploy
```

`cf:deploy` is `pnpm build && wrangler deploy`. Wrangler reads `wrangler.jsonc`:

- `main: cloudflare/worker.ts` — serves `/api/trpc/*` and `/api/telegram/*`, everything else falls through to assets.
- `compatibility_flags: ["nodejs_compat"]` — required by the shared server code (mysql2, drizzle-orm) bundled into the Worker.
- `assets.directory: ./dist/public`, SPA fallback, `run_worker_first: ["/api/*"]` so API calls always reach the Worker first.
- `hyperdrive[0]` — `DB` binding to your MySQL origin.
- `vars.NODE_ENV=production` — non-secret config only. Everything sensitive goes through `wrangler secret put` or Hyperdrive.

In Workers Builds, set **Build command** to `pnpm build`, **Deploy command** to `npx wrangler deploy`, and **production branch** to `main`. No Docker build step runs anymore.

## After deploying

1. **Telegram webhook** — point Telegram at the new public URL, e.g.:

   ```bash
   curl -X POST https://<your-worker-domain>/api/telegram/setup-webhook \
     -H "x-telegram-bot-api-secret-token: <TELEGRAM_WEBHOOK_SECRET>"
   ```

   This registers `https://<your-worker-domain>/api/telegram/webhook`. Approve/Reject button taps then land on the Worker as before — no code change.

2. **Health check** — `GET /api/health` on the worker domain returns `{ "status": "ok" }` from the Worker itself.

3. **Logs** — `pnpm wrangler tail` for Worker logs while testing.

## Local development

| Command | What it does |
|---|---|
| `pnpm dev` | Existing Express + Vite dev server (unchanged) |
| `pnpm cf:dev` | Builds, then runs the real Worker + Static Assets locally via `wrangler dev` (MySQL via the Hyperdrive local connection string) |
| `pnpm cf:check` | Type-checks `cloudflare/worker.ts` together with the shared `server/`, `shared/`, and `drizzle/` code it imports |
| `pnpm cf:types` | Regenerates `cloudflare/worker-env.d.ts` from `wrangler.jsonc` (git-ignored) |
| `pnpm check` | Existing app/server type-check (unchanged) |

## Notes & limits

- The Worker is stateless; all loan state lives in MySQL exactly as before. There is no container sleep/wake delay — `/api/*` responds immediately.
- MySQL stays external — Hyperdrive reaches it over the internet. Make sure the database allows connections from Cloudflare egress IPs (Hyperdrive opens connections from Cloudflare's network), or front it with a tunnel if your provider requires it.
- `auth.me` / `auth.logout` and `system.notifyOwner` remain in the shared router for compatibility; on the Worker, `auth.me` returns `null` (no Manus OAuth session) and `notifyOwner` requires an admin session, so both behave as no-ops for public visitors.
- Do not put real secrets in `wrangler.jsonc` `vars`, `.dev.vars.example`, or `.env.example`.

## Troubleshooting: the old `/accounts/<id>/containers/me` failure

The 2026-12-27 Workers Builds logs failed at `GET /accounts/f3e25705703945618e53652fa165b686/containers/me` after the Docker image built successfully. That endpoint only exists on the Containers deploy path; Cloudflare's tracker documents the opaque 403 there when an account is not entitled to Containers, and it kept rejecting this account across retries. The fix applied in this repo is architectural: the default deploy no longer uses Containers at all (see the diagram above), so that endpoint is never called. If you ever reintroduce a `containers` block in `wrangler.jsonc`, you must first confirm Workers Paid is active **and** Containers is enabled (Workers & Pages > Containers > Enable Containers) on the account, and that the Workers Builds API token has Containers: Edit — otherwise the same failure returns.
