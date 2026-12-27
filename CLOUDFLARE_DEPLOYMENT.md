# Cloudflare deployment — Airtel Loans

This project runs on Cloudflare in two parts. Nothing about the app itself changes: the same React frontend, Express + tRPC backend, MySQL database, and Telegram approval flow are reused.

- **Frontend** — `dist/public` is served by Workers Static Assets (with SPA fallback, so `/step1`, `/step2`, etc. load correctly).
- **Backend** — all `/api/*` requests are forwarded by the Worker (`cloudflare/worker.ts`) to a single Cloudflare Container (`LoanAppContainer`) running the existing Express server from `./Dockerfile`. The container needs outbound internet to reach MySQL and the Telegram Bot API.

```
Browser ──► Worker ──┬─► Static Assets (frontend)
                     └─► /api/* ──► Container (Express :3000) ──► MySQL + Telegram
```

## Prerequisites

- A Cloudflare account with Workers Paid (Containers are a paid feature) — or at least Workers access enabled on the account.
- Node.js 22+ and pnpm 10 (`package.json` pins `pnpm@10.18.0` via Corepack).
- Docker running locally — `wrangler deploy` builds the container image from `./Dockerfile` (linux/amd64) and pushes it to Cloudflare.
- Your existing MySQL `DATABASE_URL` and Telegram bot credentials. These stay secret; they are never committed.

## Secrets (never commit real values)

Set these once per Cloudflare account/environment with Wrangler. The Worker passes them into the container at startup:

```bash
pnpm wrangler secret put DATABASE_URL
pnpm wrangler secret put TELEGRAM_BOT_TOKEN
pnpm wrangler secret put TELEGRAM_CHAT_ID
pnpm wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

Each command prompts for the value interactively. Placeholders only are in `.dev.vars.example` (local) and `.env.example` (Docker/Node runs).

For local Cloudflare development, copy `.dev.vars.example` to `.dev.vars` and fill it in — `.dev.vars` is git-ignored.

## Deploy

```bash
# 1. Build frontend + backend exactly as production does today
pnpm build

# 2. (Optional, recommended first time) validate without deploying
pnpm cf:deploy:dry-run

# 3. Deploy Worker + Static Assets + Container image
pnpm cf:deploy
```

`cf:deploy` is `pnpm build && wrangler deploy`. Wrangler reads `wrangler.jsonc`:

- `main: cloudflare/worker.ts` — the routing Worker + `LoanAppContainer` Durable Object.
- `assets.directory: ./dist/public`, SPA fallback, `run_worker_first: ["/api/*"]` so API calls always reach the Worker/container first.
- `containers[0]` — `LoanAppContainer`, durable-object scheduling, image built from `./Dockerfile`.
- `vars.NODE_ENV=production` — non-secret config only. Everything sensitive goes through `wrangler secret put`.

## After deploying

1. **Telegram webhook** — point Telegram at the new public URL, e.g.:

   ```bash
   curl -X POST https://<your-worker-domain>/api/telegram/setup-webhook \
     -H "x-telegram-bot-api-secret-token: <TELEGRAM_WEBHOOK_SECRET>"
   ```

   This registers `https://<your-worker-domain>/api/telegram/webhook`. Approve/Reject button taps then land on the container as before — no code change.

2. **Health check** — `GET /api/health` on the worker domain proxies to the container; the container readiness probe is `GET /health` on port 3000 inside the container.

3. **Logs** — `pnpm wrangler tail` for Worker/container logs while testing.

## Local development

| Command | What it does |
|---|---|
| `pnpm dev` | Existing Express + Vite dev server (unchanged) |
| `pnpm cf:dev` | Builds, then runs the real Worker + Static Assets locally via `wrangler dev` (container is mocked/stubbed locally unless Docker emulation is enabled) |
| `pnpm cf:check` | Type-checks `cloudflare/worker.ts` against `@cloudflare/workers-types` |
| `pnpm cf:types` | Regenerates `cloudflare/worker-env.d.ts` from `wrangler.jsonc` (git-ignored) |
| `pnpm check` | Existing app/server type-check (unchanged) |

## Notes & limits

- A single named container instance (`getByName("loan-app")`) backs all `/api/*` traffic, matching today's single-server behaviour. The container sleeps after 5 minutes idle and wakes on the next request (first request after sleep may take a few seconds while it boots and passes `/health`).
- MySQL stays external — the container reaches it over the internet via `DATABASE_URL`. Make sure the database allows connections from Cloudflare egress IPs, or front it with a tunnel/VPC-style access if your provider requires it.
- Do not put real secrets in `wrangler.jsonc` `vars`, `.dev.vars.example`, or `.env.example`.

## Troubleshooting: failed at `/accounts/<id>/containers/me`

This is the failure from the 2026-12-27 Workers Builds log. Read it in order, because the two messages mean different things.

1. **`FromPlatformFlagConstDisallowed: FROM --platform flag should not use constant value "linux/amd64"`** — a warning only, and already fixed in this repo. The `Dockerfile` no longer hard-codes `--platform=linux/amd64`; Wrangler / Workers Builds builds the image for `linux/amd64` itself, which is what Cloudflare Containers require. Pull the latest commit before retrying so this warning disappears.
2. **`Untagged:` / `Deleted: sha256:...`** — Wrangler cleaning up its temporary local image after the build. Normal, not an error.
3. **`A request to the Cloudflare API (/accounts/f3e25705703945618e53652fa165b686/containers/me) failed.`** — the real failure. Your Docker image built successfully; the deploy then failed at a Cloudflare account API call. That is an account / token / plan permission step, not application code. The pasted log excerpt omitted the HTTP status and response body, so confirm the exact cause with the checks below before assuming one cause.

Run these checks on the same Cloudflare account (`f3e25705703945618e53652fa165b686`), in this order:

```bash
# 1. Confirm you are deploying to the right account and that the token
#    actually has the containers (write) scope. If it is missing, log out
#    and log back in so Wrangler re-issues a token with current scopes.
pnpm wrangler whoami
pnpm wrangler login        # only if containers (write) is absent above

# 2. Confirm the account has a Workers Paid plan enabled.
#    Cloudflare Containers are a paid feature; a free Workers account
#    cannot create container applications. Check in the dashboard under
#    Workers & Pages > account plan, then enable Workers Paid if needed.

# 3. Retry the deploy (Workers Builds: push to the production branch,
#    or run locally with Docker running):
pnpm cf:deploy
```

If it still fails at the same endpoint, open the full Wrangler log (`Logs were written to "/opt/buildhome/..."` in Workers Builds, or `.wrangler/logs/` locally) and look for the HTTP status and body on the `/containers/me` request — `401/403` points to token scope/account permissions, while a plan-related message points to Workers Paid. Do not change application code for either case.

Your `wrangler.jsonc` container shape was verified against the current official docs and needs no change: `class_name: "LoanAppContainer"`, `scheduling_policy: "durable_object"`, named `images.base` built from `./Dockerfile`, a `LOAN_APP_CONTAINER` Durable Object binding, and a SQLite `exports` entry — with the class name matching across all three places and `cloudflare/worker.ts`.
