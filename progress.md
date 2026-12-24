# SaveBite — Progress

SaveBite progress tracker. Plan and options: `plan.md`. Rules: `CLAUDE.md`.

**Every time something is implemented, update this file before calling it done:** set its
status in the tables below (add a row if it's missing) and add a dated entry to the Log
saying what was built, how it was verified, and what is still open.

Legend: ✅ done · 🔄 in progress · ⏳ not started · ❓ needs decision

## Setup
- ✅ MERN project scaffold (client: Vite + React + Tailwind, server: Express + Mongoose) — commit `4aa6c55`

## Design system (CLAUDE.md Rule 4)
| Item | Status | Notes |
|------|--------|-------|
| Pastel Clinic design system in `design-system/` | ✅ | Brand book, tokens, 11 component guidelines + previews, reference bundle |
| Restyle 1: foundation (design system additions, tokens in `@theme`, font, shared components, AppShell) | ✅ | Sidebar frame for signed-in users, guest top bar, restyled `Field` / `Button` / `Alert` / `Card` / `StatusBadge` / `Spinner`; page content still old until 2–4 |
| Restyle 2: guest pages (home, login, both sign-ups) | ✅ | Design system type and colours, `Stepper` + `Checkbox` on partner sign-up |
| Restyle 3: customer and partner pages | ✅ | Design system type, `EmptyState` for "coming soon" panels |
| Restyle 4: admin pages (panel, applications, detail) | ✅ | Pastel `StatCard`s, `Chip` tabs, `ListRow`s, neutral confirm boxes |
| Restyle 5: lock-in (remove old palette, no non-token classes, full walk-through) | ✅ | Tailwind's default palette switched off; only the 20 design system colours exist. Row hover contrast fixed |

## Decisions (see plan.md §2)
| # | Topic | Recommended | Chosen |
|---|-------|-------------|--------|
| A | JWT storage | Bearer token in localStorage | ✅ Bearer token in localStorage |
| B | User / Partner storage | Separate `Partner` collection | ✅ Separate `Partner` collection |
| C | Access control | Role-based middleware | ✅ Role-based middleware |
| D | First admin | Seed script from `.env` | ✅ Seed script from `.env` |
| E | Pending partner login | Allowed, limited dashboard | ✅ Allowed, limited dashboard |
| F | Validation | zod | ✅ zod |
| G | M1.4 "partners" total | All, split by status | ✅ All, split by status |
| H | M1.4 "active listings" | Open listings only | ✅ Open listings only |
| I | M1.4 Plus price setting | Two settings (monthly, yearly) | ✅ Two settings |
| J | M1.4 "orders" total | All, split by status | ✅ All, split by active / confirmed / completed / rejected / no-show / cancelled |
| K | M1.4 settings storage | One `Settings` document | ✅ One `Settings` document (default, not discussed) |
| L | M1.4 listing/order totals before those models exist | Show 0; M1.1 / M1.3 add their counts | ✅ (default, not discussed) |
| M | M1.4 settings change record | `updatedBy` + `updatedAt` only | ✅ (default, not discussed) |
| N | M1.4 "users" total | All accounts, split by role + blocked | ✅ (default, not discussed) |
| O | Restyle: page frame | Sidebar when signed in, top bar for guests | ✅ Sidebar when signed in |
| P | Restyle: errors / destructive actions | Add a danger red token | ✅ No error colour; `location-red` is reserved for the customer map pin and never used for errors or status |
| Q | Restyle: status badges | Yellow / olive / danger | ✅ Order states use the olive status token with visible labels; other status badges remain neutral |
| R | Restyle: rollout | Foundation first, then pages | ✅ Foundation first, then pages |
| S–V | Restyle: wordmark, stat card colours, other alert tones, palette lock-in | plan.md §8 | ✅ (defaults, not discussed) |
| W | Pickup schedule change scope | Partner-managed opening hours; migrate unreserved listings | ✅ Open/close times and closed weekdays; regenerate active unreserved listings; preserve reserved schedules |
| X | M3.3 20-point bonus frequency | Repeat per group of three | ✅ At most once per rolling 7-day period, with at least three completed pickups in that period |
| Y | Packaging fee and shop detail behavior | One partner-set fee per selected cart line; shop page filters to its active listings | ✅ Confirmed 2026-12-15 |
| Z | M3.1 map scope, locations, roles and data source | Customer map on home; every approved partner even with zero listings; English labels; compact name-only pins open shop previews; partner selects own point; admin sees all statuses | ✅ Updated 2026-12-16; provider changed to Google Maps on 2026-12-20 |
| AA | M1.2 nearby search radius and origin | Radius presets with customer-selected location | ✅ Confirmed 2026-12-16: 1, 5, 10, 20 km; browser location or a map-picked point |
| AB | Partner address and map point | Required address and manually selected map point at registration; legacy approved partners complete profile; demo pins are illustrative | ✅ Confirmed 2026-12-16: use manual map selection, not address geocoding |
| AC | Customer partner pin appearance | Compact icon plus partner name; no listing or pickup details | ✅ Confirmed 2026-12-16 |
| AD | Customer location marker | Red map pin with adjacent "You" label, above partner pins | ✅ Confirmed 2026-12-16; `location-red` token is map-only |
| AE | M3.4 fraud thresholds | 3 no-shows or 5 cancellations in 30 days, admin-editable | ✅ Agreed 2026-12-16; events an admin already reviewed (dismissed or blocked flag) don't count again; only customers are flagged automatically, admin can block any non-admin account |
| AF | M3.7 FoodBot provider and history | OpenAI; conversation kept in the page only | ✅ OpenAI chosen by the user 2026-12-16 (`OPENAI_API_KEY`, optional `OPENAI_MODEL`, default `gpt-5.4`, changed from `gpt-4o-mini` on 2026-12-16 at the user's choice; covered by OpenAI's free daily tokens with data sharing on); page-only history (default, not discussed) |
| AG | M3.7 FoodBot scope | Food safety and leftovers only | ✅ Changed 2026-12-17 at the user's request: FoodBot is the customer's support desk (their own orders, pickups and account, how SaveBite works, food safety). The server sends a live summary of the asking customer with each question (approach A, not tool calling), read-only (names the page for changes), pickup codes included because this is coursework with demo accounts |
| AH | M3.1 map provider | OpenFreeMap + MapLibre, keyless | ✅ Changed 2026-12-20 at the user's request to Google Maps JavaScript API; browser key via `VITE_GOOGLE_MAPS_API_KEY`, HTTP-referrer restricted; manual pins mean no Places or Geocoding API |
| AI | M3.9 chat delivery and roles | — | ✅ Confirmed 2026-12-20: customer ↔ approved partner, admin to either role as SaveBite; MongoDB text messages with 4-second polling |

## Common workflows
| # | Milestone | Status | Notes |
|---|-----------|--------|-------|
| 1 | Backend auth core (models, register/login/me) | ✅ | `User`, `Partner` models; zod validation; rate-limited auth routes |
| 2 | Partner registration + access middleware + admin seed | 🔄 | Required business address and map point at signup; legacy approved partners complete missing profile data before partner tools |
| 3 | Admin approval API (list/detail/approve/reject, resubmit) | ✅ | Reject needs a reason; only pending apps can be decided |
| 4 | Frontend auth (context, login, customer register, protected routes) | ✅ | Token in localStorage, session restored via `/me` |
| 5 | Frontend partner multi-step form + status dashboard | ✅ | 3 steps; pending / rejected (edit + resubmit) / approved views |
| 6 | Frontend admin applications panel | ✅ | Tabs with counts, detail page, approve / reject with reason |
| 7 | End-to-end check of every flow | ✅ | 46 API checks + browser walk-through on a local throwaway MongoDB |
| 8 | Shop pages, packaging fees & marketplace test fixtures | 🔄 | Shop-specific listing view, per-line bag/food-box choice and partner fees, added demo partners/listings and eligible unrated orders; transaction-level reservation verification pending |

## Modules
| Module | Feature | Status | Notes |
|--------|---------|--------|-------|
| M1.1 | Partner Dashboard & Analytics | 🔄 | Partner-configured hours drive 30-minute pickup slots; optional bag/food-box fees are snapshotted per cart line; UI/profile persistence checked, reservation transaction still pending |
| M1.2 | Search & Filter | 🔄 | Existing filters plus optional 1/5/10/20 km nearby-only filter using browser location or a map-picked point; server filters partner coordinates |
| M1.3 | Order Management & Pickup Verification | 🔄 | Confirm/reject/picked-up workflow, inventory and slot release on rejection, savings snapshot; No-Show action appears after the listing pickup window ends |
| M1.4 | Admin Dashboard & Platform Settings | ✅ | Control panel at `/admin` (totals + settings); listing and order totals are counted, orders split by all six statuses |
| M2.1 | Auto-Expiry & Pickup Slot Control | 🔄 | Daily opening/closing range and closed weekdays; active unreserved listings regenerate on profile save |
| M2.2 | Subscription & Payment | 🔄 | Built by Labiba (PR #7, bKash Sandbox in PR #12): Free/Plus plans at the admin prices, bKash Sandbox checkout and callback, Plus activation with expiry, payment history, subscription receipt email, Free-user service fee on orders, Plus 15-minute early access. Unit tests pass (bKash 9, subscription 18); bKash Sandbox checkout not run (needs sandbox credentials) and not browser-checked |
| M2.3 | Order History & Cancellation | 🔄 | Status tabs, transactional cancel (active or confirmed, up to 1 h before pickup, restores stock and slot place once, stores `cancelledAt`) and same-shop Reorder are coded; needs a run against a MongoDB replica set before ✅ |
| M2.4 | Customer Profile & Dietary Preferences | ✅ | Profile page (name, phone, area, password, dietary needs, allergies); listings have allergens + halal; match tag and allergen warning with confirm tick |
| M3.1 | Nearby Partner Map | 🔄 | Google Maps JavaScript API on customer, partner, admin, and nearby-search maps; retains saved locations and named pins; key setup and live map rendering still need verification |
| M3.2 | Review & Rating | 🔄 | Reviews page owns submission and history; demo seeder adds eligible completed-but-unrated pickups across additional partners; review form visibility checked |
| M3.3 | Reward Points | 🔄 | Plus pickup points and rolling-window bonus, points ledger, admin-rate vouchers, customer rewards page, cart redemption, voucher restoration, and seeded Plus demo account; awaiting live DB/browser verification |
| M3.4 | Fraud Detection & Account Blocking | ✅ | `FraudFlag` model; customer flagged at 3 no-shows or 5 cancellations in 30 days (admin-editable limits in Settings), checked after each no-show / cancel; admins notified in the bell (now shown for admins too); `/admin/fraud` review page with block / dismiss (reason required), Blocked accounts tab with unblock; partners can be blocked from their application page; blocking a customer cancels their upcoming reservations (food back on sale, slot place and voucher returned; not counted as their cancellations) |
| M3.5 | Notifications & Email Reminders | ✅ | Built by Shohom (PR #10 and follow-ups), email completed 2026-12-17: every email now goes through `services/mailer.js` (Gmail API with an OAuth refresh token, else SMTP, else simulated inbox). Emails: reservation confirmation with pickup code (customer), new-reservation alert (partner), pickup reminder 30 min before the window closes, cancellation notices (customer cancel → customer and partner; shop rejection → customer), Plus receipt, partner application result. Customer bell unchanged. 113 server tests pass (15 new, mocked Gmail API and DB). Not run: a real Gmail send (needs OAuth credentials, see `GMAIL_SETUP.md`) and a MongoDB-backed end-to-end flow. Still open: partners have no bell, admin-block cancellations send no email
| M3.6 | Food Quality Report & Disputes | 🔄 | Built by Labiba (PR #11): customer report within 24 h of pickup with problem type, photo and description; partner reply; admin decision (refund, warning, reject) with manual-refund record; 3 upheld reports in 30 days suspend new listings until an admin lifts it (Suspended businesses page). Rules tests (6) and the database-backed API test pass; not browser-checked |
| M3.7 | AI Assistant (FoodBot) | ✅ | `POST /api/customer/foodbot` (Plus only, OpenAI key server-side, `gpt-5.4` with low reasoning effort, 20 questions / 10 min per customer). Support desk since 2026-12-17: each question carries a live summary of the asking customer (`services/foodbotContext.js`: plan, points, vouchers, email-reminder setting, upcoming and last-30-day orders with shop, items, pickup time, status, total, savings, and the pickup code while still to collect) and a SaveBite help sheet; answers about their orders and account, how SaveBite works and food safety; read-only; declines other topics. Server adds the perishable safety reminder. `/customer/foodbot` chat page, upgrade prompt for Free users; conversation kept in the page only. Checked with the real OpenAI API |
| M3.8 | Business Value Tracker | 🔄 | Built by Labiba (PR #13): customer My Impact (orders, spending, savings, meals rescued, CO₂ saved, reward points), partner analytics with expenses, net profit and monthly/yearly trend, admin Business Analytics (per-business, platform revenue from service fees and subscriptions, operating expenses, profit). Expense (6), financial rules (13) and the database-backed tracker API test pass; not browser-checked |
| M3.9 | Role-based Chat | 🔄 | MongoDB message persistence, contact search, recent conversations, polling-based threads, role checks and SaveBite admin display; authenticated database/browser verification pending |

## Log
- 2026-12-24 — M3.1 fix: the live customer home went blank after the Maps key was added to Vercel. Google rejected the
  site's address (`RefererNotAllowedMapError`), and its marker constructor then threw inside a React effect, which
  unmounted the page. `createGoogleMarker` (`client/src/lib/googleMaps.js`, used by all four map screens) now catches
  that, so the page stays up and shows the "rejected the API key" message.
  - Verified locally: the customer map with sample partners, from an address the key does not allow, was blank with the
    same error before the fix and shows the message after it. On `localhost` (allowed) pins still render. Client lint
    and build pass.
  - Checked live after the deploy (`cd5b7fc`) and after allowing `https://savebite-omega.vercel.app/*` for the key in
    Google Cloud: the signed-in customer home shows the map with 6 partner pins and no key error.
  - Not verified: the other three map screens (food search, partner location picker, admin map), and clicking a pin.
- 2026-12-24 — CO₂ emission factor (M1.4 setting) connected to My Impact (M3.8):
  - New orders store `co2FactorKg` from the setting (`Order.js`, `listing.controller.js`). Customer analytics adds
    `co2SavedKg` = meals rescued × each order's own factor, completed orders only, fully refunded orders excluded
    (`analytics.js`). Orders from before this change use the fixed 2.5 kg default. New "CO₂ saved" card in
    `CustomerImpact.jsx`, also used by the admin's customer analytics. `plan.md` now says the factor is saved at creation.
  - Verified on a throwaway local MongoDB: ordered at factor 4 and at factor 3, completed both (+4 kg, +3 kg; pickup time
    moved to now in the test database), then set the factor to 9 and the total stayed the same. `npm test` 116 pass /
    0 fail / 4 skipped; the 4 database-backed test files also pass when switched on. Client lint and build pass. Card
    seen in the browser on My Impact and on the admin's Business Analytics (Customers tab).
  - Not verified: anything on Atlas.
- 2026-12-20 — In progress: replaced MapLibre/OpenFreeMap with Google Maps JavaScript API in
  customer, partner, admin, and nearby-search maps; moved directions links to Google Maps. Added
  searchable role-based chat, MongoDB message routes/model, polling, and SaveBite as the admin
  sender. Updated design-system, plan, and setup docs. The key stays out of Git; use a restricted
  `VITE_GOOGLE_MAPS_API_KEY` in local/deployment environment settings. Verification: client lint
  and production build pass; 4 client tests pass; 116 server tests pass and 4 database-backed tests
  are skipped because no local MongoDB replica set is configured; changed chat files pass syntax
  checks. Not verified: live map rendering with a restricted key, MongoDB chat persistence, or
  authenticated browser flows. M3.1 and M3.9 remain 🔄.
- 2026-12-17 — M3.5 Gmail API switched on for the live API and checked live. The four `GMAIL_*` values from Shohom
  were added to Railway (service `api`) and to the local git-ignored `server/.env`; Google's token endpoint accepted them
  with the `gmail.send` scope. On https://savebite-omega.vercel.app's API, the Free test customer reserved 1 × Iced Latte
  from Lakeside Corner Cafe and cancelled it: the reservation confirmation and the cancellation email were recorded as
  `delivery: sent` from `SaveBite <shohom.karmaker@g.bracu.ac.bd>` (Gmail API accepted them), and the cafe's bell showed
  "New reservation". Not checked: arrival in a real inbox (the test accounts' addresses are made up, so Gmail will
  bounce those messages to the sender), and the 30-minute reminder email. If the Google app is still in Testing mode,
  the refresh token stops working 7 days after it was issued and emails fall back to the simulated inbox.
- 2026-12-17 — M3.5 email delivery moved to the Gmail API and the missing emails added, at the user's request ("email API is not implemented"):
  - New `server/src/services/mailer.js`: `sendMail()` picks Gmail API (`GMAIL_CLIENT_ID/SECRET/REFRESH_TOKEN/SENDER`, access token cached, one retry on 401, no new dependency: `fetch` + nodemailer's MIME composer), else SMTP, else simulated.
  - `services/email.js` rewritten: builders and senders for reservation confirmation, partner new-reservation alert, cancellation notices, partner application result; subscription receipt now uses the mailer (and an HTML version). Senders never throw, so a failed email cannot undo a reservation.
  - Hooks: `listing.controller` (reserve), `customer.controller` (cancel), `partner.controller` (reject order), `admin.controller` (approve/reject application, replaces the TODO), `subscription.controller` (receipt counts as sent only when really sent).
  - `services/notifications.js`: the reminder worker now looks for orders whose pickup window closes within 30 minutes (was 1 h before pickup start) and the email and bell say when the window closes.
  - `EmailMessage.kind` extended; `.env.example`, new `GMAIL_SETUP.md`.
  - Verified: `npm test` 113 pass / 0 fail / 4 skipped (new `test/email.test.js`: provider choice, token refresh and reuse, 401 retry, MIME content, every template, orchestration with the DB mocked). Not verified: a real Gmail send and a live MongoDB reservation/cancel/approve flow (no credentials or database here).
  - Not done: partner bell, email on admin-block order cancellations. A reservation made less than 30 min before its window closes gets the reminder within a minute of the confirmation.
- 2026-12-17 — M3.7 FoodBot turned into a support desk (✅), at the user's request
  (decision AG; design `docs/superpowers/specs/2026-12-17-foodbot-support-desk-design.md`, plan
  `docs/superpowers/plans/2026-12-17-foodbot-support-desk.md`):
  - New `server/src/services/foodbotContext.js` (`buildCustomerContext`), new FoodBot instructions with a SaveBite help
    sheet in `services/foodbot.js`, controller passes the summary; new intro, greeting and example questions on
    `client/src/pages/customer/FoodBot.jsx`.
  - Tests: `test/foodbotApi.test.js` now checks the summary has the asking customer's upcoming and recent orders
    (multi-item, deleted shop / listing), points, voucher, "does not deliver", am/pm times, the code only for orders still
    to collect, and leaves out another customer's order, orders older than 30 days and the email; a customer with no
    orders gets "No orders."; existing Plus-only, validation and safety-reminder checks kept. Seen failing first, then
    passing. Full suite with every database test: 107/107. Client lint (3 old warnings) and build pass.
  - Real OpenAI run in the browser locally as the seeded Plus customer with a fresh reservation: next pickup, pickup
    code, reward points and voucher, how to cancel, "Can you deliver it?" (no, pickup only), leftover biryani (safety
    reminder shown) and an off-topic football question (declined) all answered correctly from the live data. That run
    led to two fixes: times now say am / pm, and codes are only given for orders still to collect.
  - A fresh reviewer then found three issues, each fixed with a test that failed first: the help sheet now says orders
    can be cancelled up to 1 hour before pickup (as the server enforces); orders whose pickup slot has started are still
    listed under "Pickups still to collect"; and a customer with only older orders gets "No orders in the last 30
    days." Suite 107/107 after the fixes. Left as is (minor): shop and item names written by partners go into the
    instructions unchanged, the summary has no cap on order count, and very old orders without a saved total show
    unit price × quantity.
  - Live check after the redeploy (commit 8445a07): as the Plus test account with a fresh reservation, FoodBot on
    https://savebite-omega.vercel.app gave both pickups still to collect with their codes and times, the reward points,
    and "SaveBite does not deliver", with no page errors. The test reservation was then rejected as the test bakery so
    it doesn't count as a no-show.
- 2026-12-16 — Live test on the deployed site (Vercel + Railway + Atlas), all passing. Test accounts were kept for the
  demo (not removed): one partner ("Test Bakery Dhanmondi", approved, with a bread and a biryani listing), one Free
  customer and one Plus customer (Plus set in the database until 2027-01-15, because bKash sandbox keys aren't set).
  Passwords are not written here because the repo is public.
  - Checked by API script: partner sign-up → pending partner gets 403 on listings → admin approves → partner sets
    profile and hours → posts 2 listings; Plus customer sees new food during the 15-minute early access while the Free
    customer sees none and gets 403 reserving; Plus reserves 2 loaves (no service fee) → partner confirms → wrong pickup
    code 400 → right code completes → 10 reward points → review 201; My Impact and partner analytics 200; FoodBot answers
    the Plus customer with the real OpenAI key and the safety reminder, and refuses the Free customer (403); after early
    access the Free customer reserves a biryani with a food box (৳10 service fee + ৳10 box), cancels, and stock goes back
    from 5 to 6.
  - Checked in a browser on https://savebite-omega.vercel.app: admin control panel and fraud page, the Plus customer's
    orders (1 completed, 3 notifications in the bell), the FoodBot page, and the partner's orders showing the picked-up
    order with its 5-star review. No page or console errors (food photos and map tiles were blocked only by this test
    machine's network).
  - Second round, by API script: a Free-customer quality report (201, duplicate 409) → partner reply → admin decides
    "warning"; a reservation 30 minutes out got the pickup reminder within 90 s (simulated email in the inbox plus the
    bell notification); "Simulate reminder" returns 404 in production as intended; partner rejects an order and stock
    goes 8 → 7 → 8; admin blocks the Free customer with an upcoming reservation → login 403, the order is cancelled and
    stock is back, then unblock works; nearby map and admin partner-map APIs, admin and partner analytics, a partner
    expense and the email preference all return 200/201.
  - Browser, map pages: the customer home map shows OpenFreeMap tiles and the bakery pin. The admin Partner map page
    went blank: with a single located partner `fitBounds` was given one point instead of a south-west / north-east box
    and MapLibre threw (with several partners it only fitted the first two). Fixed in
    `client/src/pages/admin/PartnerMap.jsx` by fitting the min/max box of all points. Checked locally with a mocked API:
    the old code throws with 1 partner, the new code shows 1 and 3 pins with no errors; lint unchanged (3 old warnings).
    Rechecked on the live site after the redeploy (commit 7bf7c3f): the admin map shows the bakery pin, no errors.
  - Not checked live: bKash checkout (no sandbox keys); a real SMTP email (production uses the simulated inbox).
- 2026-12-16 — Deployed (🔄): website on Vercel at https://savebite-omega.vercel.app (project `savebite`, root
  `client/`, Vite, Node 22, Vercel login only on previews), API on Railway at
  https://api-production-46f29144.up.railway.app (project `savebite`, service `api`, root `server/`, Singapore region,
  health check `/api/health`, pre-deploy `npm run seed:admin` so the admin account follows `ADMIN_*`), database on
  MongoDB Atlas free M0 `Cluster0` (Mumbai, database `savebite`, network access 0.0.0.0/0 because Railway's IPs
  change). Both deploy from GitHub `main`. Variables set in Railway: `MONGODB_URI`, `JWT_SECRET` (new, not the local
  one), `OPENAI_API_KEY`, `ADMIN_*`, `CLIENT_URL` (both Vercel addresses), `PORT=8080`, `NODE_ENV=production`; in
  Vercel: `VITE_API_URL`.
  - Verified: API health `{"status":"ok"}`; deploy logs show the admin created, Atlas connected and the health check
    passing; CORS preflight from the Vercel site allowed; admin login via the API; in a browser on the live site the
    admin logged in, the control panel loaded live totals (1 admin, nothing else) and the fraud page opened, with no
    page or console errors; refreshing `/login` works.
  - Not done: the live database is empty (no partners, listings or demo data; the demo seeders refuse to run with
    `NODE_ENV=production`), so customer, partner, reservation and FoodBot flows have not been run on the live site.
    With `NODE_ENV=production` the Email inbox's "Simulate reminder" is switched off. The deploy is commit 11b6f24, so
    the four audit fixes logged below are not live until they are pushed.
- 2026-12-16 — Fixed four of the minor audit issues (numbers 1, 3, 4 and 6):
  - Removed the unused CommonJS files `server/controllers/orderHistoryController.js`, `server/models/Order.js` and
    `server/routes/orderRoutes.js` (nothing imported them; the server is ES modules, so they could not load).
  - Blocking a customer (from a fraud flag or directly) now cancels their upcoming active / confirmed reservations: each
    order's food goes back on sale, its pickup-slot place is freed and its voucher is returned. These orders are marked
    `cancelledByAdmin` and don't count toward the customer's cancellation limit. Block hints in the admin pages say so.
    Files: `fraud.controller.js`, `services/fraud.js`, `models/Order.js`, `AccountReview.jsx`, `FraudDetail.jsx`.
  - Design tokens only: the bell badge (`text-small text-ink` instead of `text-xs text-white`), the bell panel (no
    `shadow-xl`, `border-frame`), `border-border` → `border-line` in the quality report, expense and trend components,
    `text-xs` → `text-small` and `bg-white` → `bg-surface` in the email inbox, and the trend chart's two hex colours →
    `olive-deep` (sales) and `pink-deep` (expenses).
  - Mongoose's deprecated `new: true` replaced with `returnDocument: 'after'` everywhere.
  - Verified: `test/fraudApi.test.js` gained checks that the blocked customer's upcoming order is cancelled, stock and
    slot place come back and the voucher is available again, and that this cancellation doesn't flag them (the test
    fails without the fraud-count change). Full server suite 107/107 with every database test on, with no deprecation
    warnings. Live: reserved a loaf as the demo customer (stock 8 → 7), blocked them (order cancelled, stock 8, slot
    freed), unblocked. Screenshots of the admin bell, admin and partner analytics and the email inbox: no page errors.
    Client lint (same 3 earlier warnings) and build pass.
  - Not done: issues 2 (password change doesn't end other sessions), 5 (rate limits) and 7 (Shohom's reminder switch
    also turns off the bell reminder). The pickup reminder email's HTML still uses its own hex colours (Shohom's code).
- 2026-12-16 — Whole-project audit. Read the server (auth, reservations, payments and bKash verification, rewards and
  vouchers, quality reports, analytics and expenses, admin, notifications) and ran the main flows on the live app:
  reserve, confirm, cancel, pickup with wrong and right code, reward points, voucher apply / reuse / return on cancel,
  review once, quantity and slot limits, role access checks; opened every page for every role in the browser (no app
  errors; only outside images and map tiles fail, blocked by the cloud network). `npm audit`: 0 vulnerabilities in
  server and client.
  - Major bug fixed: a blocked partner's food was still listed, shown on the map and reservable, though the partner
    can't log in to confirm or hand it over. `listing.controller.js` now leaves out partners whose account is blocked
    in search, the map, area list and reservations. Verified: new assertion in `test/fraudApi.test.js` fails before
    the fix and passes after; live check blocked Demo Bakery (gone from search and map, reserve refused 409) and
    unblocked it (back). Full server suite 107/107 with all database tests on.
  - Minor issues reported to the user, not changed: unused CommonJS files in `server/controllers`, `server/models`,
    `server/routes`; Mongoose `new: true` deprecation warnings; password change doesn't end other sessions (JWT lasts
    7 days); a blocked customer's open reservations keep their stock and slot; non-token classes (`shadow-xl`,
    `text-xs`, `border-border`, `text-white`, `bg-white`) in a few components; rate limiting only on login/sign-up
    and FoodBot.
- 2026-12-16 — Status catch-up for features other members built and merged without updating this file:
  M2.2 (Labiba, PRs #7 and #12), M3.5 (Shohom, PR #10 and later fixes), M3.6 (Labiba, PR #11) and M3.8 (Labiba, PR #13)
  moved from ⏳ to 🔄, with notes from reading the code against `plan.md` §1a. Verified: the full server suite on `main`
  with every opt-in database test enabled (107 pass, 0 skipped), which covers bKash, subscription, quality report and
  business tracker rules plus the quality report and tracker APIs. Not verified: none of the four was walked through in
  the browser here, the bKash Sandbox checkout wasn't run (no sandbox credentials), and M3.5 has no tests. They stay 🔄
  until their owners run the flows; M3.5 also has the gaps listed in its row.
- 2026-12-16 — M3.7 FoodBot checked with the real OpenAI API (✅). Fixes from that run: the safety reminder is now
  decided by the question only (it was also firing when an answer mentioned rice or cheese as an example, including on
  an off-topic question), and chat bubbles keep indentation (`pre-wrap`) so nested steps read as a list
  (`design-system/components/ChatMessage/README.md` updated). Verified: `gpt-5.4` answered a biryani storage/reheating
  question, a bread-and-tomato recipe question and an off-topic question (declined) in numbered steps in about 2–8 s;
  reminder on for biryani and doi, off for bread and football; browser walk-through as `plus@savebite.test` asking about
  beef curry shows the answer and one reminder, no page errors. FoodBot API test (stub) passes. Note: this cloud
  session needed `NODE_USE_ENV_PROXY=1` for Node to use its network proxy; a normal computer doesn't.
- 2026-12-16 — FoodBot model: default changed to `gpt-5.4` (user's choice: their OpenAI account gets free daily
  tokens for it with data sharing on, enough for a faculty demo). Requests now send `reasoning_effort: 'low'` and
  `max_completion_tokens: 2000`, so GPT-5 thinking can't use up the whole answer budget. Verified: FoodBot API test
  (stub) checks the model, effort and limit are sent; passes. Not verified: a real `gpt-5.4` response; M3.7 stays 🔄.
- 2026-12-16 — M3.4 Fraud Detection & Account Blocking implemented (✅):
  - Server: `FraudFlag` model (one open flag per customer), `services/fraud.js` runs after a partner marks a
    No-show and after a customer cancels; flags at `fraudNoShowLimit` (3) no-shows or `fraudCancellationLimit` (5)
    cancellations in 30 days, counting only events after the last admin review. Admins get a `fraud`
    notification. Admin API: `GET /api/admin/fraud-flags`, `GET /fraud-flags/:id`, `PATCH /fraud-flags/:id/block|dismiss`
    (reason required), `GET /blocked-users`, `PATCH /users/:id/block|unblock`. `User` stores `blockedAt` / `blockReason`.
    Bell routes are also mounted at `/api/notifications` for customers and admins.
  - Client: `/admin/fraud` (To review / Blocked / Dismissed / Blocked accounts), `/admin/fraud/:id` (counts card,
    recent orders, block or dismiss with reason), bell for admins, limit fields in Platform settings, Block account
    on an approved partner's application page.
  - Verified: `test/fraudApi.test.js` (opt-in `RUN_FRAUD_API_TESTS=1`) on the local replica set: 2 no-shows don't flag,
    the 3rd does and reaches the admin bell; 5 cancellations flag; non-admins get 403; empty reason 400; block stops
    login (403) and the existing token; a second decision 409; dismiss + a further cancel doesn't re-flag; unblock lets
    the customer log in; a blocked partner gets 403 on listing routes; admins can't be blocked. Browser walk-through
    with seeded demo data: 3 no-shows made via the partner API, admin bell → fraud list → detail → block with reason →
    Blocked accounts tab; the blocked customer's login shows "This account has been blocked". Full server suite: 101 pass, 1 skipped.
  - Not done: a blocked customer's open reservations are left as they are (not in the requirement). A blocked
    partner's listings were also left visible at first; fixed in the 2026-12-16 audit (see Log).
- 2026-12-16 — M3.7 FoodBot implemented, real OpenAI call not verified (🔄):
  - Server: `openai` package; `services/foodbot.js` (system prompt for storage / reheating / leftover recipes in
    numbered steps, off-topic questions declined), `POST /api/customer/foodbot` (zod: 1–20 messages, 1,000 chars each,
    last one the question; Plus only via `hasActivePlus`; 503 when no key; 502 when OpenAI fails; rate limit 20 per
    10 min per customer). The safety reminder for cooked rice, dairy, meat, fish and eggs is added by the server from
    the question or the answer, so the model can't skip it.
  - Client: `/customer/foodbot` chat page with example questions, Enter to send, New conversation; Free users see
    a Plus upgrade card. Design system: added `ChatMessage` (user on ink, FoodBot on blue, reminder as a warning
    Alert) and the `chat` icon.
  - Verified: `test/foodbotApi.test.js` (opt-in `RUN_FOODBOT_API_TESTS=1`) with a local OpenAI stub: Free and expired-Plus
    get 403 without calling OpenAI; validation 400s; the request carries the system prompt and history; reminder added
    for biryani / chicken, not for bread, and not shown twice; 503 without a key. Browser walk-through with the stub:
    Free account sees the upgrade card; Plus account asks two questions, the reminder shows once; checked on phone width.
  - Not verified: a real OpenAI response (this cloud session can't reach api.openai.com). To finish: put
    `OPENAI_API_KEY` in `server/.env`, ask a question on `/customer/foodbot`, check the answer, then mark ✅.
- 2026-12-16 — Customer map location marker: replaced the black user pill with a token-based red
  map pin and separate adjacent "You" label; added `location-red` for this marker only and updated
  the NearbyMap preview, design guidance, and plan decision. Verification: client lint and
  production build pass (Vite reports its existing non-blocking MapLibre chunk-size advisory);
  browser DOM checks of the actual marker factory confirm the red pin (`rgb(200, 50, 46)`), ink
  label, 4px gap, and label outside the pin; partner markers remain 24px with name-only labels.
  The authenticated map, GPS positioning, overlap rendering, and shop-preview click were not
  rechecked in this pass; M3.1 remains 🔄.
- 2026-12-16 — Map-data follow-up: the customer page reported 9 approved partners without map points. A read-only check confirmed all nine were `@savebite.test` demo accounts with addresses. Added illustrative fixture coordinates to only those nine missing locations, preserving any existing pins and leaving real partner accounts unchanged. Verification: database query now reports 9 approved partners, 9 with map points, and 0 without. The authenticated customer page has not been refreshed here, so pin rendering and marker-to-shop-preview clicks after the update remain unverified; reload `/customer` to fetch the updated data. These are area-level simulation pins, not verified street addresses.
- 2026-12-16 — In progress: partner signup now requires the existing written business address plus an exact map point selected on the map; the review step displays both. Changing the address or area clears the selected pin. Approved legacy partners without an address or pin are directed to Business profile, and the server blocks new listing creation until both are present. Demo seed scripts add illustrative Dhaka map points only for synthetic demo partners with no saved point, preserve manually selected points, and backfill missing synthetic addresses. Verification: 59 server tests pass, including partner signup schema and listing guard; both seed scripts pass syntax checks; client lint and production build pass; browser walkthrough reached the map step, confirmed submission is blocked without a pin, clicked the map and saw coordinates saved in the form, confirmed the review shows address and coordinates, and confirmed an address change requires selecting a new pin. No application was submitted and no database/seeder was run. Existing non-demo partner locations still require the business owner to select their exact point; the browser logged an aborted OpenFreeMap style request during navigation, so full tile rendering remains unverified. Common workflow 2 and M3.1 remain 🔄.
- 2026-12-15 — In progress: extended the English-only OpenFreeMap/MapLibre basemap to the partner shop-location picker and admin partner map; removed the remaining Leaflet map code and dependency. Preserved click-to-select, GPS centering, save controls, admin partner statuses, selection popups, and fit-all-locations behavior; updated map guidance and stack docs. Verification: client lint passes; focused map tests pass 3/3; production build passes with a non-blocking MapLibre chunk-size advisory; mocked partner browser flow confirmed the map loads, clicking selects coordinates and shows the shop marker/save action, and OpenFreeMap attribution is visible. Admin browser role-flow and live API/database persistence remain unverified. M3.1 remains 🔄.
- 2026-12-15 — In progress: changed the customer home map to free, keyless OpenFreeMap/MapLibre with English/Latin basemap labels only, named restaurant/supershop markers, and the customer-location marker. The map includes every located approved partner returned with reservable food (no radius cutoff) and fits all pins; removed the radius selector. Updated design-system guidance and map tests. Verification: client lint passes; focused map tests pass 3/3; production build passes with a non-blocking MapLibre chunk-size advisory; mocked browser flow confirms customer and partner markers, partner names/listing counts, map attribution, and no radius control. Live API/database and partner/admin map flows remain unverified; those maps still use the existing Leaflet implementation. M3.1 remains 🔄.
- 2026-12-15 — Switched M3.1 from Google Maps to Leaflet/OpenStreetMap for the no-billing demo: partner map points are stored as validated latitude/longitude, customer and admin maps use those points, partners can select their own point, and directions open OpenStreetMap. Removed Google dependencies, key variables, geocoding/backfill code, and the standalone Google setup guide. Verification: client lint passes; production build passes (Vite reports a non-blocking large-chunk advisory); nearby client tests pass 2/2; server tests pass 54/54. A customer browser walkthrough with mocked API data confirmed visible OSM attribution, loaded tiles, partner marker/popup, expanded search controls, and OpenStreetMap directions. Admin/partner browser flows and live database persistence remain unverified; existing partners must set their map point. M3.1 remains 🔄.
- 2026-12-15 — In progress: moved the customer map to the home page with collapsed search details and a current-location marker; removed the standalone map navigation (the old URL redirects home). Added a partner-only location picker and validated `PUT /api/partner/location`, which geocodes and updates only the signed-in partner's saved address/Place ID without changing approval status; added an admin-only map/API covering approved, pending, and rejected partners; expanded backfill to every status and updated setup/design docs. Verification: client lint and production build pass; all 56 server tests pass, including partner location input validation; changed backend files pass syntax checks. Browser role-flow checks could not complete: the shared 5173 tab has an expired auth token and the temporary 5175 origin is rejected by the backend's configured CORS origin. No real Google key is configured; live map interactions and database updates remain unverified. M3.1 stays 🔄.
- 2026-12-15 — In progress: implemented M3.1 Nearby Partner Map, Place ID geocoding/backfill, `/api/listings/nearby` aggregation without the standard 100-listing cap, and the Google Maps setup guide; recorded the approved location/radius/data-source decision in `plan.md`. Verification: client lint/build pass, 2 client map-helper tests pass, all 55 server tests pass; browser check with mocked customer/API responses and Google hosts blocked confirms the map route, 10 km default, area filters, and missing-key setup guidance with no page errors. Live Google Maps/Places interactions, real geocoding, backfill, and Atlas behavior remain unverified because no API keys are configured; M3.1 remains 🔄.
- 2026-12-15 — Changed the customer packaging choice from “No packaging” to “Bring your own”; client lint and production build pass. The Google Maps implementation is paused because Pastel Clinic has no Map component; waiting for approval of a token-based design-system addition and choices for customer and partner locations.
- 2026-12-15 — In progress: added partner-set carry-bag/food-box fees, customer packaging selection and pricing display, server-side fee calculation per cart line, shop-specific pages, and dated pickup-slot labels. Added a repeat-safe demo seeder for four additional approved shops, 16 listings expiring at least three days ahead, and four eligible completed-but-unrated orders; updated setup docs. Verification: 51 server tests pass; client lint/build pass; Atlas contains the expected partners, 16 active listings and four review-eligible orders; browser checks confirmed the directory, shop-only listings, customer packaging totals (fees charged once per line), partner fee persistence, and review forms. Temporary browser-test data was removed. No reservation was submitted, so the transaction-level final charge remains unverified; milestones stay 🔄.
- 2026-12-10 — Reverted the No-Show pickup-slot timing change at the user's request. Restored the prior behavior: the partner can mark an active or confirmed order No-Show after the listing's pickup window ends. Reward Points and other earlier changes remain in place. Verification: 50 server tests pass; client lint and production build pass after the revert.
- 2026-12-09 — M3.3 Reward Points implemented on branch `Reward-points`:
  - `User` stores a point balance; `RewardTransaction` records pickup awards, weekly bonuses and conversions; `Voucher` stores its points cost and value at the admin rate in effect when created.
  - Plus customers receive 10 points when a partner completes a pickup. A transactional check awards 20 points when at least three pickups are completed in the rolling seven-day window, at most once during that window. Duplicate completion requests cannot award twice. Added the Reward points route and its sidebar icon.
  - Customers can view balances/history, convert points into vouchers and apply one voucher to a one-shop, one-pickup-time cart reservation. Cancellation or partner rejection restores the voucher. Added the Reward points customer page and navigation link.
  - Decision X: the bonus is once per rolling seven-day period, as clarified by the user. Updated the M3.3 rules in `plan.md`.
  - Verification: server files pass `node --check`; client `npm run lint`, `npm run build`, and `git diff --check` pass. No database or browser flow has been run. M3.3 remains 🔄 until a MongoDB-backed end-to-end check. This flow requires MongoDB transactions, so the configured database must support transactions.
- 2026-12-09 — Made the M3.3 demo portable to fresh clones:
  - `server/src/scripts/seedDemo.js` now seeds `plus@savebite.test` on Plus with 160 points; its password is `DEMO_PASSWORD` from the local `server/.env`. `techstack.md` documents setup and the reward demonstration steps.
  - Added pure reward-rule tests for the three-pickup threshold, once-per-seven-day bonus, and voucher conversion rounding.
  - Verification: all 31 server tests pass; server JavaScript syntax checks pass; client lint and production build pass. No live Atlas/local MongoDB or browser flow has been exercised yet. M3.3 remains 🔄 until that end-to-end check.
- 2026-12-09 — M2.3 fixes after review of the merged code:
  - Cancel now works for active **and** confirmed reservations (server decides via `canCancel`), records
    `cancelledAt`, and always frees one pickup-slot place (the old "skip if the customer has another
    order in the slot" rule leaked capacity, because reservation adds one place per order).
  - Added **Reorder** on completed, missed, cancelled and rejected orders: adds what is still available
    from the same shop to the cart (matching a closed listing by shop and item name), skips items with a
    saved allergen, and reports what was unavailable. Order cards show the cancel deadline.
  - Removed stray unused files that had been added under `server/` (React pages and components, a second
    `Order` model, old controller and routes).
  - Verification: 28 server tests pass (6 new in `orderCancellation.test.js`); client lint and build pass.
  - Not verified: cancel needs MongoDB transactions (replica set or Atlas); nothing was run against a
    database or clicked through in a browser.
- 2026-12-09 — Fixed the recurring local reservation transaction setup path:
  - Added a cross-platform Docker Compose MongoDB 7.0 single-node replica set on port 27018 with
    automatic, idempotent initialization and a persistent named data volume. New local `.env` files
    point to that replica set. The Windows installed-service script now requests UAC elevation
    instead of immediately failing when started from a normal PowerShell window.
  - Added `npm run setup` to create a local env file with a generated JWT secret and start Compose.
    `npm run dev` now runs setup automatically before starting nodemon. On Windows setup falls
    back to the installed MongoDB service when Compose is unavailable; that
    service setup now reads the config path from the registered service command instead of assuming
    MongoDB 7.0. The backend requires both configuration values and checks for replica-set/mongos
    support on startup, with an actionable message for standalone MongoDB. `techstack.md` documents
    the one-command setup and platform alternatives.
  - Not verified: Docker is unavailable in this environment, so the compose services and an
    actual reservation transaction were not run. Changed JavaScript files and `package.json`
    parse cleanly, and `git diff --check` passes; no runtime or browser flow was exercised.
- 2026-12-09 — Customer order history and cancellation:
  - Added active, completed, missed and cancelled status tabs to Your orders. Awaiting
    reservations can be cancelled from a confirmation step when at least one hour remains
    before pickup. The customer API validates ownership and status, restores listing stock,
    reopens an unexpired sold-out listing, and releases the shared partner pickup place only
    when the customer has no other active reservation in that slot.
  - Verification: code reviewed against the existing MongoDB transaction, customer auth,
    validation, and Pastel Clinic UI patterns. Runtime API/browser verification was not run.
  - Not done: same-partner reorder remains unimplemented; cancellation requires a MongoDB
    replica set, as do the existing reservation and rejection transactions.
- 2026-12-09 — Design-system pass on the whole client (styling only, no content added or removed):
  - `components/ui.jsx`: new `TimePill` (from design-system/components/TimePill).
  - `pages/customer/Dashboard.jsx`: Plan / Email / Phone are glass `StatCard`s (olive, blue, blue);
    cart panel is `glass` (was solid + shadow), cart button flat (shadow only on glass); "Your cart:";
    off-token `rounded` / `text-2xl` replaced with tokens.
  - `pages/partner/ApprovedDashboard.jsx`: card titles end with a colon; pickup-slot pills are pink
    `TimePill`s; order cards inside "Pickup orders:" are sunken rows (were a card in a card);
    analytics colours by meaning ("Picked-up orders:" yellow, ratings olive); price in `text-label`.
  - `pages/partner/Dashboard.jsx`, `pages/admin/ApplicationDetail.jsx`: colon titles, detail rows as
    uppercase caption + `text-label`, alert headings `text-label`.
  - `pages/partner/ListingForm.jsx`, `pages/RegisterPartner.jsx`: colon on the card title.
  - Verified: customer home, search, cart (item added then removed, nothing reserved), reviews and
    profile in the browser at desktop and 375px; lint, build and server tests (22/22) pass; the
    removed lines in the diff are only markup and classes.
  - Then checked in the browser with the demo accounts: approved partner (dashboard, orders,
    listings with pink time pills, new-listing form opened and left unsaved, analytics colours,
    reviews), pending partner, rejected partner (resubmit form opened, not sent), admin application
    detail, and the partner sign-up step title. No new console errors. Nothing was saved or sent.
- 2026-12-09 — M2.4 profile page restyled with Pastel Clinic (`client/src/pages/customer/Profile.jsx`):
  greeting then a count line ("1 dietary need and 2 allergies saved…"), two glass `StatCard`s for
  what is saved (blue "Contact:" with phone and area, olive "Dietary needs:" with needs, allergy
  count and "Avoiding …"), forms stay in cream cards with colon titles, cards spaced `space-3`.
  Verified in the browser: cards update after "Save profile"; layout checked at 1280px, 800px and
  375px; no new console errors; lint and build pass. The demo customer's preferences were set for
  the test and then cleared again.
- 2026-12-09 — Test pass of M1.4 and M2.4, two fixes:
  - Fixed: the profile form kept showing the typed name / phone after saving (e.g. spaces,
    `+880 …`) while the server stored the cleaned values; it now shows what was saved.
  - Fixed: the admin setting was labelled "Quantity limit per order", but listings enforce it per
    item (decision in plan.md §M1.1); relabelled "Quantity limit per item" with a matching hint.
  - Verification (local MongoDB, demo data): 42/42 scripted M1.4 checks (401/403 access, totals
    equal direct database counts, every settings validation rule, rejected saves change nothing,
    reading doesn't move "last changed", 30% minimum refuses a 25% listing and accepts 30%, new
    listing +1 and paused listing −1 on the total, limit 1 refuses a 2-unit reservation,
    approve / reject / 409 / 400 on applications with totals following); 15/15 M2.4 edge cases
    (blank name, trimming, `+880` phone, area length, wrong types, missing preferences, 73-char
    password, blocked and admin accounts, older accounts get defaults). Browser: admin totals,
    settings field errors, save + "Last changed", values kept after reload; profile save updates
    sidebar name and home greeting, Area field labelled. Server tests 22/22, client lint and build
    pass. Test accounts and the test listing were deleted afterwards.
  - Known, not changed: "Active listings" follows decision H, so a listing whose shop has closed
    for the day but whose expiry date is today still counts, while search hides it (no slots left).
    A password change doesn't sign out other sessions.
- 2026-12-09 — M2.4 Customer Profile & Dietary Preferences implemented:
  - Server: `User` gets `area` and `dietaryPreferences` (vegetarian, halal, allergens); `Listing`
    gets `allergens` and `halal`. New `PUT /api/customer/profile` and `PUT /api/customer/password`
    (zod schemas in `validation/customer.schemas.js`); the listing schema accepts the two new
    fields, defaulting to none / not halal.
  - Client: new `pages/customer/Profile.jsx` with a Profile menu link (`user` icon); partner
    `ListingForm` has allergen chips and a halal checkbox; customer listing cards show a Halal tag,
    "Contains …", an olive "Good match" tag, and a yellow allergen warning with a tick
    required before Add to cart.
  - Verification: 18/18 scripted API checks (save and de-duplicate preferences, field errors for
    bad phone / unknown allergen, email and role can't be changed, wrong current password and short
    new password refused, password change and restore, 403 for partners, 401 without login,
    partner saves allergens / halal, older form bodies still save). Server tests 22/22; client lint
    and build pass. Browser, local MongoDB with demo data: partner marked Croissant Box dairy +
    gluten + halal through the form; customer saved Halal + Nuts → croissant shows the "Good match" tag;
    added Dairy → match tag gone, warning shown, Add to cart disabled until ticked, then added;
    phone error, mismatched and wrong password errors shown; no overflow at 375px.
  - Not done: the allergen tick is only checked in the browser, not by the server. Demo seed
    listings have no allergens or halal set. Not run against Atlas. Other partners' listings
    must be edited to add allergen info. The "This food is halal" checkbox uses Checkbox for an
    attribute, while its README limits it to confirmations: needs the user's OK or a design-system note.
- 2026-12-08 — Admin order card shows all six order statuses (M1.4):
  - Added Confirmed and Rejected to the Orders card in `client/src/pages/admin/Dashboard.jsx`, so
    the breakdown matches the total.
  - Verification: client lint passes; browser check at desktop and mobile width shows all six
    statuses with no horizontal overflow or console errors. Sample numbers came from a temporary
    stand-in API, not a database (none is set up on this machine).
  - Not done: not checked against a real database. The card has six stats, more than the two to
    three in the StatCard guideline (it already had four).
- 2026-12-08 — Partner opening hours, pickup schedules, and review access completed:
  - Partners configure a daily opening/closing range and closed weekdays. New and edited listings
    get 30-minute slots during open hours through expiration-day closing; saving profile hours
    regenerates active unreserved listings. Listings with reservations keep their existing slots,
    and partners with no configured hours must set them before customer listings are shown.
  - Customer Reviews shows submitted reviews and the form for eligible picked-up orders; Your
    orders lists reservations without review actions. Shops & Restaurants links to Reviews for
    review guidance. Partners have a Reviews panel/API with an all-time average, count,
    and recent reviews; the selected-period analytics reflect new ratings.
  - Demo seeding adds sample reviews for the bakery, restaurant, and supershop, plus an eligible
    unreviewed picked-up order. Corrected the review submission guard to accept legacy null ratings.
  - Verification: 14 server tests pass; client lint/build and server syntax checks pass. Browser
    checks show the eligible demo review form, customer-owned reviews, public partner ratings,
    the Shops & Restaurants guidance, and 30-minute slots for unreserved demo listings. API checks
    verified partner review summaries, a profile-hours change regenerating 08:00/08:30 slots,
    review submission increasing the partner average/count and analytics count; test review data
    was cleaned up. The demo seeder ran against local `savebite` without resetting passwords.
  - Not done: reserved legacy listings retain their existing 15-minute slots by design. Existing
    partners without configured hours must set them in Business profile. The partner Reviews panel
    itself was not separately opened in the browser; its API and client build were verified.
- 2026-12-08 — Partner reviews now refresh while the Reviews panel is open:
  - The panel reloads partner-specific reviews every 15 seconds and when its browser tab regains
    focus. Background refreshes preserve the displayed reviews instead of replacing them with a
    loading state.
  - Verification: client lint and production build pass. The live partner view was not exercised
    in an authenticated browser session.
- 2026-12-08 — Customer order history and review activity separated:
  - Review submission and submitted review details are available only in the Reviews page.
    Your orders now shows reservation details without review forms or ratings, and Shops &
    Restaurants directs customers to Reviews.
  - Verification: client lint and production build pass. Browser checks confirm Your orders
    contains no review controls or submitted review details and Reviews lists the customer's
    submitted reviews. All demo orders available in this browser session were already rated, so
    a pending review form could not be exercised after moving it; the authenticated partner
    browser flow also remains unverified.
- 2026-12-08 — Added Analytics Demo Bakery review-test data:
  - Added an idempotent `seed:reviews-demo` command with three bakery listings and two completed,
    unrated pickup orders belonging to Demo Customer. Existing account passwords and reviews are
    preserved.
  - Verification: the seed command connected to the local database, created the 3 listings and 2
    orders, and a second run created 0 duplicate orders. Customer browser shows all 3 listings;
    Your orders shows the new orders as Picked up without review UI, and Reviews shows both
    unrated orders with rating choices and short-review fields. Neither review was submitted.
- 2026-12-08 — Pickup windows now begin at posting and use 30-minute slots:
  - New listings start pickup availability when posted, with slots every 30 minutes through the
    selected expiration date's end in Dhaka time. The customer can reserve the currently active
    slot until it ends; the final slot is clipped at expiration. Editing an unreserved listing
    applies the new schedule. Existing listings retain their stored slot duration.
  - Removed manual pickup start/end inputs, updated customer and partner slot copy, and changed
    completed-order labels/actions to “Picked up” while retaining the internal `completed` status.
    Demo seed listings use the new schedule.
  - Verification: all 12 server tests pass; client lint, production build and server syntax checks
    pass. A live API flow verified listing creation, posting-time start, Dhaka end-of-day expiry,
    30-minute slot spacing, reservation during the active slot, confirmation and picked-up
    completion. Temporary verification listing, order and slot data were removed.
  - Not verified: a full visual browser walkthrough of the new partner form and a newly created
    listing; existing published listings were intentionally left unchanged.
- 2026-12-08 — Partner order decisions, stock release, savings, and customer refresh:
  - Added awaiting-confirmation → confirmed → picked-up transitions and pre-pickup rejection.
    Rejection returns each item to active stock and releases the shared slot reservation once
    in a MongoDB transaction. Reservation orders now snapshot original prices and total savings;
    older orders derive savings from the listing price while its post-reservation edit lock
    protects that value. Customers see the order state, pickup code, savings, or rejection notice.
  - Customer listings and order status refresh when returning to the tab, with an explicit
    Refresh listings action. Order badges use olive; listing-status badges remain neutral.
    Updated `plan.md`, the design-system guidance and preview for the chosen status color.
  - Verification: all 12 server tests pass; client lint and production build pass. Live API flow
    verified stock changing 2 → 1 on reservation and back to 2 on rejection, slot capacity release
    only once, partner profile edits appearing in marketplace results, confirmed → picked-up state,
    saved totals and review eligibility, plus legacy savings fallback. Browser checks confirmed
    customer refresh/savings/olive order badge and partner confirm/reject actions; active listing
    badges remain neutral. Temporary verification listings, orders, and pickup slots were removed.
    Pickup-code verification and the no-show action remain outside this change.
- 2026-12-08 — Customer navigation and controls refined:
  - Added sidebar links for Home, Shops & Restaurants, and Reviews. Home keeps the combined
    dashboard; the other destinations filter out unrelated shop, review, and order content.
  - Kept Log out visible in a persistent top-right top bar at desktop and mobile sizes, alongside
    the existing sidebar/menu option; made the top-bar control more prominent with a dark button
    and logout icon. Added a cart icon to the fixed cart button.
  - Added approved-partner sidebar routes for orders, listings, analytics, business profile, and
    listing history. Each route shows only that section; Dashboard keeps the combined view.
  - Verification: client lint/build pass; browser checks confirm route-specific content, combined
    Home content, sidebar links, logout visibility and navigation to login, and the cart icon.
    Partner routes show only their selected section, Dashboard shows the combined view, and logout
    is top-right on desktop and mobile.
    Customer and partner demo credentials were verified against the local login API.
- 2026-12-08 — M3.2 review and rating implemented:
  - Customers can review only their own completed orders from pickup time through 7 days later.
    Ratings are 1–5 stars; a trimmed review is required and limited to 500 characters. An atomic
    update prevents a second review on the same order.
  - Partners can mark their active orders completed after pickup time. Customer order history
    provides the review form and shows submitted reviews; available shop profiles show the
    average and up to five recent reviews, with customer first names.
  - Updated the analytics demo orders with sample review text. Fixed the missing shared pickup-slot
    model import in the reservation path.
  - Verification: 10 server tests pass; client lint/build pass; browser shows order history,
    sample reviews, and 4.7/5 across 3 reviews. API flow verified partner completion, customer
    review, duplicate-review rejection (409), and public summary update; temporary test order
    removed.
- 2026-12-08 — Configured local MongoDB as a single-node `rs0` replica set:
  - The Administrator-run setup backed up `mongod.cfg`, enabled and initialized `rs0`, and
    updated `server/.env` to include `replicaSet=rs0`; existing database files were preserved.
  - Verified the application URI reports `rs0` as primary and a transaction commits successfully;
    its temporary verification collection was removed. This enables the transaction-backed
    listing and reservation paths locally but does not provide replica redundancy.
  - The backend process predates this configuration and must be restarted to reload `server/.env`.
- 2026-12-08 — Added a direct **Log out** button to the signed-in mobile header; desktop retains
  the sidebar option. Set the local demo customer password to match the analytics partner demo
  password so the customer and partner previews can be switched between. Verified in the browser
  at mobile width by logging out and signing in as customer, then logging out and signing in as
  partner; client lint and production build pass.
- 2026-12-08 — Analytics demo account ready:
  - Added an approved `analytics@savebite.test` partner, two sample listings, and three
    completed, rated orders to the local demo seed.
  - Verified local login and the monthly report API: 6 meals, 3 completed orders, 1,452 revenue,
    a 10:00 pickup-hour peak, and a 4.7 average rating from 3 reviews. The seeded orders are
    preview data, not real reservations.
  - Verification: 8 server tests pass; client lint and production build pass. The configured
    MongoDB is standalone, so transaction-backed reservation checkout remains unavailable.
- 2026-12-08 — Customer preview refinements:
  - Moved the cart to an expandable fixed control in the dashboard's bottom-left corner.
  - Replaced generic shop-item photos with matching product photos and seeded 13 simple items:
    supershop staples, restaurant meals, and catering rice sets.
  - Added a food expiration date to listing creation/editing and the customer preview; server
    validation prevents a pickup window from extending past the expiry date.
  - Verification: 8 server tests pass; client lint and production build pass; browser confirms
    all 14 visible preview listings show an expiry date, product images load, and the cart button
    is fixed at bottom-left. The local Vite preview responds at `http://localhost:5173/customer`.
- 2026-12-07 — Multi-item storefront and preview data added:
  - Customers can set a quantity and pickup slot per item, build carts across shops, and see
    separate cart/order groups by shop and pickup time. Pickup capacity is shared across that
    shop's items; orders retain legacy single-item fields and also store line items and totals.
  - Added shop photo URLs and Supershop / Catering business types. Demo seed now includes eight
    sample items across the bakery, supershop, restaurant, and catering partner accounts.
  - Verification: 8 server tests pass; changed server files pass syntax checks; client lint and
    production build pass. Browser preview shows all four shops, loaded photos, and correct
    same-shop / cross-shop cart grouping.
  - The configured MongoDB is still standalone: browse and cart preview work, but committing
    reservations requires replica-set transaction support (for example Atlas).
- 2026-12-07 — M1.1 and M2.1 implementation is in progress:
  - Added partner profile/listing management, server-calculated sale prices, monthly/yearly
    completed-order analytics, listing expiry/sell-out lifecycle, and 15-minute pickup slots.
    Added a basic customer reservation flow with per-slot capacity and stock updates in a
    MongoDB transaction. Listing changes are locked after the first reservation, and past
    pickup slots are hidden and rejected.
  - Decisions: image URLs; lock edit/pause/resume after first reservation; include the basic
    reservation flow to exercise slot capacity.
  - Verification: 6 focused server tests pass; all server JavaScript passes `node --check`;
    client lint and production build pass. The demo customer can see a sample listing through
    the API.
  - DB check: the configured MongoDB deployment is standalone, so the app's transaction-based
    listing creation and reservations are blocked until it is switched to Atlas or configured
    as a replica set. The API now returns a specific 503 message for this case. Completed-order
    analytics await M1.3 order completion, and average ratings await M3.2.
- 2026-12-01 — Read functional requirements; wrote `plan.md` and `progress.md`. Waiting on decisions A–F before coding.
- 2026-12-02 — Decisions A–F set to the recommended options. Common workflows 1 & 2 implemented:
  - API: 46/46 scripted checks pass (register, login, `/me`, duplicates, validation, role guards,
    reject → resubmit → approve, approved-partner guard, blocked accounts).
  - Browser: partner 3-step sign-up → pending dashboard → admin rejects with reason → partner sees
    reason, resubmits → admin approves → partner sees approved; customer sign-up incl. duplicate
    email error; role redirects; session survives reload; phone-width layout.
  - Not yet tested against the real MongoDB Atlas cluster (no `server/.env` yet).
  - Partner application result email is a TODO for M3.5 (Notifications).
- 2026-12-02 — Added `CLAUDE.md` with the rule that every implementation is recorded here. `CLAUDE.md` and `plan.md` are tracked in git.
- 2026-12-02 — Added a "Coding practices" section to `CLAUDE.md` (think before coding, simplicity first, surgical changes, goal-driven execution), adapted to SaveBite from multica-ai/andrej-karpathy-skills (MIT). Existing rules and conventions unchanged.
- 2026-12-02 — Added §1a "Functional requirements" to `plan.md`: overview, roles, and every feature (Common 1–2, M1.1–M3.8) with the document's wording, a rules checklist and open questions; added the member column to the scope table. Docs only, no code changed. Open questions per feature still need answers before each one is built.
- 2026-12-02 — Planned M1.4 in `plan.md` §7: decisions G–N, the `Settings` model with defaults, three admin endpoints (stats, get/put settings), the control panel page at `/admin` (applications move to `/admin/applications`), how each setting is copied into new records so old ones never change, and four milestones with checks. G–J chosen by the user; K–N are the recommended defaults. Docs only; M1.4 still ⏳, no code written.
- 2026-12-02 — M1.4 milestone 1 (settings model + API) implemented:
  - `server/src/models/Settings.js`: single `Settings` document with the seven parameters and their defaults; `getSettings()` creates it on first read (timestamps off on that read, so `updatedAt` only moves on a real change).
  - `server/src/validation/admin.schemas.js`: zod `settingsSchema`, all seven fields required, ranges as in plan §7.
  - `admin.controller.js` + `admin.routes.js`: `GET /api/admin/settings`, `PUT /api/admin/settings` (admin only; records `updatedBy` / `updatedAt`).
  - Verified: 23/23 scripted API checks on a local throwaway MongoDB (in-memory, port 27999): defaults on an empty DB, 401 without token, 403 for customer and partner, valid PUT saved and returned with who/when, a read doesn't move `updatedAt`, out-of-range / non-integer / string / missing / empty values → 400 with field errors and no change, unknown fields ignored. One settings document in the DB afterwards.
  - Not done yet: milestone 2 (`GET /api/admin/stats`), milestone 3 (control panel page). Not run against MongoDB Atlas. No later module reads the settings yet (M1.1, M2.2, M3.3, M3.8 will).
- 2026-12-02 — M1.4 milestone 2 (stats API) implemented:
  - `admin.controller.js` `getStats` + `GET /api/admin/stats` (admin only): users total / by role / blocked, partners total / by approval status, `activeListings`, orders total / by status (`active`, `completed`, `noShow`, `cancelled`). Counted live with aggregate / countDocuments.
  - `activeListings` and `orders` are fixed at 0 with `TODO(M1.1)` / `TODO(M1.3)`: those models don't exist yet (decision L). The order status keys are a proposal; M1.3 should use the same names or change both.
  - Verified: 10/10 scripted checks on a fresh throwaway MongoDB: empty platform (admin only) counts; after seeding 3 customers, 4 partners (1 approved, 1 rejected, 2 pending) and blocking 1 customer → users 8 (3/4/1, 1 blocked), partners 4 (2/1/1); listings and orders 0; 401 without token, 403 for customer and approved partner. Milestone 1's 23 settings checks re-run on the same server: all pass.
  - Not done yet: milestone 3 (control panel page). Not run against MongoDB Atlas.
- 2026-12-02 — M1.4 milestone 3 (admin control panel page) implemented; M1.4 marked ✅:
  - `client/src/pages/admin/Dashboard.jsx`: four stat cards (users, partners with a "Review N pending" link, active listings, orders, each with its breakdown) and the settings form (seven number fields with units and hints, field errors from the API, "Last changed by … " line, note that changes apply to new transactions only). Uses the existing `Card`, `Field`, `Button`, `Alert` styling.
  - `App.jsx`: `/admin` → control panel; partner applications moved to `/admin/applications`. `ApplicationDetail.jsx` back link updated.
  - Verified: `npm run lint` clean, `npm run build` passes. Browser walk-through against a throwaway MongoDB seeded with 3 customers (1 blocked), 4 partners (1 approved, 1 rejected, 2 pending): admin login lands on the panel; totals match (8 users, 4 partners, 0 listings, 0 orders); minimum discount 20 → 25 saved, "Last changed by Test Admin" shown, value kept after reload; quantity limit 50 → "Quantity limit must be at most 20" on the field, value not saved; "Review 2 pending" → applications list → detail → back link returns to the pending tab; no horizontal overflow at 375px; desktop layout checked. Console: only the intentional 400 from the invalid save.
  - Not done / not verified: listing and order totals are placeholders (0) until M1.1 / M1.3; settings aren't read by any other feature yet; not run against MongoDB Atlas. Seen in passing, not fixed: below ~300px wide the existing navbar's Log out button overflows (pre-existing, not part of M1.4).
- 2026-12-02 — M1.4 remaining workflow checks, in the browser against a fresh throwaway MongoDB (no code changed):
  - Access: a guest opening `/admin` → `/login`; a customer → `/customer`; an approved and a pending partner → `/partner`, for both `/admin` and `/admin/applications`.
  - Totals follow admin actions: approving a partner in the UI → panel shows 2 approved / 1 pending and "Review 1 pending"; rejecting the last one → 0 pending and the link reads "Partner applications →"; a new customer sign-up → users 8 → 9.
  - Form: an empty field is blocked ("Service fee must be a number"); decimals (12.5, 1250.5, 1.75, 7.5) and seven fields changed in one save are stored exactly and shown after reload; two invalid fields in one save (12.5 % discount, −5 fee) both show their errors and nothing changes.
  - Still not verified: MongoDB Atlas (no `server/.env`); "changes apply only to new transactions" (no listings, orders or payments yet, so it's checked when M1.1 / M1.3 / M2.2 are built).
  - Small wording point, not changed: an empty field says "must be a number"; "is required" would read better.
- 2026-12-02 — M1.4 settings validation message: an empty or missing value now says "<field> is required" (e.g. "Service fee is required"); a non-number still says "must be a number" (`server/src/validation/admin.schemas.js`). Verified: schema check for empty / missing / text / negative / valid values, the 23 settings API checks re-run (all pass), and a PUT with an empty and a missing field returns both "is required" messages. Not re-checked in the browser (the page shows the API's message unchanged).
- 2026-12-02 — Added the Pastel Clinic design system to the repo as `design-system/` (README brand book, `tokens.json`, `components/<Name>/README.md` + `preview.html` for 11 components, `bundle.js` / `bundle.css` / `index.d.ts` as reference), copied from the latest published version (checked identical to what was built). Added CLAUDE.md Rule 4: every design follows the design system 100% (tokens only, its components and rules, fixed pastel meanings, extend the system before using anything it lacks); `techstack.md` updated. Docs only, no app code changed. Not done: tokens in Tailwind, shared components, restyling the existing pages (see "Design system" table).
- 2026-12-02 — Planned the restyle to Pastel Clinic in `plan.md` §8: inventory of every page and shared component, decisions O–V (O–R chosen by the user: sidebar frame, no new error colour, neutral status badges, staged rollout), the design system additions it needs (Field, Checkbox, Alert, Stepper, Spinner, EmptyState, AppShell, 7 icons), how tokens map into Tailwind, and 5 milestones with checks. Docs only, no code changed.
- 2026-12-02 — Restyle milestone 1 (foundation) implemented:
  - `design-system/`: documented the SaveBite additions (`Field`, `Checkbox`, `Alert`, `Stepper`, `Spinner`, `EmptyState`, `AppShell` READMEs, a "SaveBite additions" section in `README.md` incl. the 7 new icons). Field borders use `frame` (3:1), not `line` as first planned.
  - `client/index.html`: Instrument Sans from Google Fonts. `client/src/index.css`: all colour tokens, radii and the 7 text styles in `@theme`; body on `canvas`. The old `brand-*` greens stay until milestone 5.
  - `components/Icon.jsx` (only icons in use), `components/buttonClass.js`, `components/ui.jsx` rebuilt with the same exports (`Field`, `Button`, `Alert`, `Card`, `StatusBadge`) plus `IconButton` and `Spinner`; `Spinner.jsx` uses it. `components/AppShell.jsx`: ink sidebar (role links, user, log out), phone top bar + drawer, and `GuestLayout` top bar. `App.jsx` routes through them. `Navbar.jsx` removed.
  - Verified: `npm run lint` clean, `npm run build` passes. Browser against a throwaway MongoDB: Instrument Sans loads, body is `canvas`; login wrong password → pink alert with icon; empty email → `aria-invalid`, 2px ink border, icon + message; admin lands in the sidebar frame, active link correct on panel / applications / application detail; at 375px the menu opens a drawer (focus on Close), closes on Escape, scrim and link, no horizontal overflow; Log out from the drawer → `/login`, token cleared, guest top bar; customer and partner each see their own sidebar with the active Dashboard link.
  - Not done: page content (headings, cards, links, tabs, review boxes) still uses old classes until milestones 2–4; `Checkbox`, `Stepper`, `EmptyState`, `Chip`, `StatCard`, `ListRow` are documented but built in the milestone that first uses them. The design system additions exist only in the repo, not in the published artifact.
- 2026-12-02 — Restyle milestone 2 (guest pages) implemented:
  - `Home.jsx`, `Login.jsx`, `RegisterCustomer.jsx`, `RegisterPartner.jsx`: design system text styles (`display`, `heading`, `title`, `body`, `caption`), `muted` secondary text, ink underlined text links (`linkClass` in `components/buttonClass.js`), button-styled links via `buttonClass()`. Partner sign-up: `Stepper` (chips with short labels Account / Business / Licence), `Checkbox`, review box on `surface-sunken`. `ui.jsx` gained `Checkbox` and `Stepper`. Content and logic unchanged.
  - Verified: no `stone-|brand-|red-|amber-|sky-|shadow`, `text-xs…2xl` or `font-bold` left in these pages; lint clean, build passes. Browser against a throwaway MongoDB: customer sign-up empty → 4 field errors with icon; duplicate email → pink alert + email field error; new email → lands on `/customer`. Partner sign-up: step 2 empty → 4 errors incl. select and textarea, stepper shows 1 done / 2 current / 3 dashed; step 3 without confirm → alert; duplicate email at submit → jumps back to step 1 with the email error; new email → lands on `/partner` (pending). All four pages: no horizontal overflow at 375px.
  - Not done: customer / partner / admin page content (milestones 3–4).
- 2026-12-02 — Restyle milestone 3 (customer and partner pages) implemented:
  - `customer/Dashboard.jsx`: `display` greeting, info cards with uppercase `caption` labels, `EmptyState` placeholder. `partner/Dashboard.jsx`: `heading` title, `title` section headings, `muted` labels, `EmptyState` for the listings placeholder; pending / approved / rejected logic unchanged. `ui.jsx` gained `EmptyState`.
  - Verified: no old classes left in either page; lint clean, build passes. Browser against a throwaway MongoDB: customer dashboard renders in the frame; rejected partner sees the reason in the pink error alert; Edit and resubmit with an invalid licence → field error, with a valid one → back to Pending showing the new licence; after an admin approval (via API) → olive success alert + empty state; spinner shows while loading; both pages have no horizontal overflow at 375px.
  - Not done: admin pages (milestone 4), lock-in (milestone 5).
- 2026-12-02 — Restyle milestone 4 (admin pages) implemented:
  - `ui.jsx` gained `StatCard` (pastel, title with colon, value-first stats with uppercase captions, extra line), `Chip` (22px, dashed / ink) and `ListRow` (sunken row link with a deep-tone icon disc). `StatusBadge` got a 1px `line` hairline so it shows on sunken rows (documented in `design-system/README.md`).
  - `admin/Dashboard.jsx`: four `StatCard`s in a 2 × 2 grid (Users yellow, Partners olive, Active listings blue, Orders pink, decision T), settings card in design system type. `admin/Applications.jsx`: status tabs as `Chip`s (`role="tab"`), applications as `ListRow`s, `EmptyState` when none. `admin/ApplicationDetail.jsx`: design system type, ink text back link, approve / reject confirm boxes on `surface-sunken` with a ghost Cancel; Reject stays outlined (decision P); licence number no longer monospace (only Instrument Sans).
  - Verified: `grep` finds no old classes anywhere in `client/src` except the `brand-*` definitions in `index.css` (removed in milestone 5); lint clean, build passes. Browser against a throwaway MongoDB: panel cards show the right totals; settings 95 % → field error + pink alert, 25 % → olive success + "Last changed by Test Admin"; "Review 2 pending" → applications; Pending / Approved / Rejected chips switch tab, URL and rows; approve Shop 3 via confirm → success + Decision card; reject Shop 4 with an empty reason → field error, with a reason → rejected + reason shown; panel then shows 2 approved / 0 pending / 2 rejected and the link reads "Partner applications"; Pending tab shows the empty state; panel, applications and detail have no horizontal overflow at 375px.
  - Not done: milestone 5 (remove the green palette, switch off Tailwind's default colours, full walk-through).
- 2026-12-02 — Restyle milestone 5 (lock-in) implemented; the restyle is complete:
  - `client/src/index.css`: removed the `brand-*` greens; `--color-*: initial` switches off Tailwind's built-in palette, so only the design system colours can be used.
  - Verified: `grep` of `client/src` finds no old palette, size, weight, shadow or arbitrary colour classes (one false positive: `whitespace-nowrap`). Built CSS defines exactly the 19 design system colours, no `oklch` palette values; other hex values are transparent, the ink 40 % scrim and Tailwind's unused ring-offset default; the only box-shadows draw rings / hairlines. Contrast (WCAG, from `tokens.json`): all 28 text / border pairs in use pass (lowest: ink-soft on olive 4.92, ink on olive-deep 5.09; borders ≥ 5.5:1). Full walk-through at 375px against a fresh throwaway MongoDB, all through the UI: customer sign-up → dashboard → log out from the menu; partner 3-step sign-up → pending → log out; admin panel totals → menu → applications → reject with reason → totals update; partner sees the reason, edits and resubmits; admin approves and saves a 12.5 ৳ service fee; partner sees the approved view. Then at 1280px every page (home, login, both sign-ups, 404, customer, partner, admin panel, applications, detail, plus login and sign-up error states) was audited element by element: every computed text, background and border colour is a design system token; no horizontal overflow at either width. Console: only expected 4xx responses from deliberate bad input, no JavaScript errors.
  - Open: `muted` text on `line` (a list row's hover background) is 4.38:1, just under 4.5:1. The design system's own row component uses this hover, so per CLAUDE.md Rule 4 it is left unchanged until the user decides.
- 2026-12-02 — Row hover contrast fixed (user approved): in `ListRow` (`client/src/components/ui.jsx`) the subtitle and right-hand text switch from `muted` to `ink-soft` while the row is hovered (7.44:1 on `line`, was 4.38:1), as a selected row already does. Recorded in `design-system/README.md` ("List row hover"). Verified: lint clean, build passes; in the browser a real mouse hover on an applications row gives background `#d9d1bf` with text `#3d3a36`, while the other row keeps `#605c55` on `#ece6d6` (5.34:1).
- 2026-12-02 — Demo accounts: `server/src/scripts/seedDemo.js` + `npm run seed:demo` create or reset six accounts (admin, customer, blocked customer, approved / pending / rejected partner), all `@savebite.test` sharing one password; refuses to run when `NODE_ENV=production`. Listed in `techstack.md` ("Demo accounts"). Verified on a fresh throwaway MongoDB: seeding twice gives exactly 6 users / 3 partners (no duplicates); logins return admin / customer / partner with the right approval states and the rejection reason, the blocked one gets 403; production run refused; the demo admin logs in through the app and sees the panel. Not run against Atlas.
- 2026-12-02 — Demo password moved out of git: `seedDemo.js` now reads `DEMO_PASSWORD` from `server/.env` (required, ≥ 8 chars; blank entry added to `.env.example`). The credentials live in `DEMO_ACCOUNTS.md` at the repo root, which is in `.gitignore`. `techstack.md` keeps the account list but not the password. Reason: if the demo accounts were ever seeded into the deployed Atlas database (Railway doesn't set `NODE_ENV=production` by default), a password published on GitHub would give anyone the demo admin login. Not pushed.
- 2026-12-02 — Control panel stat cards reworked after user feedback (cards looked empty, small text, missing the reference's background shapes): `StatCard` (`client/src/components/ui.jsx`) gained an optional headline `value` in `display` (40px) and draws the design system shape for its tone (yellow cross, pink heart, olive triangle, blue burst) in the deep tone, bleeding off the top-right corner; right padding keeps text clear of the shape because `ink-soft` on `olive-deep` is 3.07:1. `admin/Dashboard.jsx`: each total is the headline, breakdowns below (Users: customers / partners / admins + blocked; Partners: approved / pending / rejected + review link; Orders: all four statuses). Documented in `design-system/components/StatCard/README.md` and the SaveBite additions in `design-system/README.md`. Verified: lint clean, build passes; screenshots at 1280 and 375px; a bounding-box check found no card text touching its shape at 375, 768, 1024 and 1280px; no horizontal overflow at 375px.
- 2026-12-02 — Stat card shapes tilted and cropped like the reference (user feedback: shapes were upright and fully visible): each tone has its own angle and edge (cross 15° top, heart −14° top, triangle −20° bottom, burst 12° bottom), pushed further off the right edge; size 112px / 160px from 1024px. Recorded in `design-system/components/StatCard/README.md`. Verified: lint clean, build passes; screenshots at 1280 and 375px; the bounding-box check (using each tilted shape's full box) finds no text overlap at 375, 768, 1024 and 1280px; no horizontal overflow at 375px.
- 2026-12-02 — Glass UI added (user request; the linked repo emilkowalski/skills has no "Glass UI" skill, the guidance used is `apple-design` §12 "Materials & depth"). Decisions with the user: glass on floating layers + stat cards, frosted panel over the card shapes, heart → half-round arch, one soft shadow allowed on glass only.
  - Design system: `shadow` family with `shadow-glass` in `design-system/tokens.json`; "Glass" rules in `design-system/README.md` (where glass is used, text on glass is ink / on-ink, never glass on glass, solid fallbacks), the "flat" rule notes the one exception; `components/StatCard` and `components/AppShell` READMEs updated; CLAUDE.md Rule 4 updated to match.
  - Code: `client/src/index.css` adds `--shadow-glass` and three utilities (`glass`, `glass-dark`, `glass-panel`), each solid with no blur under `prefers-reduced-transparency: reduce` and `prefers-contrast: more`. `AppShell.jsx`: sticky glass phone top bar and guest top bar, dark-glass phone menu sheet; the wide-screen sidebar stays solid ink. `ui.jsx` `StatCard`: larger tilted shape under a frosted `glass-panel` (shape sharp at the edge, blurred through the glass), all panel text ink, pink shape is now a half-round arch.
  - Not changed: approve / reject confirm boxes stay solid (they sit inside a solid card, nothing passes behind them, so glass would be invisible); content cards and forms stay solid.
  - Verified: lint clean, build passes, built CSS contains all three utilities and their fallbacks. Worst-case contrast with the brightest / darkest token behind each glass: menu on-ink 13.28, on-ink-muted 5.15, pink-accent 7.66; top bar ink 9.75; card panel ink 8.41. Playwright: control panel at 1280px; at 375px content scrolls under the sticky glass top bar (blur + shadow computed), the menu sheet is dark glass, the guest top bar is sticky glass on sign-up, no horizontal overflow; with `prefers-contrast: more` emulated all three surfaces turn solid with no blur. `prefers-reduced-transparency` can't be emulated in Playwright; its rules were confirmed in the built CSS only.
- 2026-12-02 — Stat cards changed to whole-card glass (user feedback: the card itself should be the glass, not a glass panel in front of a pastel card). `StatCard` (`client/src/components/ui.jsx`): the card is one surface — canvas base, the tilted shape, then a full-card layer of its pastel at 65% with a 12px blur, 1px `surface` edge and `shadow-glass`; all text ink. Removed the unused `glass-panel` utility and the solid `PASTEL` map; added a `reduce-transparency:` custom variant in `index.css` (solid pastel, no blur; `contrast-more:` does the same plus a `frame` edge). Docs: `design-system/README.md` Glass section, `components/StatCard/README.md`, CLAUDE.md Rule 4. Verified: lint clean, build passes, both fallbacks compiled; worst-case contrast for ink on each glass card (pastel 65% over its deep shape / over canvas): yellow 12.15 / 14.22, pink 10.25 / 13.01, olive 6.97 / 10.73, blue 9.73 / 12.87. Playwright screenshots at 1280 and 375px, no horizontal overflow; with `prefers-contrast: more` emulated the card is solid pastel with no blur and a `frame` border.
