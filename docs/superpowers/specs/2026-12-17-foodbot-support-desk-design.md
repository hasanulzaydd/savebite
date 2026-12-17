# FoodBot as a support desk: short design (2026-12-17)

## Intent
FoodBot (M3.7) becomes the customer's AI support desk. It still handles food safety and leftovers, and also answers
questions about the customer's own live orders and pickups, their account, and how SaveBite works. SaveBite has no
delivery: everything is about pickups. It's coursework, demonstrated twice with demo accounts, so sending order details
(pickup codes included) to OpenAI is acceptable (user, 2026-12-17).

## Goals
- Answer "When is my next pickup?", "What's my pickup code?", "Is my order confirmed?", "How many points do I have?",
  "When does my Plus end?", "How do I cancel?", "What's a quality report?" from live data.
- Keep food-safety answers and the server-added perishable safety reminder exactly as now.

## Non-goals
- FoodBot doesn't act: no cancelling, editing or settings changes. For those it names the page to use.
- No delivery talk, no other customers' data, no partner/admin bot.
- Still Plus only, same 20 questions / 10 minutes limit, conversation still kept in the page only.

## Approaches
- **A. Summary with every question (chosen).** The server reads the customer's account and orders fresh on each
  question and sends a short summary with it. One OpenAI call, always current, small change.
- B. OpenAI tool calling: the model asks for orders/account when needed. More code, 2–3 calls per question (slower),
  and the model may skip the lookup. Not needed for a handful of demo orders and a read-only bot.
- Chosen by the user on 2026-12-17: A.

## Design
- New `buildCustomerContext(user)` on the server, called on each FoodBot question. It produces plain text with:
  - the current date and time in Dhaka;
  - the customer's first name, plan (Free/Plus, monthly/yearly, end date), reward points, available vouchers and
    whether email reminders are on;
  - every upcoming order plus orders from the last 30 days: shop, shop area and address, items and quantities, pickup
    time, status (active, confirmed, completed, cancelled, rejected, no-show), pickup code, total, savings, rating if
    given.
- A short SaveBite help sheet in the instructions: how reserving and pickup slots work, the pickup code, confirming,
  cancelling (and where), the Free service fee vs Plus, early access, reward points and vouchers, reviews, quality
  reports within 24 h, email reminders, and that SaveBite doesn't deliver.
- New instructions: help with food safety, the customer's own orders and account, and SaveBite; use only the summary
  for account facts and say so when something isn't there; for changes, name the page; politely decline unrelated
  topics.
- Page: new intro text and example questions (for example "When is my next pickup?"), still in the Pastel Clinic
  style.
- `plan.md` M3.7 and `progress.md` (Decisions and log) updated for the wider scope.

## Checks
- Unit or stub tests: the summary has the customer's upcoming and recent orders (not others' orders), with codes and
  statuses; old orders beyond 30 days and other customers' orders are left out; the safety reminder still comes back
  for perishables; Free customers still get 403.
- Real run with the OpenAI key against the local server: ask about the next pickup, the code, points and cancelling,
  then a food-safety question.
- Then on the live site with the Plus test account.

## Left to the builder
Exact wording of the instructions and help sheet, and the summary's text layout.
