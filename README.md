# FitLoom

Memory-first Indian fashion commerce. FitLoom remembers what fits you (with your consent), shows the evidence behind every size suggestion, and lets you see, correct or erase everything it remembers.

Built for the Studio1 Buildathon 2026 on **Geniffy**. Next.js 14, TypeScript (strict), Prisma 5 on Postgres, Razorpay, Gemini.

## Where and how Geniffy is used

Geniffy is the shopper's long-term memory. Postgres stays authoritative for products, prices, stock, orders and payments. **Measurements and orders are never sent to Geniffy.**

| What | How | Where |
|---|---|---|
| One space per shopper | `geniffy().space("shopper_<userId>")`, server-side only; the API key is never sent to the browser | [src/lib/geniffy.ts](src/lib/geniffy.ts) |
| Recall before the AI answers | `briefing({ cue })` runs before every concierge reply; the chat shows whether recall worked | [src/server/concierge-deps.ts](src/server/concierge-deps.ts), [src/server/concierge.ts](src/server/concierge.ts) |
| Save new memories | `memories.add(text)` after a concierge turn, after a Fit Passport save, and after structured fit feedback on a delivered order | [src/server/concierge-deps.ts](src/server/concierge-deps.ts), [src/server/fit-passport.ts](src/server/fit-passport.ts), [src/server/feedback.ts](src/server/feedback.ts) |
| Consent gate | Nothing is written unless the shopper opted in; consent is chosen at signup and can be switched off | `remember()` in [src/server/fit-passport.ts](src/server/fit-passport.ts) |
| See, correct, forget | list, source sentence, `correct`, `delete` one memory, summary, export | [src/server/memory-port.ts](src/server/memory-port.ts), [src/server/memory-controls.ts](src/server/memory-controls.ts), page `/account/memory` |
| Forget all | `forgetSpace("shopper_<userId>")`; a shopper with no memory is treated as success | [src/server/memory-port.ts](src/server/memory-port.ts) |
| Activity panel | Every remember, correct, forget and consent change is logged and shown to the shopper | `MemoryAuditLog` in [prisma/schema.prisma](prisma/schema.prisma) |
| Graceful failure | If Geniffy is down the shopper still gets an answer, with a visible note that memory was unavailable | [src/components/concierge/ConciergeChat.tsx](src/components/concierge/ConciergeChat.tsx) |

### Memory across sessions
Step-by-step demo (close, reopen, it remembers): [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md).

### Built with Geniffy over MCP
The coding agent is connected to Geniffy over MCP. Setup: `npx geniffy-cli setup`, or `claude mcp add --transport http geniffy https://api.geniffy.com/mcp` and authenticate. Project decisions, failed approaches and session handoffs are saved there. Screenshots of this: `docs/mcp/` (see submission).

## Run it locally

You need Node 20+ and Postgres 16.

```bash
# Postgres in one line (or use your own)
docker run --name fitloom-db -e POSTGRES_USER=fitloom -e POSTGRES_PASSWORD=fitloom -e POSTGRES_DB=fitloom -p 5432:5432 -d postgres:16

cp .env.example .env        # then fill it in. Never commit .env
npm install
npx prisma migrate deploy  # builds the database from prisma/migrations
npm run db:seed             # 10 demo products, 105 variants
npm run dev                 # http://localhost:3000
```

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | Postgres connection (required) |
| `AUTH_SECRET` | Signing session cookies, 32+ random characters (required) |
| `GENIFFY_API_KEY` | Shopper memory. Without it the app works and says memory is unavailable |
| `GEMINI_API_KEY` | The shopping concierge. Without it the chat reports that it is unavailable |
| `ADMIN_EMAILS` | Comma-separated emails that become admins on signup |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Checkout (use test-mode keys) |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook signature check. Dashboard events: `payment.captured`, `order.paid` |
| `CRON_SECRET` | Protects `/api/internal/release-expired` (expired holds are also released at checkout) |
| `SHIPPING_FLAT_PAISE`, `FREE_SHIPPING_ABOVE_PAISE`, `REVIEW_MODERATION` | Starting values for shipping (paise) and review moderation. Admins change them later in `/admin/settings`; a saved value wins over these |
| `SUPPORT_EMAIL` | Shown on the Contact page. Leave blank until you have a real address |

Test-mode payments and the webhook need a public URL: run a tunnel and point the Razorpay webhook at `/api/webhooks/razorpay`.

## Checks

```bash
npm run typecheck   # strict TypeScript
npm test            # unit tests, no database needed
npm run test:db     # money-path and coupon tests on a real local Postgres (refuses remote databases)
npm run build
npm run e2e         # builds, then drives the real app in a browser on mobile and desktop: the journey, WCAG 2.2 AA scans with axe, keyboard and zoom checks (first time: npx playwright install chromium)
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs all of the above on a real Postgres service, plus a check that no secret is committed. What was and was not verified, honestly: [docs/VERIFICATION.md](docs/VERIFICATION.md).

## Size viewer

Shirt pages show the garment in the selected size, drawn from the size chart (chest, shoulder, length, sleeve). It starts as a flat picture and loads 3D only when asked, with keyboard and button controls and the same numbers in text. It is an illustration of the measurements, never a cloth simulation. Art direction: [docs/ART-DIRECTION-3D.md](docs/ART-DIRECTION-3D.md).

## Admin

Sign up with an email listed in `ADMIN_EMAILS`, then open `/admin`. Beyond orders, products, inventory and reviews:

- **Coupons** (`/admin/coupons`): percent or flat codes, caps, minimum bag value, start and end, total and per-shopper limits, pause, edit, delete. The rules are enforced on the server inside the order transaction with the coupon row locked, so racing shoppers cannot beat a limit. A used coupon keeps its terms.
- **Settings** (`/admin/settings`): shipping fee and free-shipping threshold, low-stock level, review moderation. Saved values beat the environment; every change is in the audit log.

## Principles

- **Honest by design.** Every size suggestion shows its evidence and what is missing. No fake reviews, ratings or shipping events.
- **No body scanning.** Measurements are optional and typed in by the shopper. The camera and microphone are denied by browser policy.
- **Memory you control.** Consented, visible, correctable, erasable. Orders are kept for accounting and never used for personalisation.
- **Money is exact.** Integer paise, prices include tax, stock is reserved atomically for 15 minutes, payments are verified by HMAC and settled idempotently.

Deeper docs: [architecture](docs/ARCHITECTURE.md), [security](docs/SECURITY.md), [deployment](docs/DEPLOYMENT.md), [what is verified](docs/VERIFICATION.md), [roadmap](docs/ROADMAP.md).
