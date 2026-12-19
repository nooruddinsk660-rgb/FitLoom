# FitLoom roadmap (one component at a time; each ends with a verified build/test)
1. Design system + app shell (tokens, fonts, header, footer, mobile nav)  [done]
2. Authentication (signed-cookie sessions, scrypt passwords, role guard) [done]
3. Catalogue: seed data, product queries, variant stock APIs [done]
4. Storefront pages: home, shop, category, search, product page [done; cart, wishlist, fit panel, reviews come in later components]
5. Fit Passport: profile, measurements, preferences, purchase history, consent, Geniffy writes, engine wiring [done]
6. Fit panel on product page (engine output, reasons, missing data, evidence date) [done]
7. Shopping concierge: validated product cards, transcript chat, memory switch, resilient orchestration [done]
8. Cart and wishlist: server-priced bag, stock-checked quantities, wishlist, header count [done]
9. Checkout + Razorpay: transactional stock reservation, signature verification, webhook, expiry release, late-payment refund path [done]
10. Orders list and detail, per-item structured fit feedback feeding the engine and Geniffy [done]
11. Memory controls: view, source, correct, remove, summary, export, forget memory, erase data, activity log [done]
12. Verified-purchase reviews (moderation, reports, aggregates) and explainable product comparison [done]
13. Admin workspace. Part A: shell, dashboard, products, inventory, reviews, audit [done]. Part B: orders, shipping, delivery, cancel and refund, customers, roles [done]. Part C: coupons with server-enforced rules and admin CRUD, store settings (shipping, low-stock threshold, review moderation) [done]
14. Policy pages [done], browser E2E tests on mobile and desktop [done]. Accessibility pass (axe, keyboard, zoom) [done], deployment, security and architecture docs [done]. Still open: screen-reader pass by a person
3D: S1 Size viewer [done]. S4 Memory Constellation [done]. S2 Fit Lens [done]. Next: S3 Wardrobe Room
