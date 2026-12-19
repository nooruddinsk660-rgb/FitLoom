# What has actually been verified

Last updated 16 Dec 2026. Nothing below is assumed: each line says what was run.

## Verified
| Check | Result |
|---|---|
| Unit tests (`npm test`) | 386 pass, 13 DB tests skipped by default. Includes a test that reads every API route and proves each state-changing one checks same-origin and each admin one asks for an admin |
| Strict typecheck with real generated Prisma types | 0 errors |
| Prisma schema validates | Yes |
| DDL from the schema applied to Postgres 16 | 20 tables, 1 enum |
| Baseline migration (`prisma/migrations/0_init`) | A brand-new database built only from it has 20 tables; it was seeded and all 13 real-Postgres tests passed on it |
| Seed on real Postgres, run twice | 10 products, 105 variants, idempotent |
| `next build` | Succeeds. Shared first-load JS 87.3 kB |
| Production server smoke path over HTTP | Public pages, signup, duplicate and weak-password rejection, wrong-origin rejection (403), login failure (401), Fit Passport save and read, bag add, signed-out redirects, customer blocked from admin, admin pages 200, bad webhook signature 401 |
| Money path on real Postgres (`npm run test:db`) | 8 simultaneous buyers for 3 units: exactly 3 succeed, stock 0, no oversell. Callback and webhook racing for one payment: settled once, one payment row, stock not decremented twice, replay harmless. Forged callback signature, bad webhook signature, amount mismatch and wrong currency rejected. Expired hold returns stock. Late payment re-takes stock when free. Late payment with stock sold elsewhere is refunded automatically. Restarting checkout replaces the old hold. Repeated 3 times on one database |
| Coupons on real Postgres (`npm run test:db`) | Six simultaneous shoppers for a one-use code: exactly one discounted order and one live redemption, the rest told so, stock of the others untouched. Run 12 times under heavy CPU load, then stable. Discounted amount is what Razorpay is asked for and what settlement accepts (the undiscounted amount is refused). Abandoned checkout gives the code back. Admin rules: duplicates refused, used coupons keep their terms and cannot be deleted. Settings: only changed keys saved, corrupt saved values ignored |
| Real browser (Chromium 158, `npm run e2e:ci`), mobile and desktop | 54 of 56 pass (the other two are device-specific and skipped on the other device type) against the production build, including the 3D viewer: public pages, six policy pages, sign-in redirect, sign-up, Fit Passport measurement, size suggestion with evidence, add to bag, admin creates a coupon and saves a setting through the screens, coupon applied in the bag and shown at checkout, checkout validation, graceful payment failure with the bag kept, admin area closed to customers. Zero CSP violations or console errors |
| Accessibility, axe-core with WCAG 2.2 A and AA plus best-practice rules | 0 violations across about 35 page states (public, shopper, admin; chosen size; error message; open form), on mobile and desktop. Fixed on the way: low-contrast product tile text (now picked by real contrast against our tokens), keyboard access to scrollable tables, heading order, an unnamed table column |
| Keyboard and zoom in a real browser | Skip link works, every Tab stop on the home page shows a focus indicator, the size picker and add to bag work from the keyboard, the mobile menu closes on Escape and returns focus, a failed checkout submit focuses the first problem field, eight pages reflow at 320 px with no sideways scroll |
| Lighthouse 13, emulated mobile, production build (sandbox, one run each) | Home, shop and product: accessibility 98 to 100, best practices 100, SEO 100, performance 77 to 83. LCP 0.8 s, CLS 0, JS about 105 to 135 KB transferred. On a shirt page the viewer adds about 0.4 s of simulated Total Blocking Time (median of three runs, 1.5 s against 1.1 s for a product without it). Total Blocking Time of 670 to 1160 ms on other pages is the weak metric: most of it is Next 14's own router and React DOM hydration, not FitLoom code |
| Size viewer geometry (unit tests) | The drawn shirt reproduces chest, shoulder, length and sleeve from the mesh within 1 percent, for every size of every shirt in the demo catalogue and at the edges of the allowed range. Sizes share one topology so they blend; incomplete or absurd charts get no 3D |
| Size viewer in a real browser (software WebGL, mobile and desktop) | 3D is not downloaded until asked, and never on pages without a viewer; the canvas is not blank; size switching changes the picture and is announced; keyboard rotation, zoom and reset; measurement points explain themselves and link to the table; reduced motion; no-WebGL message; graphics-context loss recovers; strong desktops load 3D on scroll; incomplete charts get no viewer. No console errors or CSP violations. axe clean in the flat and 3D states |
| 3D budget | About 142 KB gzipped on demand (budget 220 KB). Shop and shared JavaScript unchanged. Product page LCP 0.8 s with or without the viewer, CLS 0 |
| Checkout when Razorpay is unreachable | Clean 502, hold released, order cancelled, stock restored |
| Security headers on a production build | CSP, HSTS, nosniff, frame denial, camera and microphone denied. No third-party resource in the HTML of the pages checked |

## Not run (treat as unverified)
- Razorpay with real keys: order creation, the checkout modal, webhook delivery, refunds
- Geniffy with a live key, Gemini with a live key
- The Razorpay payment window itself under the CSP (the browser tests stop at the graceful failure because the sandbox has no Razorpay access). Focus order and screen-reader behaviour
- `prisma db push` and `prisma migrate` with the Prisma 5 CLI (see below)
- The 3D viewer on a real phone GPU. Everything above ran on software WebGL, which is slower than a phone, so real frame rates are unmeasured
- Screen readers (VoiceOver, TalkBack, NVDA). Automated checks find only part of what a person would; test the main journey by ear once
- Lighthouse on a real mid-range Android phone, field INP, load tests

## How the database checks were run
The sandbox could not download Prisma's engine binaries. Typecheck, seed and the DB tests therefore ran on a throwaway copy using Prisma 7 with the `pg` adapter, and the DDL came from Prisma's own WASM schema engine. The project itself stays on Prisma 5.22. Query behaviour is the same, but **run `npm run test:db` once on your machine and watch CI** to confirm on Prisma 5.

## What changed in how checkout is protected (16 Dec)
Found by running under load: a shopper whose coupon was claimed a moment earlier could be silently charged full price. Checkout now sends the total the shopper was shown, and the server refuses with a clear message if it no longer matches (price, coupon, shipping or stock rules).
