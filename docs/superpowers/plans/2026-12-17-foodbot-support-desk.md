# FoodBot Support Desk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** FoodBot answers questions about the asking customer's live pickups, orders and account and about how
SaveBite works, while keeping its food-safety answers and safety reminder.

**Architecture:** On each question the server builds a plain-text summary of the customer (account and orders, read
fresh from MongoDB) and appends it, with a SaveBite help sheet, to the system message sent to OpenAI. One OpenAI call
per question; no tool calling.

**Tech Stack:** Express 5, Mongoose 9, zod v4, `openai` SDK (Chat Completions), React 19, Tailwind v4 (Pastel Clinic
tokens), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-17-foodbot-support-desk-design.md`

## Global Constraints

- Plus only (403 for Free and expired Plus), 20 questions / 10 minutes, conversation kept in the page only.
- Read-only: FoodBot never cancels, edits or changes settings; it names the page (Your orders, Profile, Subscription,
  Reward points, Quality reports, Email inbox).
- SaveBite has no delivery: pickups only.
- Pickup codes may be sent to OpenAI (user, 2026-12-17). Never send other customers' data, the customer's email,
  phone or password hash.
- Orders in the summary: every order with `pickupAt` in the future, plus orders whose `pickupAt` or `createdAt` is in
  the last 30 days. Times shown in Asia/Dhaka.
- The perishable `SAFETY_REMINDER` logic stays as it is (decided by the last question only).
- No new dependencies. UI copy follows Pastel Clinic content rules (short, sentence case, no emoji).

## Review Focus

- A customer with no orders: the summary says so plainly, so the model doesn't invent one. Test in Task 1.
- Another customer's order and an order older than 30 days never appear. Test in Task 1.
- Multi-item orders (`items[]`) list every item; old single-listing orders (`listing`, `quantity`) still read right.
  Test in Task 1.
- A listing or partner deleted after ordering: the line still renders (name shown as "a removed item / shop"), no
  crash. Test in Task 1.
- Expired Plus: still 403 and OpenAI is never called (existing assertion kept).

---

### Task 1: Customer summary and new FoodBot instructions (server)

**Files:**
- Create: `server/src/services/foodbotContext.js`
- Modify: `server/src/services/foodbot.js` (system prompt, `askFoodBot` signature)
- Modify: `server/src/controllers/foodbot.controller.js`
- Test: `server/test/foodbotApi.test.js`

**Interfaces:**
- Produces: `buildCustomerContext(userId: ObjectId|string, now = new Date()): Promise<string>` in
  `foodbotContext.js`.
- Produces: `askFoodBot(messages, customerContext: string)`. The system message becomes
  `SYSTEM_PROMPT + '\n\n' + customerContext`; `messages[1..]` are unchanged.
- Controller: `res.json(await askFoodBot(req.body.messages, await buildCustomerContext(req.user._id)))`, after the
  Plus check (so Free users trigger no DB read and no OpenAI call).

- [ ] **Step 1: Write the failing test.** In `foodbotApi.test.js`, inside the existing DB test, before the questions:
  create a Partner (businessName `Rice House`, area `Dhanmondi`, address `Road 5`) and two Listings (`Chicken Biryani
  Box`, `Mango Lassi`); for `plus` create (a) an upcoming confirmed multi-item order with `pickupCode: '482913'`, both
  items, total 300; (b) a completed order from 10 days ago with rating 5; (c) a cancelled order from 40 days ago with
  code `111111`; and for `free` one active order with code `999999`. Give `plus` `rewardPoints: 120` and one available
  Voucher (amount 20). Then assert, after the biryani question:
  ```js
  const system = requests[0].body.messages[0].content
  assert.match(system, /step-by-step/)
  assert.match(system, /Rice House/)
  assert.match(system, /482913/)
  assert.match(system, /Chicken Biryani Box/)
  assert.match(system, /Mango Lassi/)
  assert.match(system, /confirmed/)
  assert.match(system, /120/)               // reward points
  assert.match(system, /does not deliver|no delivery/i)
  assert.doesNotMatch(system, /999999/)     // other customer's order
  assert.doesNotMatch(system, /111111/)     // older than 30 days
  assert.doesNotMatch(system, /plus@example\.org/) // no email
  assert.equal(requests[0].body.messages[1].content, 'How long can I keep leftover biryani?')
  ```
  Add a second Plus user `fresh` with no orders; ask once and assert the system message matches `/no orders/i`.
  Add one order for `plus` whose listing and partner ids point at deleted documents; the request still returns 200.
- [ ] **Step 2: Run it and see it fail.**
  Run: `RUN_FOODBOT_API_TESTS=1 node --test test/foodbotApi.test.js` (local replica set on 27018 running).
  Expected: FAIL on `/Rice House/`.
- [ ] **Step 3: Implement `buildCustomerContext` in `foodbotContext.js`.** Load the user (name, plan, subscription,
  rewardPoints, emailRemindersEnabled), available vouchers, and the orders above with `partner` (businessName, area,
  address), `items.listing` and `listing` (itemName) populated, sorted by `pickupAt`. Output sections in plain text:
  `Now in Dhaka: …`, `Customer: <first name>`, `Plan: …`, `Reward points: …`, `Vouchers: …`, `Email reminders: on/off`,
  `Upcoming pickups:` and `Recent orders (last 30 days):`, one line per order (shop, area, address, items × quantity,
  pickup time, status in plain words — `noShow` as "missed (no-show)", pickup code, total ৳, saved ৳, rating if any),
  or `No orders.` when empty. Use `hasActivePlus` for the plan.
- [ ] **Step 4: Rewrite `SYSTEM_PROMPT` in `foodbot.js`.** Keep: identity, step-by-step style, °C and times, the
  perishable reminder sentence, no medical advice, no emoji. Change the scope to: food safety and leftovers; the
  customer's own orders, pickups and account using only the summary below (say so if something isn't there, never
  guess); how SaveBite works. Add the help sheet (reserve → 30-minute pickup slot → partner confirms → show the
  6-digit code at pickup; cancel from Your orders before pickup; Free pays a per-order service fee, Plus has none plus
  15-minute early access, FoodBot and reward points; points → vouchers on Reward points; reviews after pickup;
  quality report within 24 h of pickup; reminder email about 1 hour before pickup; SaveBite does not deliver). For any
  change, name the page; decline unrelated topics in one sentence. Update `askFoodBot` to take `customerContext`.
- [ ] **Step 5: Update the controller** as in Interfaces.
- [ ] **Step 6: Run the tests and see them pass.**
  Run: `RUN_FOODBOT_API_TESTS=1 node --test test/foodbotApi.test.js` → all pass; then the whole suite with every
  opt-in flag (`RUN_FRAUD_API_TESTS=1 RUN_FOODBOT_API_TESTS=1 RUN_QUALITY_API_TESTS=1 RUN_TRACKER_API_TESTS=1 npm test`)
  → all pass, 0 skipped.

### Task 2: FoodBot page copy (client)

**Files:**
- Modify: `client/src/pages/customer/FoodBot.jsx`

- [ ] **Step 1: Change the copy.** Upgrade card (line ~35): "Plus members can ask FoodBot about their pickups and
  orders, their account and keeping food safe, any time of day." Subtitle (line ~90): "Ask about your pickups, your
  account or the food you rescued. Answers come in short steps." Greeting (line ~97): "Hello {first name}. Ask me about
  your next pickup, your account or how to keep your food." Example questions (line ~11): "When is my next pickup?",
  "What is my pickup code?", "How many reward points do I have?", "How do I reheat chicken curry safely?".
- [ ] **Step 2: Check.** `npm run lint` (same 3 old warnings only) and `npm run build` pass.

### Task 3: Real run, docs, live check

**Files:**
- Modify: `plan.md` (M3.7 section), `progress.md` (Decisions row AF or a new row, M3.7 row, dated log)

- [ ] **Step 1: Real OpenAI run locally.** Start the local server and client (local replica set, `OPENAI_API_KEY` from
  `server/.env`), log in as a seeded Plus customer with an upcoming order, ask in the browser: "When is my next
  pickup?", "What's my pickup code?", "How many points do I have?", "How do I cancel?", "Can you deliver it?",
  "How long does biryani keep?" (reminder shown), "Who won the football?" (declined). Answers must match the
  customer's real data. Screenshot.
- [ ] **Step 2: Docs.** Update `plan.md` M3.7 (wider scope, approach A, read-only) and `progress.md` (decision,
  M3.7 notes, log with what was run and what wasn't).
- [ ] **Step 3: Commit and push to `main`** as `hasanulzaydd` only, when the user says so.
- [ ] **Step 4: Live check** after Railway and Vercel redeploy: same questions as the Plus test account on
  https://savebite-omega.vercel.app; note the result in `progress.md`.
