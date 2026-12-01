# SaveBite — Progress

SaveBite progress tracker. Plan and options: `plan.md`. Rules: `CLAUDE.md`.

**Every time something is implemented, update this file before calling it done:** set its
status in the tables below (add a row if it's missing) and add a dated entry to the Log
saying what was built, how it was verified, and what is still open.

Legend: ✅ done · 🔄 in progress · ⏳ not started · ❓ needs decision

## Setup
- ✅ MERN project scaffold (client: Vite + React + Tailwind, server: Express + Mongoose) — commit `4aa6c55`

## Decisions (see plan.md §2)
| # | Topic | Recommended | Chosen |
|---|-------|-------------|--------|
| A | JWT storage | Bearer token in localStorage | ✅ Bearer token in localStorage |
| B | User / Partner storage | Separate `Partner` collection | ✅ Separate `Partner` collection |
| C | Access control | Role-based middleware | ✅ Role-based middleware |
| D | First admin | Seed script from `.env` | ✅ Seed script from `.env` |
| E | Pending partner login | Allowed, limited dashboard | ✅ Allowed, limited dashboard |
| F | Validation | zod | ✅ zod |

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
| M1.4 | Admin Dashboard & Platform Settings | ⏳ |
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
