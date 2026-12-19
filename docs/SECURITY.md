# Security

What is in place, what was tested, and what is not done. Nothing here is claimed without a check behind it; see [VERIFICATION.md](VERIFICATION.md).

## In place

| Area | What FitLoom does |
|---|---|
| Passwords | scrypt with a per-password salt. Never stored or logged as text |
| Sessions | Signed JWT (HS256) in one cookie: HttpOnly, SameSite=Lax, Secure in production, 7 days |
| Write requests | Same-origin check on every state-changing route (the Razorpay webhook is the one exception and is signature-checked). A request with no matching Origin gets 403. A test reads every route file to prove it |
| Authorisation | Identity is read on the server. Admin role is re-checked in the database on every admin page and API call. A test proves every admin route asks for an admin |
| Payments | Amounts are computed on the server. HMAC-SHA256 on the browser callback and on the webhook, compared in constant time. Amount and currency must match the order. Settlement is idempotent |
| Stock and coupons | Atomic conditional decrement. Coupon row locked inside the order transaction, so limits hold under concurrency |
| Input | Routes that take input validate it with zod. Error messages name the field and never leak internals |
| Rate limits | Sign-in, sign-up, checkout, bag, coupons, the assistant, memory controls and admin writes |
| Headers | CSP (Razorpay is the only third party), HSTS in production, nosniff, frame denial, camera and microphone denied |
| Secrets | Only in the environment. CI fails if an env file or a key assignment is committed |
| Privacy | Memory is consented, visible, correctable and erasable. Measurements and orders never reach memory or the language model |
| Audit | Every admin change is recorded |

## Tested

Same-origin refusal, wrong password, forged payment signature, bad webhook signature, amount and currency mismatch, one shopper confirming another's payment, a customer calling admin APIs, a customer opening admin pages, concurrent purchases of the last unit, a one-use coupon raced by six shoppers, and CSP violations in a real browser. See `src/server/*.integration.test.ts` and `e2e/`.

## Known gaps

| Gap | Impact | Fix |
|---|---|---|
| No password reset and no email verification | A shopper who forgets a password is locked out; emails are not proven | Add an email provider, then signed one-time links |
| Rate limiter is in memory | Per process only. On serverless or several instances it is much weaker | Redis or a similar shared store |
| Client IP comes from `x-forwarded-for` | Spoofable unless a trusted proxy sets it | Trust only your proxy's header |
| CSP allows `'unsafe-inline'` scripts | Next 14 hydration needs it; weakens XSS protection | Per-request nonce |
| No two-factor for admins | An admin password is a single point of failure | TOTP or passkeys |
| No account lockout beyond rate limits | Slow guessing still possible | Progressive delay and alerting |
| Sessions cannot be revoked individually | A stolen cookie works until it expires | Session table with revocation |
| Prisma 5 not exercised in the sandbox | See VERIFICATION.md | Run `npm run test:db`, watch CI |
| Legal review | The policy pages describe behaviour, they are not legal advice | Review against the DPDP Act 2023 and consumer rules before launch |

## Reporting

Until a security contact is published, report issues through the Buildathon submission.
