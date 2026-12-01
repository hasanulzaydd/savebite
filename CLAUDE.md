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

## Coding practices

Adapted from the Karpathy-inspired guidelines
([multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills), MIT).
They favour care over speed; for trivial edits (a typo, an obvious one-liner) use judgement.

### 1. Think before coding

Don't guess silently. Raise questions and tradeoffs before writing code, not after.

- State your assumptions before implementing. If the requirement is unclear, ask.
- The source of truth for behaviour is the functional requirements (summarised in
  `plan.md`). If a request conflicts with them, or they can be read two ways (e.g. *does
  a paused listing still show in search?*), list the readings and ask. Don't pick one
  quietly.
- If there is a simpler way to meet the requirement, say so and push back when it's warranted.
- If something is confusing, stop, name exactly what is unclear, and ask.

### 2. Simplicity first

Write the least code that meets the requirement. Nothing speculative.

- Build only what the requirement or the user asks for. No extra features "for later".
- No abstraction for code used in one place. No options or configuration nobody asked for.
- Don't handle errors that can't happen. Validate at the edges (zod on requests) and
  trust the data inside.
- No new dependency when a few lines of code will do. Check `techstack.md` first.
- If 200 lines could be 50, rewrite it. Ask: would a senior engineer call this overcomplicated?

### 3. Surgical changes

Touch only what the task needs. Clean up only your own mess.

- Don't reformat, rename or "improve" code, comments or files next to your change.
- Don't refactor working code unless asked. Match the existing patterns (`HttpError`,
  zod schemas, `api()`, `useAuth()`, Tailwind classes), even if you'd do it differently.
- If you spot unrelated dead code or a bug, mention it. Don't fix it on the side.
- Remove imports, variables and functions that *your* change made unused, and leave
  older dead code alone unless asked.
- Every changed line should trace back to the request. Keep diffs and commits small and focused.

### 4. Goal-driven execution

Define what "done" means, then loop until it is checked.

- Turn each task into goals you can check, taken from the requirement text:
  - "Add listing validation" → "invalid discount / quantity returns 400 with field
    errors; a valid listing returns 201".
  - "Fix the bug" → "reproduce it first (API call or browser steps), then show it no
    longer happens".
  - "Refactor X" → "the same checks pass before and after".
- For multi-step work, write a short plan where each step has its own check:
  ```
  1. Listing model + POST /api/partner/listings → verify: scripted API calls (201 / 400 / 403)
  2. Partner "new listing" page → verify: create one in the browser, it appears in the list
  3. progress.md → verify: status ✅ and a dated log entry with the results
  ```
- Clear goals let you work without check-ins. "Make it work" isn't a goal. If you can't
  say how you'll check it, ask before building it.

**Signs this is working:** small diffs with only the requested changes, few rewrites,
and questions asked before implementing rather than after a mistake.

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
