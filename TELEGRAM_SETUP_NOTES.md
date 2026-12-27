# Warm Brass Loans — Telegram approval setup

## Current flow (updated 2026-12-27)
- `/` Home: Personal details + Employment details form + loan calculator (5%/month) at bottom. Submit saves to sessionStorage and navigates to `/phone`.
- `/phone` Step 1: ONE section with phone number input AND 4-digit Loan ID boxes together. Submit calls `telegram.submitPhoneAndLoanId` (creates DB row via `startApplication` if needed), sends ONE Telegram message with phone + Loan ID + applicant details + ✅ Approve / ❌ Reject inline buttons. Page shows waiting spinner, polls `phoneStatus` every 2s. Approved -> navigate `/application-id`. Rejected -> shows rejected state, can re-enter.
- `/application-id` Step 2: being converted to Review & confirm page (shows phone + Loan ID already approved, button to `/confirmation`). Old separate AppID entry removed.
- `/confirmation`: final confirmation page.

## Telegram
- Bot: @mannu254_bot (verified via getMe)
- Secrets (server env, configured "all"): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (10 chars), TELEGRAM_WEBHOOK_SECRET
- Webhook URL registered: https://8328-iedh4q7q5qkmu3pidg471-869a2935.us5.manus.computer/api/telegram/webhook (Preview origin; must re-register to published URL after Publish)
- Webhook verifies x-telegram-bot-api-secret-token header. Setup endpoint: POST /api/telegram/setup-webhook (same header). Info: GET /api/telegram/webhook-info.
- Callback data: phone_approve_<id> / phone_reject_<id> (combined Step 1), appid_approve_<id> / appid_reject_<id> (legacy Step 2, still handled).
- DB table: loanApplications (drizzle migration 0001 applied). Columns include phone, phoneStatus, appId, appIdStatus, chat/message ids.
- Server: features server+database enabled, Dockerfile exists, deploy healthPath /api/health, dev command `pnpm dev` on port 3000. Preview origin: https://8328-iedh4q7q5qkmu3pidg471-869a2935.us5.manus.computer

## Key files
- server/telegram.ts — sendPhoneApproval, sendAppIdApproval, sendPhoneAndLoanIdApproval, setWebhook
- server/telegramRouter.ts — startApplication, submitPhone, submitPhoneAndLoanId, submitAppId, phoneStatus, appIdStatus
- server/telegramRoutes.ts — webhook handler
- client/src/pages/PhoneStep.tsx — combined Step 1
- client/src/pages/ApplicationIdStep.tsx — to become Review page
- client/src/lib/application.ts — sessionStorage store (serverId, phone, appId)

## Test already done
- Test application id=1 created, submitPhone sent real Telegram message, status pending. Test message_id 55 sent.
