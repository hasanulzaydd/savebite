# SaveBite — Implementation Plan

Source: *Assignment 01 Functional Requirements, Group 05* (CSE471, Fall 2026).
Stack: see `techstack.md` (MERN, JWT + bcrypt, Tailwind, Vercel + Railway).

Status of each item is tracked in `progress.md`; rules for working here are in `CLAUDE.md`.
Keep this file up to date when a decision or design changes.

---

## 1. Scope overview

| Part | Member | Feature | Depends on |
|------|--------|---------|------------|
| **Common 1** | all | Registration & Login (Customer, Food Partner multi-step) | — |
| **Common 2** | all | Admin Role & Access Management (approve/reject partners) | Common 1 |
| M1.1 | 1 | Partner Dashboard & Analytics | Common 2, Listings |
| M1.2 | 2 | Search & Filter | Listings |
| M1.3 | 3 | Order Management & Pickup Verification | Orders |
| M1.4 | 4 | Admin Dashboard & Platform Settings | Common 2 |
| M2.1 | 1 | Auto-Expiry & Pickup Slot Control | Listings |
| M2.2 | 2 | Subscription & Payment (bKash) | Common 1 |
| M2.3 | 3 | Order History & Cancellation | Orders |
| M2.4 | 4 | Customer Profile & Dietary Preferences | Common 1 |
| M3.1 | 1 | Nearby Partner Map (Google Maps JavaScript API) | Partner profile with location |
| M3.2 | 1 | Review & Rating | Orders |
| M3.3 | 2 | Reward Points | Orders, Subscription |
| M3.4 | 2 | Fraud Detection & Account Blocking | `status` field on User |
| M3.5 | 3 | Notifications & Email (Gmail API, bell) | most modules |
| M3.6 | 3 | Food Quality Report & Disputes | Orders |
| M3.7 | 4 | FoodBot (OpenAI) | Subscription |
| M3.8 | 4 | Business Value Tracker | Orders |
| M3.9 | 4 | Role-based Chat | Customer, partner, admin accounts |

Members (Group 05, lab section 11): 1 Rifat Tasnim Momo (23301125), 2 Shohom Karmaker
(23101514), 3 Labiba Tashfia (23301228), 4 Sayed Hasanul Zayed (22101476).
In Module 3 each member owns two features.

**Current focus: Common 1 + Common 2.** Everything else builds on them, so the
data model below already leaves room for blocking (M3.4), plans (M2.2) and
partner location (M3.1).

---

## 1a. Functional requirements (from the assignment document)

Copied from *Assignment 01 Functional Requirements GRP 05* (submitted 24 Oct 2026) so it
doesn't have to be pasted in again. The **Requirement** quote is the document's wording (two
typos fixed); the **Rules** list breaks it into checkable points. Where a rule is unclear
it is listed under **Open questions**: ask before building (CLAUDE.md, "Think before coding").

### Overview

SaveBite lets restaurants, bakeries and cafes sell excess food at a discount instead of
wasting it. Food Partners list surplus food; Customers reserve a "surprise bag" and collect it
with a unique code, and see the impact of the meals they rescued. Advanced features: a
food-safety AI assistant, a reward scheme, secure payment and email notifications.

External APIs: OpenAI (FoodBot), Gmail API (notifications and reminders), bKash
(subscription payments), Google Maps JavaScript API (nearby locations).

### Roles

- **Customer**: registers, sets dietary preferences, searches for surplus food, reserves and
  collects orders, writes reviews, tracks impact, uses the AI assistant.
- **Food Partner**: a verified restaurant, bakery or cafe. Manages its business profile,
  posts and manages surplus listings, controls pickup slots, verifies orders at handover.
- **Admin**: system super-user. Verifies partner registrations, resolves quality reports,
  monitors system activity, manages fee, discount, reward and impact parameters.

### Common 1 — Registration and Login

> Customers create an account by providing their name, email, phone number and password. Food
> partners complete a short multi-step form with their business name, address and trade license
> number for verification. Once registered, both customers and partners can log in securely to
> reach their own dashboards.

Rules: customer sign-up = name, email, phone, password · partner sign-up = multi-step form with
business name, required written address, manually selected map point, and trade licence number ·
both roles log in to their own dashboard. The partner address and saved map point appear in the
partner profile. Existing approved partners missing either must complete their profile before
partner tools are available. (🔄 browser selection verified; server registration submission remains
unverified)

### Common 2 — Admin Role and Access Management

> An authorized administrator signs in to a dedicated panel to review pending partner
> applications, check the submitted details (business name, address, trade license) and approve
> or reject them. Only approved partners can post listings, and only their listings appear in
> customer search.

Rules: dedicated admin panel · review pending applications and their details · approve or
reject · only approved partners can post listings · only approved partners' listings appear in
search (enforce in M1.2). (✅ built)

### M1.1 — Partner Dashboard & Analytics Reports (Member 1)

> Approved partners get one private dashboard to manage their business and track performance.
> They can update their profile (name, address, opening hours, pickup instructions) and post
> surplus food with the item name, photo, quantity, original price, discount and pickup window.
> The system calculates the sale price and rejects any discount below the admin's minimum, and a
> listing can be edited or paused until its first reservation. The dashboard also shows meals
> sold, revenue, peak pickup hours and average rating by month or year, with a date filter,
> counting only Completed orders.

Rules:
- Approved partners only; one private dashboard.
- Profile: name, shop photo URL, address, daily opening and closing times, closed weekdays, pickup
  instructions.
- Listing fields: item name, photo, quantity, original price, discount, pickup window, and food
  expiration date. The pickup window starts when posted and offers 30-minute slots during each
  open day through closing on the selected expiration date, in Dhaka time.
- A partner may have multiple food-item listings.
- Sale price = original price − discount (calculated by the server, not entered).
- Discount below the admin's minimum discount % (M1.4) is rejected.
- A listing can be edited or paused only until its first reservation.
- Customers may select several items and quantities in one cart. The per-item quantity limit
  applies separately to each item. Cart lines are grouped into separate orders per shop and
  pickup time; one customer uses one shared shop-slot place even when buying multiple items there.
- Each partner sets separate optional carry-bag and food-box fees. Customers select packaging per
  cart line; the server snapshots and charges the selected fee once per line, not per unit.
- The Shops directory links to a shop-specific page that shows only that approved partner's active
  listings.
- Analytics: meals sold, revenue, peak pickup hours, average rating; by month or year; date
  filter; **only Completed orders count**.

Decisions confirmed 2026-12-07: listing and shop photos use HTTP/HTTPS URLs; editing and pausing or
resuming a listing are locked after its first reservation. A basic customer listing and
reservation flow is included to exercise pickup-slot capacity. The multi-shop cart creates a
separate order per shop and pickup time, with quantity limits applied per item. Completed-order
analytics still depend on M1.3, and average ratings depend on M3.2.

Decision confirmed 2026-12-08: partners set one daily opening/closing range and can mark weekdays
closed. Listings start at posting and offer full 30-minute slots during open hours through the
expiration date's closing time. Saving a schedule regenerates active unreserved listings;
reserved listings keep their stored slots so existing pickup bookings are not moved. Partners
without configured hours must set them before listings become available.

Decision confirmed 2026-12-15: partners set separate carry-bag and food-box fees; customers choose
one optional package per cart line and pay that fee once regardless of line quantity. The server
calculates the fee from the partner profile and stores the package choice and price on the order.
Selecting a shop opens its own page with only that shop's active listings.

### M1.2 — Search and Filter (Member 2)

> Customers find food through a search page with filters for area, price range, food category,
> veg/non-veg and pickup time. Filters can be combined, and results update as each one is
> applied. Results are sorted by the nearest pickup deadline, so the listings that expire
> soonest appear first. Each result shows the item name, price, category, veg/non-veg
> indicator, area and pickup deadline, and if nothing matches the selected filters, the page
> shows a "No results found" message with an option to clear the filters.

Rules:
- Filters: area, price range, food category, veg/non-veg, pickup time; combinable.
- Optional nearby filter: radius presets of 1, 5, 10, or 20 km, centered on the customer's current
  location or a point they choose on the map. Only partners with saved map points can match.
- Nearby search combines with the other filters and returns only listings whose partner is inside
  the exact radius; no location is sent until the customer enables Nearby and chooses a point.
- Results update as each filter is applied (no separate "Search" button needed).
- Sort: nearest pickup deadline first.
- Each result: item name, price, category, veg/non-veg, area, pickup deadline.
- Empty state: "No results found" + clear-filters action.
- Only approved partners' active listings (Common 2, M2.1).
- If browser location is unavailable, explain the issue and keep map-point selection available.

Decision confirmed 2026-12-16: Nearby uses 1, 5, 10, and 20 km radius choices. Customers can use
their browser location or pick any starting point on the map; the filter stays inactive until a
location has been chosen.

Open question: listings need `category` and `veg/non-veg` fields that M1.1's field list does
not name, so add them to the listing form.

### M1.3 — Order Management and Pickup Verification (Member 3)

> Partners see a date-sorted list of upcoming reservations. They confirm an order or reject it
> before pickup; rejection returns its reserved stock and shared pickup capacity. After the pickup
> time, the partner marks a confirmed order picked up. The customer sees the updated order state
> and the savings recorded when the reservation was made.

Rules:
- Partner sees reservations sorted by pickup date.
- Each order has a 6-digit pickup code; the partner confirms the reservation before handover.
- A confirmed order can be marked **Picked up** only after its pickup time. The stored order status
  remains `completed`.
- An unconfirmed order can be rejected only before pickup; rejection restores each reserved
 listing quantity and releases the shared pickup-slot capacity exactly once in a transaction.
- Orders store original and sale prices at reservation time so listing edits cannot change
 historical savings. Legacy orders without snapshots use the listing's original price, which
 remains locked after the first reservation.
- After the pickup window ends without pickup, the partner marks **No-Show**; stock is **not**
  returned.

Order statuses used across modules: Active (awaiting partner confirmation), Confirmed,
Completed (shown to customers as "picked up"), Rejected, No-Show (shown to customers as
"missed"), and Cancelled. Status badges use the olive status token and retain text labels.

### M1.4 — Admin Dashboard and Platform Settings (Member 4)

> The admin has a control panel showing total users, partners, active listings and orders. From
> the same panel the admin manages system parameters: minimum discount percentage, per-order
> quantity limit, service fee for Free users, Plus subscription price, CO₂ emission factor and
> reward point rate. A change applies only to new transactions, so existing orders are never
> altered.

Rules:
- Totals: users, partners, active listings, orders.
- Six settings: minimum discount %, per-order quantity limit, Free-user service fee, Plus
  subscription price, CO₂ emission factor, reward point rate.
- **Changes apply only to new transactions.** Each order (and each subscription payment) must
  store the values it used (service fee, CO₂ factor, reward rate, price) at creation time and
  never re-read the current settings.

Open questions: does "partners" count all partner accounts or approved ones only? Does
"active listings" mean open (not expired, sold out or paused)? Plus has two prices in M2.2
(monthly and yearly), so is the setting one price or two?

### M2.1 — Auto-Expiry and Pickup Slot Control (Member 1)

> A listing closes automatically when its pickup window ends or its quantity reaches zero, so
> customers never reserve food that is no longer available, and expired listings move to the
> partner's history. Partners can also set the maximum number of customers per 30-minute pickup
> slot. Full slots appear as "Slot Full" to customers, which prevents queues at the counter.

Rules:
- A listing closes when its pickup window ends **or** its quantity reaches 0.
- Closed listings cannot be reserved and move to the partner's history.
- New and edited listings begin pickup at publication and offer full slots during configured
  opening hours on open weekdays, ending at closing time on the selected expiration date. All
  times use Dhaka time.
- New and edited listings use 30-minute slots; the partner sets max customers per slot. Saving
  partner hours regenerates active listings with no reservations. Listings with reservations
  retain their stored slots so bookings are not moved.
- A full slot shows "Slot Full" and can't be chosen.

Implementation note: the basic reservation flow is shared with M1.1; order completion and
history remain in M1.3 and M2.3.

### M2.2 — Subscription and Payment System (Member 2)

> Users choose between Free and Plus plans. Free users can search, reserve and pay the partner
> at pickup, plus a small per-order service fee set by the admin. Plus removes the service fee
> and adds 15-minute early access to new listings, FoodBot and reward points. Plus costs 100
> Taka per month or 1,080 Taka per year, paid securely through bKash, with instant confirmation
> and an email receipt after payment.

Rules:
- **Free**: search, reserve, pay the partner at pickup + per-order service fee (M1.4 setting).
- **Plus**: no service fee, 15-minute early access to new listings, FoodBot (M3.7), reward
  points (M3.3).
- Price: 100 ৳ / month or 1,080 ৳ / year, paid through bKash.
- Instant confirmation and an email receipt (M3.5).

Open question: bKash needs merchant credentials, so use the bKash sandbox for the course.

### M2.3 — Order History and Cancellation (Member 3)

> Customers view active, completed, missed and cancelled orders in one place. An active
> reservation can be cancelled up to one hour before the pickup window starts, and the quantity
> returns to the listing. Past orders can be reordered from the same partner in a few clicks.

Rules:
- One page with active, completed, missed (No-Show) and cancelled orders.
- Cancel allowed only for active orders, up to 1 hour before the pickup window starts.
- Cancelling returns the quantity to the listing.
- Reorder from the same partner in a few clicks.
- The customer-facing **Your orders** route lists reservations by active, completed, missed
  (No-Show), and cancelled status, with pickup details and savings. Customers can cancel an
  awaiting reservation at least one hour before its selected pickup slot; cancellation restores
  stock and releases the shared pickup place transactionally. Reorder from the same partner
  remains unimplemented.

Open question: "reorder" when the original listing has closed probably means opening that
partner's current listings.

### M2.4 — Customer Profile and Dietary Preferences (Member 4)

> Customers get a personal dashboard to update their name, phone number, area and password. They
> can also save dietary needs such as vegetarian, halal or allergies (for example, nuts or
> dairy). Matching listings are highlighted, and a listing that contains a saved allergen shows
> a clear warning before the customer can reserve it.

Rules:
- Customer can update name, phone, area, password.
- Save dietary needs: vegetarian, halal, allergies (e.g. nuts, dairy).
- Listings matching the preferences are highlighted.
- A listing containing a saved allergen shows a clear warning before reserving.

Decisions confirmed 2026-12-09:
- Listings gain `allergens` and `halal`; the partner listing form has allergen chips and a
  "This food is halal" checkbox. Older listings without them count as no allergens, not halal.
- Allergens to choose from (customers and partners): nuts, dairy, gluten, eggs, seafood.
- "Good match" (olive tag) only when the customer saved at least one need and the
  listing meets all of them: veg if vegetarian, halal if halal, none of their allergens.
- A listing with a saved allergen shows a yellow warning naming it, and Add to cart stays
  disabled until the customer ticks "I understand this contains …" (client-side check).
- Profile page at `/customer/profile`; email is not editable; changing the password needs the
  current one. API: `PUT /api/customer/profile`, `PUT /api/customer/password`.

### M3.1 — Nearby Partner Map (Member 1)

> The customer home map shows every approved partner with a saved map point, including partners
> without currently reservable listings, using the Google Maps JavaScript API. Each compact map
> pin shows a small business-type icon and partner name only. Tapping a pin opens that partner's shop
> preview. A "Search food" link opens the existing filtered search page.

Rules:
- Show every approved partner regardless of listing availability or distance; only the listing count
  and nearest deadline depend on listings the customer can currently reserve.
- Pin: small business-type icon and partner name only. Do not show listing counts or pickup deadlines.
- Tap a pin → that partner's shop preview, which shows only its currently available listings.
- "Search food" links to `/customer/search`; do not open a second set of map search controls.
- The shop preview offers Google Maps directions when the customer's location is known, or opens
  the partner's map point when it is not.
- Fit all saved partner map points and the customer's location when available.
- Load Google Maps in English.
- Warn about approved partners with no saved map point.
- Use the same Google basemap on customer, partner, and admin maps.

Partners store a manually selected latitude/longitude point in `Partner.location`; no external
geocoder receives partner addresses. New and existing partners set their map point from their own
profile. Partner registration requires a map point; changing a partner's written address clears
the old map point until it is selected again. Existing approved partners without an address or map
point are directed to complete their profile before using partner tools. Demo seed locations are
illustrative points for generated demo addresses and preserve any point already selected by a
partner; real partners must choose their exact location themselves.
The map uses `GET /api/listings/nearby` to return all approved partners and summarize listings.
Nearby search uses `GET /api/listings` with validated coordinates and a radius, filtering partners
before the standard 100-listing cap is applied.

The 2026-12-15 OpenFreeMap decision was superseded on 2026-12-20 at the user's request. Use Google
Maps JavaScript API with a browser key from `VITE_GOOGLE_MAPS_API_KEY`, restricted to approved HTTP
referrers. Partner points are selected manually, so Places and Geocoding APIs are not required.
Customers can use browser GPS; show every approved partner regardless of distance, including
partners with no currently reservable food, and fit the map to all saved partner locations. The
location is used for directions and stays in client navigation state. Search filters remain on the
existing Search Food page. Load Maps in English.

Decision confirmed 2026-12-15: show named map markers with a utensils icon for restaurants, a bag
icon for supershops, and the store icon for other partner types. Use only Pastel Clinic tokens for
marker surfaces, text, and controls.

Decision confirmed 2026-12-16: show the customer's own location with a red map pin and adjacent
"You" label when browser location is available. The `location-red` token is reserved for the
customer pin and does not change error/status colours.

Decision confirmed 2026-12-15: show the map on customer home with search details hidden until
customers open Search food. Partners can view and choose only their own map point from their
dashboard or Business profile; saving it changes the map pin, not the written address or approval
status. `PUT /api/partner/location` is restricted to the authenticated partner's own application.
Admins can view every partner application and saved map point across approved, pending, and
rejected statuses. The admin map API is admin-protected. No address backfill is performed; partners
without a point choose it from their profile. All customer, partner, and admin maps use Google Maps.

### M3.2 — Review and Rating System (Member 1)

> After an order is marked Completed, the customer can rate the partner from 1 to 5 stars and
> write a short review, once per order and within 7 days of pickup. Each partner's profile shows
> an average rating (total stars ÷ number of reviews) and recent reviews, which helps other
> customers choose with confidence.

Rules:
- Only for Completed orders; 1–5 stars + short review.
- Once per order; within 7 days of pickup.
- Customer **Reviews** lists submitted reviews and completed orders eligible for review; this is
  the only page where customers can submit a rating and review. **Your orders** shows reservations
  and order updates only.
- Marketplace partner previews show the average rating and recent reviews on Home and Shops &
  Restaurants.
- Partners have a **Reviews** panel with their all-time average, review count, and recent reviews.
  The panel refreshes while open and when the partner returns to the tab, so newly submitted
  reviews appear without a manual reload. Analytics continues to show the average for the
  selected completed-order period.

### M3.3 — Reward Points System (Member 2)

> Plus users earn 10 points for every Completed pickup and a 20-point bonus when they complete
> three pickups within 7 days. Points convert into discount vouchers for future orders at a rate
> set by the admin (for example, 100 points = 10 ৳). This rewards regular users and encourages
> them to keep rescuing food.

Rules:
- Plus users only.
- +10 points per Completed pickup.
- +20 bonus for 3 Completed pickups within 7 days.
- Points convert to discount vouchers at the admin's reward point rate (M1.4), e.g. 100 pts = 10 ৳.
- The 20-point bonus is awarded at most once in any rolling 7-day period, provided the customer
  has at least three Completed pickups in that period.

Voucher values snapshot the current admin rate when points are converted. Vouchers apply to one
shop-and-pickup-time order; cancelling that reservation returns the voucher to the customer.

### M3.4 — Fraud Detection and Account Blocking (Member 2)

> The system flags suspicious activity, such as repeated no-shows or frequent cancellations, and
> notifies the admin. The admin reviews the account and can block it if fraud is confirmed,
> which stops it from logging in, reserving or posting listings.

Rules:
- Automatic flags for repeated no-shows or frequent cancellations; admin is notified.
- Admin reviews and can block the account.
- Blocked: cannot log in, reserve or post listings (`User.status = 'blocked'`, already enforced
  at login).

Decided (2026-12-16, progress.md decision AE): a customer is flagged at **3 no-shows or 5 cancellations in
30 days**; both limits are admin settings. The check runs after each No-show and cancellation; events before
the last admin review don't count again. The admin is notified in the bell, reviews the flag at `/admin/fraud`
and blocks (reason required) or dismisses it; blocked accounts can be unblocked. Admins can also block a
partner from its application page.

### M3.5 — Notifications and Email Reminders (Member 3)

> Automatic emails sent through the Gmail API keep everyone updated: a reservation confirmation
> with the pickup code to the customer, a new-reservation alert to the partner, a reminder 30
> minutes before the pickup window closes, cancellation notices, subscription receipts and
> partner application results. (Bell button mandatory)

Rules — emails via the Gmail API for:
- reservation confirmation with pickup code (customer)
- new-reservation alert (partner)
- reminder 30 minutes before the pickup window closes
- cancellation notices
- subscription receipts
- partner application results (hook left in Common 2)

Plus a **mandatory in-app bell** showing notifications.

### M3.6 — Food Quality Report and Dispute Handling (Member 3)

> Within 24 hours of pickup, a customer can report a problem such as spoiled food or a wrong item
> by adding a photo and a short description. The admin reviews the report together with the
> partner's reply and can refund the order, warn the partner or reject the report. A partner
> with three upheld reports in 30 days has new listings suspended until the admin reviews the
> account.

Rules:
- Customer reports within 24 hours of pickup: problem type, photo, short description.
- Partner can reply; admin sees report + reply.
- Admin decision: refund, warn partner, or reject the report.
- 3 upheld reports in 30 days → partner's new listings suspended until admin review.

Open question: "refund" when Free users pay at pickup, so is it the service fee only, or a
voucher?

### M3.7 — AI Assistant (FoodBot) (Member 4)

> Plus subscribers get 24/7 access to a smart assistant for food-safety and leftover questions.
> They can ask how long food can be stored, how to reheat it safely or what to cook with the
> items in their bag, and receive clear step-by-step answers. When the question involves
> perishable food such as cooked rice, dairy or meat, FoodBot adds a safety reminder to eat it
> the same day or discard it if unsure. Free users see an upgrade prompt instead.

Rules:
- Plus only; Free users see an upgrade prompt.
- Food-safety and leftover questions (storage time, safe reheating, recipes from the bag).
- Clear step-by-step answers.
- Perishables (cooked rice, dairy, meat) → add a reminder: eat the same day or discard if unsure.
- OpenAI API key stays on the server.

Built (2026-12-16, decision AF): `POST /api/customer/foodbot` with the OpenAI Chat Completions API
(`OPENAI_API_KEY`, optional `OPENAI_MODEL`, default `gpt-5.4` with low reasoning effort), conversation kept in the page and sent with each question
(max 20 messages), 20 questions per 10 minutes per customer. The server adds the perishable reminder itself.

Changed 2026-12-17 (decision AG, at the user's request): FoodBot is the customer's support desk. Besides food safety it
answers about the asking customer's own orders, pickups and account and about how SaveBite works. On each question the
server builds a live summary of that customer (`services/foodbotContext.js`: plan, reward points, vouchers,
email-reminder setting, upcoming orders and orders from the last 30 days with shop, items, pickup time, status, total,
savings and the pickup code while still to collect) and adds it, with a SaveBite help sheet, to the instructions. It is
read-only (for changes it names the page), says SaveBite does not deliver, and declines unrelated topics. One OpenAI
call per question; tool calling was considered and not needed.

### M3.8 — Business Value Tracker (Member 4)

> The system will provide Customers with an analysis of their total orders, spending, money
> saved, meals rescued and reward points earned. Food Partners can view their total orders,
> completed and cancelled orders, sales revenue, expenses, net profit and monthly or yearly
> business performance. The Admin will have access to all customer and business analytics,
> including individual business performance, total website orders and sales, platform revenue
> from service fees and subscriptions, operating expenses, and overall website profit, with
> monthly and yearly reports to monitor the financial growth of SaveBite.

Rules:
- **Customer**: total orders, spending, money saved, meals rescued, reward points earned.
- **Partner**: total, completed and cancelled orders, sales revenue, expenses, net profit;
  monthly or yearly.
- **Admin**: all customer and business analytics, per-business performance, total orders and
  sales, platform revenue (service fees + subscriptions), operating expenses, overall profit;
  monthly and yearly reports.

Open questions: where partner "expenses" and platform "operating expenses" come from (entered
by hand?).

Decided 2026-12-24: the CO₂ emission factor (M1.4) is shown to the customer as "CO₂ saved" on
My Impact (meals rescued × the factor saved on each order).

### M3.9 — Role-based Chat (Member 4)

Customers and approved food partners can search for the opposite role and exchange text messages.
Admins can contact customers and partners; recipients see the sender as **SaveBite**.

Rules:
- Persist messages in MongoDB and refresh the open conversation every 4 seconds.
- Customers can start conversations with approved partners; approved partners can start them with
  customers. Admins can contact active customers and partners across application statuses.
- Limit message bodies to 2,000 characters; reject self-messaging and messages to blocked accounts.
- Show contact search, recent conversations, sender name, and sent time. No attachments or media.
- Display admin authors as "SaveBite", never "Admin".

Decision confirmed 2026-12-20: use periodic polling rather than WebSockets. Customers and partners
can each initiate conversations with the other role; admins may message either role as SaveBite.

---

## 2. Implementation options (decide before coding)

Decided on 2026-12-02: the recommended option for every decision below (A1, B2, C1, D1, E1, F2).

### Decision A — Where the JWT lives

| Option | How | Pros | Cons |
|--------|-----|------|------|
| **A1. Bearer token in `localStorage`** | Login returns `{ token, user }`; client sends `Authorization: Bearer …` | Simplest; works across Vercel ↔ Railway domains with no cookie config | Readable by JS, so an XSS bug could steal it |
| A2. httpOnly cookie, cross-site | Server sets `Set-Cookie` with `SameSite=None; Secure` | JS can't read the token | Vercel and Railway are different sites → Safari/Firefox third-party-cookie blocking can break login; needs CSRF thought |
| A3. httpOnly cookie via Vercel proxy | `vercel.json` rewrites `/api/*` → Railway, so the API looks same-origin | Secure *and* reliable | Extra deploy config; local dev needs a Vite proxy too |
| A4. Short access token + refresh token | Access in memory, refresh in httpOnly cookie | Production-grade | Most code; overkill for the course scope |

**Recommendation: A1** for now (token expiry 7 days, React escapes output by
default so XSS risk is low). Can upgrade to A3 later without changing the API
shape much.

### Decision B — How users and partners are stored

| Option | How | Pros | Cons |
|--------|-----|------|------|
| B1. One `User` collection, partner fields embedded | `user.partner = { businessName, … }` | One query for everything | User doc grows with every partner feature (hours, location, ratings…) |
| **B2. `User` + separate `Partner` collection** | `Partner.user → User._id` (1:1) | Clean: auth stays in `User`, business data in `Partner`; listings reference `Partner` | One extra lookup for partner pages |
| B3. Mongoose discriminators | `Customer`, `Partner`, `Admin` extend a base `User` | Type-specific schemas, one collection | More Mongoose magic; awkward when roles change |

**Recommendation: B2.**

### Decision C — Access control style

| Option | How | Notes |
|--------|-----|-------|
| **C1. Role-based middleware** | `requireAuth`, `requireRole('admin')`, `requireApprovedPartner` | Three fixed roles → simple and readable |
| C2. Permission table (RBAC) | roles map to permissions like `listing:create` | Flexible but unnecessary for 3 fixed roles |

**Recommendation: C1.**

### Decision D — How the admin account is created

| Option | Notes |
|--------|-------|
| **D1. Seed script** (`npm run seed:admin`) reading `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` | No public admin sign-up; repeatable on Atlas |
| D2. First registered user becomes admin | Risky if someone else registers first on the deployed site |
| D3. Existing admin promotes users | Still needs D1 to create the first admin |

**Recommendation: D1** (optionally add D3 later).

### Decision E — What a pending / rejected partner can do

| Option | Behaviour |
|--------|-----------|
| **E1. Can log in, limited dashboard** | Sees "Application pending" or "Rejected: <reason>" banner; every partner-only API returns 403 until approved | Matches the doc: "both customers and partners can log in to reach their own dashboards" + "only approved partners can post listings" |
| E2. Login blocked until approved | Simpler, but contradicts the doc wording |

**Recommendation: E1**, and let a rejected partner edit and resubmit.

### Decision F — Request validation

| Option | Notes |
|--------|-------|
| F1. Hand-written checks | No dependency, gets repetitive |
| **F2. `zod` schemas** | Small, readable, one schema per endpoint |
| F3. `express-validator` | Fine, more verbose chain syntax |

**Recommendation: F2.**

---

## 3. Data model (with recommended options)

```js
// User
{
  name: String,            // required
  email: String,           // required, unique, lowercase
  phone: String,           // required
  passwordHash: String,    // bcrypt, never returned by the API
  role: 'customer' | 'partner' | 'admin',
  status: 'active' | 'blocked',   // for M3.4 fraud blocking
  plan: 'free' | 'plus',          // for M2.2, default 'free'
  createdAt, updatedAt
}

// Partner (one per partner user)
{
  user: ObjectId → User,   // unique
  businessName: String,
  businessType: 'restaurant' | 'bakery' | 'cafe' | 'supershop' | 'catering' | 'other',
  photoUrl: String,
  address: String,
  area: String,            // used by search filter (M1.2)
  tradeLicenseNumber: String,  // unique
  approvalStatus: 'pending' | 'approved' | 'rejected',
  bagFee: Number,             // optional packaging fee charged once per cart line
  foodBoxFee: Number,
  rejectionReason: String,
  reviewedBy: ObjectId → User,
  reviewedAt: Date,
  // later: openingHours, pickupInstructions, location {lat,lng}, ratingAvg …
  createdAt, updatedAt
}
```

---

## 4. Backend (server/)

### Files
```
server/src/
├── models/User.js
├── models/Partner.js
├── middleware/auth.js          requireAuth, requireRole, requireApprovedPartner
├── middleware/validate.js      zod → 400 with field errors
├── middleware/error.js         central error handler
├── routes/auth.routes.js
├── routes/admin.routes.js
├── routes/partner.routes.js    (application status / resubmit for now)
├── controllers/…               one per routes file
├── utils/token.js              sign / verify JWT
└── scripts/seedAdmin.js
```

### Endpoints

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| POST | `/api/auth/register` | public | Customer sign-up (name, email, phone, password) |
| POST | `/api/auth/register/partner` | public | Partner sign-up: account + business name, type, address, area, trade licence no. |
| POST | `/api/auth/login` | public | Returns `{ token, user }` (+ partner approval status); blocked users get 403 |
| GET | `/api/auth/me` | logged in | Current user (+ partner record if partner) |
| GET | `/api/partner/application` | partner | View own application status |
| PUT | `/api/partner/application` | partner (rejected) | Edit and resubmit → back to `pending` |
| GET | `/api/admin/partners?status=pending` | admin | List applications by status |
| GET | `/api/admin/partners/:id` | admin | Application detail |
| PATCH | `/api/admin/partners/:id/approve` | admin | Approve |
| PATCH | `/api/admin/partners/:id/reject` | admin | Reject with a reason (required) |

### Rules
- Passwords: min 8 chars, bcrypt cost 10. Email unique, case-insensitive.
- Phone: Bangladeshi format check (`01XXXXXXXXX`).
- Login error message is the same for "no such email" and "wrong password".
- `requireApprovedPartner` will guard listing creation later; customer search
  will only return listings whose partner is `approved` (enforced in M1.2).
- Basic rate limit on `/api/auth/*` (`express-rate-limit`) — optional.
- Partner application result email → hook left for M3.5 (Notifications).

---

## 5. Frontend (client/)

### Files
```
client/src/
├── lib/api.js                  fetch wrapper, adds Bearer token, handles 401
├── context/AuthContext.jsx     user, token, login(), logout(), loads /me on start
├── components/ProtectedRoute.jsx   checks login + allowed roles
├── components/Navbar.jsx
├── pages/Login.jsx
├── pages/RegisterCustomer.jsx
├── pages/RegisterPartner.jsx   3 steps: Account → Business → Licence & review
├── pages/customer/Dashboard.jsx        (placeholder)
├── pages/partner/Dashboard.jsx         status banner; placeholder for M1.1
├── pages/admin/Applications.jsx        tabs: Pending / Approved / Rejected
└── pages/admin/ApplicationDetail.jsx   details + Approve / Reject (reason)
```

### Routes
| Path | Who |
|------|-----|
| `/login`, `/register`, `/register/partner` | guests |
| `/dashboard` | redirects by role |
| `/customer/*` | customer |
| `/partner/*` | partner (pending/rejected see status only) |
| `/admin/*` | admin |

---

## 6. Milestones (Common workflows)

1. **Backend auth core** — models, token util, register/login/me, error + validation middleware.
2. **Partner registration + access middleware** — partner register, `requireRole`, `requireApprovedPartner`, admin seed script.
3. **Admin approval API** — list / detail / approve / reject, partner resubmit.
4. **Frontend auth** — api wrapper, AuthContext, Login, customer Register, ProtectedRoute, role redirect.
5. **Frontend partner multi-step form + partner status dashboard.**
6. **Frontend admin panel** — applications list + detail + approve/reject.
7. **End-to-end check** — run both apps against Atlas and walk every flow (customer, pending partner, approved partner, rejected → resubmit, admin, blocked user).

After that: continue with Module 1 → 2 → 3 in the order of the table in §1.

---

## 7. M1.4 — Admin Dashboard & Platform Settings

Requirement and rules: §1a M1.4. Decided on 2026-12-02 with the user (G–J) and recommended
defaults (K–N).

### Decisions

| # | Question | Chosen |
|---|----------|--------|
| G | What "partners" counts | All partner records, with approved / pending / rejected underneath |
| H | What "active listings" counts | Open listings only: not paused, pickup window not ended, quantity > 0, partner approved (what a customer could reserve now) |
| I | Plus price setting | Two settings: monthly (default 100 ৳) and yearly (default 1,080 ৳) |
| J | What "orders" counts | All orders, with active / confirmed / completed / rejected / no-show / cancelled underneath |
| K | Where settings live | One `Settings` document in MongoDB (a singleton), created with defaults on first read |
| L | Listing and order totals before those models exist | Show 0 for now. M1.1 (Listing) and M1.3 (Order) each add their count to `GET /api/admin/stats` as part of their own milestone |
| M | Settings change record | `updatedBy` + `updatedAt` on the document only; no history collection |
| N | "Users" total | All accounts (customers, partners, admins), with the per-role split and a blocked count underneath |

### "Applies only to new transactions": what each setting means for later modules

| Setting | Checked or used when | So existing records are safe because |
|---------|---------------------|--------------------------------------|
| Minimum discount % | A listing is created or edited (M1.1) | Existing listings are not re-checked |
| Per-order quantity limit | A reservation is placed (M1.3 / M2.1) | Existing orders keep their quantity |
| Free-user service fee (৳) | An order is created (M2.2) | The order stores `serviceFee` |
| Plus price monthly / yearly (৳) | A payment is started (M2.2) | The payment stores the `amount` paid |
| CO₂ emission factor (kg CO₂ per meal) | An order is created; shown as CO₂ saved on My Impact once Completed (M3.8) | The order stores `co2FactorKg`; older orders without it use the fixed 2.5 kg default |
| Reward point rate (৳ per 100 points) | Points are converted to a voucher (M3.3) | The voucher stores its ৳ value |

Rule for every later module: copy the setting into the order, payment or voucher when it's
created, and never read `Settings` again for that record.

### Data model

```js
// Settings (exactly one document)
{
  minDiscountPercent: Number,     // integer 0–90, default 20
  maxQuantityPerOrder: Number,    // integer 1–20, default 3
  serviceFeeFree: Number,         // ৳, 0–500, default 10
  plusPriceMonthly: Number,       // ৳, 1–10000, default 100
  plusPriceYearly: Number,        // ৳, 1–100000, default 1080
  co2PerMealKg: Number,           // kg CO₂ per rescued meal, 0–100, default 2.5
  rewardTakaPer100Points: Number, // ৳ value of 100 points, 0–1000, default 10
  updatedBy: ObjectId → User,
  updatedAt: Date
}
```

The defaults other than the Plus prices are placeholders (the requirement gives no numbers);
the admin changes them in the UI.

### Backend

```
server/src/models/Settings.js          schema + getSettings() (find, or create with defaults)
server/src/validation/admin.schemas.js settingsSchema (zod, all seven fields required)
server/src/controllers/admin.controller.js  + getStats, getSettingsHandler, updateSettings
server/src/routes/admin.routes.js      + the three routes below
```

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| GET | `/api/admin/stats` | admin | `{ users: { total, byRole, blocked }, partners: { total, byStatus }, activeListings, orders: { total, byStatus } }` |
| GET | `/api/admin/settings` | admin | Current settings (+ who changed them and when) |
| PUT | `/api/admin/settings` | admin | Replace all seven values; 400 with field errors if any is out of range |

Stats are counted live on each request (`countDocuments` / `aggregate`), no caching.
A public read of selected settings (service fee, Plus prices) is left to M2.2, which needs it.

### Frontend

```
client/src/pages/admin/Dashboard.jsx   control panel: four stat cards + settings form
```

- `/admin` becomes the control panel ("from the same panel"): four totals with their
  breakdowns, then the settings form with units (%, ৳, kg), a Save button, field errors from
  the API, "Last changed by … on …", and a note: "Changes apply to new orders, listings and
  payments only."
- Partner applications move from `/admin` to `/admin/applications`; update the route in
  `App.jsx`, the back link in `ApplicationDetail.jsx`, and add a link to them from the panel
  (the pending count links straight to the Pending tab).

### Milestones and checks

1. **Settings model + API.** Check with scripted calls: GET returns the defaults on an empty
   database; PUT with valid values → 200 and GET returns them with `updatedBy`; out-of-range or
   missing values → 400 with field errors; customer or partner token → 403; no token → 401.
2. **Stats API.** Check: with seeded customers, partners in each approval status and a blocked
   user, every count and breakdown matches; listings and orders are 0.
3. **Admin control panel page.** Check in the browser: totals match the API; editing a value
   and saving shows it after reload; an invalid value shows its error; applications still open
   from the new route and the back link works; phone-width layout.
4. **progress.md**: M1.4 ✅ only after all three checks pass, with the listing and order counts
   noted as pending M1.1 / M1.3.

---

## 8. Restyle to the Pastel Clinic design system

Why: CLAUDE.md Rule 4. Every page built so far uses the old green / stone Tailwind look.
Planned 2026-12-02. O–R chosen by the user; S–V are recommended defaults.

### Inventory (what changes)

| Area | Files | Today |
|------|-------|-------|
| Shared UI | `components/ui.jsx` (`Field`, `Button`, `Alert`, `Card`, `StatusBadge`), `Spinner.jsx`, `Navbar.jsx`, `BusinessFields.jsx` | green `brand-*`, `stone-*`, `red/amber/sky-*` classes, shadows, Tailwind's default font |
| Guest pages | `Home`, `Login`, `RegisterCustomer`, `RegisterPartner` (3-step form) | top navbar, white cards |
| Customer / partner | `customer/Dashboard`, `partner/Dashboard` (pending / approved / rejected + resubmit) | alerts, white cards |
| Admin | `admin/Dashboard` (M1.4 panel), `admin/Applications` (status tabs), `admin/ApplicationDetail` (approve / reject) | white cards, green tabs, red reject box |
| Theme | `client/index.css` (`brand-*` greens), `client/index.html` | no web font |

### Decisions

| # | Question | Chosen |
|---|----------|--------|
| O | Page frame | Signed-in pages: the ink sidebar (`NavItem`s per role, log out at the bottom); on phones a top bar with a menu button that opens it. Guest pages (home, login, sign-up): a simple cream top bar. |
| P | Errors and destructive actions | **No new error colour.** An error is ink text with a warning icon; an error alert is a `pink` tint + warning icon; an invalid field gets a 2px `ink` border + icon + message, plus `aria-invalid`. Reject / destructive buttons are the secondary (outlined) button followed by a confirm step whose wording says what happens. The separate `location-red` token is reserved for the customer map pin. |
| Q | Status badges (pending / approved / rejected, later order statuses) | **Order states use olive**, the existing status token; labels remain visible so meaning never relies on colour alone. Other status badges remain neutral. |
| R | Rollout | Foundation first, then pages in groups, each checked in the browser (milestones below). |
| S | Wordmark | Plain type: "SaveBite" in `title` weight, no logo mark (the design system has none). The green "S" square goes. |
| T | Admin panel stat cards | Pastel `StatCard`s by meaning: Users `yellow` (count), Partners `olive` (approval status), Active listings `blue`, Orders `pink` (pickups). |
| U | Other alert tones | success = `olive` tint, info = `surface-sunken`, warning = `yellow` tint; each with its icon (check / info / warning). |
| V | Enforcing "only tokens" | The last milestone sets `--color-*: initial` in `@theme`, so Tailwind's default palette no longer exists and a non-token colour class can't be used by mistake. |

### Design system additions (added to `design-system/` before use)

Pastel Clinic doesn't cover these; each is built only from its tokens and rules, and documented
as `design-system/components/<Name>/README.md` (+ a note in `README.md`) in milestone 1:

- **Field**: label (`small`, ink), input / select / textarea on `surface` with a 1.5px `frame`
  border (not `line`: `line` is decorative and below 3:1) and `radius-md`, focus = 2px `ink`
  border; hint in `muted`; error per decision P.
- **Checkbox**: ink when checked.
- **Alert**: tones per P / U, `radius-md`, icon first, ink text.
- **Stepper**: numbered steps as `Chip`s (done / current = ink, upcoming = dashed), for the
  partner sign-up.
- **Spinner**: ink ring on `line`.
- **EmptyState**: `surface-sunken` panel, `muted` text, optional `Button`.
- **AppShell**: sidebar layout (decision O) and the guest top bar.
- **Icons**: add `alert`, `check`, `info`, `menu`, `close`, `store` (partner), `bag` (orders)
  to the `Icon` set in the same 24px / 1.6px line style.

### How it's wired

- `client/index.html`: Google Fonts `<link>` for Instrument Sans 400–700.
- `client/index.css` `@theme`: every colour token as `--color-<name>` (`bg-canvas`,
  `text-ink`, `bg-pink`, …), `--font-sans` = the design system stack, radii `--radius-sm|md|lg|xl`
  set to the design system's 8 / 14 / 20 / 28px, and the seven text styles as `--text-<name>`
  with their line height, weight and tracking. Spacing uses only Tailwind steps 1 / 2 / 3 / 4 /
  6 / 8 (= `space-1` … `space-6`: 4 / 8 / 12 / 16 / 24 / 32px). No `shadow-*`.
- `client/src/components/`: rebuild `ui.jsx` keeping the same export names and props
  (`Field`, `Button`, `Alert`, `Card`, `StatusBadge`) so pages change as little as possible;
  `Button` variants become `primary` (ink) / `secondary` (outlined) / `pink` / `ghost`, and
  `danger` maps to `secondary` per P. Each design system component is built in the milestone
  whose pages first use it: milestone 1 has `Icon` (only the icons in use), `IconButton`,
  `NavItem` (inside `AppShell`), `Spinner`, `Field`, `Alert`, `StatusBadge`; `Checkbox` and
  `Stepper` come in 2, `EmptyState` in 3, `Chip`, `StatCard`, `ListRow` in 4. `TimePill`,
  `Avatar`, `SearchField` come with the features that need them. `buttonClass()` in
  `components/buttonClass.js` styles links that look like buttons.

### Milestones and checks

1. **Foundation.** Design system additions documented; fonts + `@theme` tokens; shared
   components; `AppShell` with sidebar + guest top bar + phone menu. Check: lint and build
   pass; log in as each role and see the new frame; sidebar links work and the active one is
   pink-accent; the phone menu opens and closes; no horizontal scroll at 375px.
2. **Guest pages**: Home, Login, customer sign-up, partner 3-step sign-up (Stepper). Check in
   the browser: each form's errors (field + server, e.g. duplicate email) show with icon and
   wording; a customer and a partner can register and land on their dashboards.
3. **Customer and partner pages.** Check: partner pending → admin rejects → partner sees the
   reason, edits and resubmits → approved view; customer dashboard.
4. **Admin pages**: control panel with pastel `StatCard`s (T) and the settings form,
   applications with `Chip` tabs and `ListRow`s, detail with approve / reject confirm. Check:
   approve and reject flows, settings save and error, totals update.
5. **Lock-in.** Remove the `brand-*` greens, set `--color-*: initial` (V). Check: `grep` finds no
   `stone-|brand-|red-|amber-|sky-|shadow` classes in `client/src`; build passes; a full
   walk-through of every flow at 375px and desktop; text contrast spot-checked
   (ink / ink-soft on pastels, muted on cream). Then mark the restyle ✅ in progress.md.

Not in scope: new features, copy rewrites beyond what the content rules need, dark mode
(the design system has one light theme).

Status (2026-12-02): all five milestones done, see progress.md. The list row hover contrast
point (`muted` on `line`, 4.38:1) is fixed: hovered rows use `ink-soft`.
