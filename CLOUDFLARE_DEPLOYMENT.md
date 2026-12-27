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

This is the failure from the 2026-12-27 Workers Builds logs. Read it in order, because the messages mean different things. Note the 06:18 retry log: the platform warning is gone and the image exported successfully (`#14 DONE`), so the Dockerfile fix is confirmed working — the remaining failure is the account API call after the build.

1. **`FromPlatformFlagConstDisallowed: FROM --platform flag should not use constant value "linux/amd64"`** — a warning only, already fixed in this repo. The `Dockerfile` no longer hard-codes `--platform=linux/amd64`; Wrangler / Workers Builds builds the image for `linux/amd64` itself, which is what Cloudflare Containers require.
2. **`Untagged:` / `Deleted: sha256:...`** — Wrangler cleaning up its temporary local image after the build. Normal, not an error.
3. **`A request to the Cloudflare API (/accounts/f3e25705703945618e53652fa165b686/containers/me) failed.`** — the real failure. Your Docker image built successfully; the deploy then failed when Wrangler checked the account against the Containers service. That is an account entitlement / build-token permission step, not application code, and no repository change can grant it. Work through the two checks below in order.

### Check 1 — Enable Containers on this account (required, most likely cause)

Cloudflare Containers are only available on the Workers Paid plan ($5/month), and paying alone is not always enough: the account must also have Containers enabled. Cloudflare's own tracker documents this exact failure — an opaque 403 "Authentication error" at `/containers/me` after the image builds — when the account is not entitled, and a December 2026 community case shows the identical error persisting after upgrading to Workers Paid until Containers was enabled. Do these steps in the dashboard for account `f3e25705703945618e53652fa165b686`, in order:

1. **Billing > Subscriptions** — confirm a Workers Paid subscription is active (not Free). If it shows Free, upgrade to Workers Paid first.
2. **Workers & Pages > Containers** — click **Enable Containers** if prompted. If the page still shows a "Purchase Workers Paid" prompt even though Billing shows Workers Paid active, that is a Cloudflare-side enablement lag: open a support ticket and ask staff to enable Containers on account `f3e25705703945618e53652fa165b686`, quoting the failing request `GET /accounts/f3e25705703945618e53652fa165b686/containers/me` during `wrangler deploy`.
3. Retry the build only after the Containers page no longer shows the purchase/enable prompt.

### Check 2 — Workers Builds API token permissions

Your deploys run in Workers Builds (`/opt/buildhome/...` in the log), which does **not** use your local `wrangler login` session. It authenticates with the build API token configured for the Worker. If a custom token is selected and it lacks Containers permission for this account, the Worker upload can succeed while `/containers/me` is rejected.

1. Dashboard → **Workers & Pages** → `warm-brass-loans` → **Settings > Build**.
2. Under **API token**, either leave the Cloudflare-generated default token selected, or select/create an account API token for account `f3e25705703945618e53652fa165b686` that includes **Containers: Edit** (plus Workers Scripts: Edit so the deploy can upload the Worker). Save.
3. Confirm the **Deploy command** is the full deploy — `npx wrangler deploy` (or `pnpm cf:deploy`). Do not use `wrangler versions upload` for production: it publishes named images but does not activate the Worker or roll out container instances.
4. Confirm the **Build command** is `pnpm build` (the frontend must exist in `dist/public` before deploy) and the **production branch** is `main`.

### Retry

Push to `main` (or use **Retry build** in Workers Builds) and watch for the image push step after `#14 DONE`. To confirm the account itself works outside CI, run locally with Docker running:

```bash
pnpm wrangler whoami              # token must list containers (write)
pnpm wrangler containers list     # succeeds only on a Paid-plan account
pnpm cf:deploy
```

If it still fails at the same endpoint, open the full Wrangler log (`/opt/buildhome/.config/.wrangler/logs/wrangler-2026-12-27_03-16-29_884.log` in Workers Builds, or `.wrangler/logs/` locally) and read the HTTP status and body on the `/containers/me` request — `401/403` points to the build token's permissions, while a plan-related message points to Check 1. Do not change application code for either case.

### Fallback while entitlement is sorted: worker-only deploy

`pnpm cf:deploy:worker-only` runs `wrangler deploy --containers-rollout=none`, which publishes the Worker and Static Assets without building or pushing the container image. Use it only as a stopgap so the frontend is reachable: `/api/*` requests will fail until a full `pnpm cf:deploy` succeeds, because the backend container image was never published. Once Check 1 and Check 2 pass, always deploy with the full `pnpm cf:deploy` (or `npx wrangler deploy` in Workers Builds) so the container image is published and rolled out.

### Repository-side hardening already applied

Your `wrangler.jsonc` container shape was verified against the current official docs and Wrangler 4.177's own config schema: `class_name: "LoanAppContainer"`, `scheduling_policy: "durable_object"`, named `images.base` built from `./Dockerfile`, a `LOAN_APP_CONTAINER` Durable Object binding, and a SQLite `exports` entry — with the class name matching across all three places and `cloudflare/worker.ts`. The config also now pins `"account_id": "f3e25705703945618e53652fa165b686"` so every deploy (local or Workers Builds) targets this account explicitly instead of relying on token account selection.
