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
| Restyle 5: lock-in (remove old palette, no non-token classes, full walk-through) | ✅ | Tailwind's default palette switched off; only the 19 design system colours exist. Row hover contrast fixed |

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
| J | M1.4 "orders" total | All, split by status | ✅ All, split by status |
| K | M1.4 settings storage | One `Settings` document | ✅ One `Settings` document (default, not discussed) |
| L | M1.4 listing/order totals before those models exist | Show 0; M1.1 / M1.3 add their counts | ✅ (default, not discussed) |
| M | M1.4 settings change record | `updatedBy` + `updatedAt` only | ✅ (default, not discussed) |
| N | M1.4 "users" total | All accounts, split by role + blocked | ✅ (default, not discussed) |
| O | Restyle: page frame | Sidebar when signed in, top bar for guests | ✅ Sidebar when signed in |
| P | Restyle: errors / destructive actions | Add a danger red token | ✅ **No new colour**: icon + wording, pink-tint error alert, outlined button + confirm |
| Q | Restyle: status badges | Yellow / olive / danger | ✅ **All neutral** (word only) |
| R | Restyle: rollout | Foundation first, then pages | ✅ Foundation first, then pages |
| S–V | Restyle: wordmark, stat card colours, other alert tones, palette lock-in | plan.md §8 | ✅ (defaults, not discussed) |

## Common workflows
| # | Milestone | Status | Notes |
|---|-----------|--------|-------|
| 1 | Backend auth core (models, register/login/me) | ✅ | `User`, `Partner` models; zod validation; rate-limited auth routes |
| 2 | Partner registration + access middleware + admin seed | ✅ | `requireAuth`, `requireRole`, `requireApprovedPartner`; `npm run seed:admin` |
| 3 | Admin approval API (list/detail/approve/reject, resubmit) | ✅ | Reject needs a reason; only pending apps can be decided |
| 4 | Frontend auth (context, login, customer register, protected routes) | ✅ | Token in localStorage, session restored via `/me` |
| 5 | Frontend partner multi-step form + status dashboard | ✅ | 3 steps; pending / rejected (edit + resubmit) / approved views |
| 6 | Frontend admin applications panel | ✅ | Tabs with counts, detail page, approve / reject with reason |
| 7 | End-to-end check of every flow | ✅ | 46 API checks + browser walk-through on a local throwaway MongoDB |

## Modules
| Module | Feature | Status |
|--------|---------|--------|
| M1.1 | Partner Dashboard & Analytics | ⏳ |
| M1.2 | Search & Filter | ⏳ |
| M1.3 | Order Management & Pickup Verification | ⏳ |
| M1.4 | Admin Dashboard & Platform Settings | ✅ control panel at `/admin` (totals + settings); listing and order totals read 0 until M1.1 / M1.3 add their counts |
| M2.1 | Auto-Expiry & Pickup Slot Control | ⏳ |
| M2.2 | Subscription & Payment | ⏳ |
| M2.3 | Order History & Cancellation | ⏳ |
| M2.4 | Customer Profile & Dietary Preferences | ⏳ |
| M3.1 | Nearby Partner Map | ⏳ |
| M3.2 | Review & Rating | ⏳ |
| M3.3 | Reward Points | ⏳ |
| M3.4 | Fraud Detection & Account Blocking | ⏳ |
| M3.5 | Notifications & Email Reminders | ⏳ |
| M3.6 | Food Quality Report & Disputes | ⏳ |
| M3.7 | AI Assistant (FoodBot) | ⏳ |
| M3.8 | Business Value Tracker | ⏳ |

## Log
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
