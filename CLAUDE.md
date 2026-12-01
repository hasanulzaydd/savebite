# CLAUDE.md — SaveBite

SaveBite is a surplus food rescue web app (CSE471 Group 05, Fall 2026), built with the
MERN stack. Read this file, `plan.md` and `progress.md` at the start of every session.

| File | What it is |
|------|------------|
| `CLAUDE.md` (this file) | Rules for working on SaveBite |
| `plan.md` | The implementation plan: options, decisions, data model, endpoints, milestones |
| `progress.md` | The tracker: what is done, in progress or not started, plus a dated log |
| `techstack.md` | Stack, packages, env vars, how to run and deploy |

## Rule 1: track every implementation in `progress.md`

Whenever you implement anything (a feature, a milestone, part of a module, or a fix
that changes behaviour), update `progress.md` **as part of that work, before saying
it is done**:

1. **Status table.** Set the item's status: ⏳ not started → 🔄 in progress → ✅ implemented.
   If the item isn't in the table yet, add a row for it. In the Notes column, write a
   short note on what was built (models, routes, pages).
2. **Log.** Add a dated entry (`YYYY-MM-DD`) under `## Log` saying:
   - what was implemented (files or areas touched)
   - how it was verified (tests run, flows clicked through) and the result
   - what is **not** done or not verified yet (TODOs, untested paths)
3. **Partly finished work stays 🔄**, never ✅. Mark ✅ only after it has been run and
   checked. If something was skipped or failed, write that down plainly.
4. **Decisions.** If a decision from `plan.md` changes, update the Decisions table in
   `progress.md` and the matching section of `plan.md`.

Before starting work, read `progress.md` to see where things stand, and `plan.md` for
how the next piece should be built.

## Rule 2: follow the plan

- Build in the order of `plan.md`: Common workflows, then Module 1 → 2 → 3, unless the
  user says otherwise.
- If the plan turns out to be wrong or incomplete, update `plan.md` too, so it stays
  the source of truth.

## Rule 3: never claim it works without running it

Run the server and client and exercise the flow (API script and/or the browser) before
calling anything done or marking it ✅.

## Git

- Only commit when the user asks.
- Never commit secrets (`.env`).

## Project conventions

- Server: Express 5 (async errors reach the error handler without try/catch), Mongoose,
  zod schemas in `server/src/validation/`, `HttpError` for expected errors, access
  checks via `requireAuth` / `requireRole` / `requireApprovedPartner`.
- Client: React 19 + React Router 7 + Tailwind v4 (brand colours in `index.css`),
  `api()` in `client/src/lib/api.js` for all requests, `useAuth()` for the session.
- Admin account: created with `npm run seed:admin` in `server/` (reads `ADMIN_*` from `.env`).
