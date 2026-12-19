# Architecture

A modular monolith: Next.js 14 (App Router), React 18, TypeScript strict, Tailwind 3, Prisma 5 on Postgres, zod, vitest, Playwright.

## The one pattern: pure core, thin edges

```
src/domain/   pure TypeScript. No database, no network, no Next.js. Every business rule lives here and is unit tested.
src/server/   services. Talk to Postgres, Razorpay, Geniffy and Gemini through small interfaces (Store, ReviewStore, MemoryPort).
src/app/      routes and pages. Validate input with zod, call a service, return JSON or markup.
src/components/  UI. Server components by default; client components only where there is interaction.
```

Storage sits behind an interface. Tests use an in-memory fake (for example `memory-store.test-util.ts`), so the rules run in milliseconds. The same rules are then run against real Postgres by `npm run test:db`.

## Who owns what

| Data | Owner | Why |
|---|---|---|
| Products, prices, stock, bags, orders, payments, fit profile, feedback, coupons, settings | Postgres | Needs transactions and exact money |
| Preferences, chat context, fit outcomes | Geniffy, one space per shopper (`shopper_<userId>`) | Long-term memory, consented, erasable |
| Measurements and orders | Postgres only | Never sent to Geniffy or to the language model |

Money is integer paise. Prices include tax.

## Checkout, step by step

1. **Start** (`startCheckout`): release expired holds, cancel the shopper's own earlier unpaid order, price the bag, check the total on screen still matches.
2. **Place order, one transaction** (`placeOrder`): decrement stock with a conditional update (never below zero), lock the coupon row and re-check its limits, create the order, record the redemption. Any failure rolls everything back, stock included.
3. **Razorpay order** is created for the exact total. If that fails, the hold is released.
4. **Payment** returns by two routes, the browser callback and the webhook. Both check an HMAC and go through one idempotent `settlePayment`: amount and currency must match, the order moves PENDING to PAID once, the payment is recorded once, the bag line is cleared.
5. **Late payment** (after the 15-minute hold expired): stock is re-taken if free, otherwise the payment is refunded automatically and the coupon use is given back.

## Fit engine (`src/domain/fit-engine`)

Deterministic. Chest and shoulder only. Weights: measurement 0.6, purchase history 0.25, stated preference 0.15, renormalised over what exists. Chest ease bands: slim 4 to 8 cm, regular 8 to 14, relaxed 14 to 22; shoulder 0 to 2. History can never overturn a clear measurement mismatch. Every result carries its evidence, its confidence and what is missing.

## Memory flow

Recall happens before the model answers, through `briefing` in the shopper's space. New facts are saved after a turn, after a Fit Passport save and after fit feedback on a delivered order. Everything is gated by consent and logged in the activity panel. Correct, remove, export and forget-all are in `memory-port.ts`.

## Access control

`src/middleware.ts` redirects signed-out visitors from protected pages. It is a convenience: every page and API route re-checks identity itself, and admin routes re-check the role in the database on every call. Every admin change is written to the audit log.

## Configuration

Admin settings (shipping, low-stock level, review moderation) are saved in the `Setting` table. Resolution order: saved value, then environment, then default. A corrupt saved value is ignored. Settings are cached for 5 seconds per process.

## Folder map

`prisma/` schema, baseline migration, seed. `config/` security headers. `e2e/` browser tests. `scripts/` the database test runner. `docs/` this folder.
