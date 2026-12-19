# Deployment

Status: the app was built, started with `next start` and driven in a real browser against Postgres 16. **It has not been deployed to a hosting provider yet.** The steps below are the checked path; hosting-specific notes are marked.

## You need
Node 20 or later, Postgres 16, Razorpay test keys. Optional: Geniffy and Gemini keys (without them the app says so and carries on).

## 1. Environment
Copy `.env.example` and fill it (table in the README). Production specifics:
- `AUTH_SECRET`: 32+ random characters, for example `openssl rand -base64 48`. Changing it signs everyone out.
- `NODE_ENV=production` (set by `next start`) makes the session cookie Secure, so serve over HTTPS.
- `ADMIN_EMAILS`: addresses that become admins when they sign up. Sign up with one, then open `/admin`.

## 2. Database
```bash
npx prisma migrate deploy        # builds the schema from prisma/migrations
npm run db:seed                  # DEMO catalogue only. Skip this for a real store
```
If the tables already exist from an earlier `db push`: `npx prisma migrate resolve --applied 0_init`.
After any schema change, create a migration (`npx prisma migrate dev --name what_changed`) and commit it. CI fails if the schema and migrations drift.

## 3. Build and run
```bash
npm ci
npm run build        # prisma generate && next build
npm run start        # next start, PORT or -p to choose
```

## 4. Razorpay
- Use test keys until you are ready.
- Webhook: `https://<your-host>/api/webhooks/razorpay`, events `payment.captured` and `order.paid`, secret = `RAZORPAY_WEBHOOK_SECRET`.
- Locally, run a tunnel and point the webhook at it.
- Open the payment window once under the CSP before a demo. The browser tests cannot reach Razorpay from their sandbox.

## 5. Scheduler (optional but recommended)
Expired 15-minute holds are also released whenever anyone starts checkout. To release them on a timer, call this every 5 minutes:
```
GET /api/internal/release-expired
Authorization: Bearer $CRON_SECRET
```
Any scheduler works (GitHub Actions cron, your host's cron, cron-job.org).

## Hosting notes (not yet tried)
- **One Node server** (a VM, Render, Railway, Fly): the closest match to what was tested.
- **Vercel plus managed Postgres**: Next 14 runs there. Use the provider's pooled connection string for `DATABASE_URL`, and add `directUrl = env("DIRECT_URL")` to the datasource for migrations. The in-memory rate limiter is per instance there, so it protects much less.
- **Backups**: use the database provider's point-in-time recovery, or schedule `pg_dump`.

## After deploying
1. Sign up with an `ADMIN_EMAILS` address, open `/admin/settings`, set the shipping fee.
2. Create a coupon in `/admin/coupons`.
3. Place a test-mode order and confirm the webhook arrives (the order turns PAID).
4. Check `/shipping-policy`, `/contact` (set `SUPPORT_EMAIL`) and the prototype notice in `src/domain/policies/content.ts`.

## Before taking real money
Live Razorpay keys, a reviewed legal text, `SUPPORT_EMAIL`, password reset and email verification, a shared rate limiter, error monitoring, and the items in [SECURITY.md](SECURITY.md).
