# SaveBite — Implementation Plan

Source: *Assignment 01 Functional Requirements, Group 05* (CSE471, Fall 2026).
Stack: see `techstack.md` (MERN, JWT + bcrypt, Tailwind, Vercel + Railway).

Status of each item is tracked in `progress.md`; rules for working here are in `CLAUDE.md`.
Keep this file up to date when a decision or design changes.

---

## 1. Scope overview

| Part | Feature | Depends on |
|------|---------|------------|
| **Common 1** | Registration & Login (Customer, Food Partner multi-step) | — |
| **Common 2** | Admin Role & Access Management (approve/reject partners) | Common 1 |
| M1.1 | Partner Dashboard & Analytics | Common 2, Listings |
| M1.2 | Search & Filter | Listings |
| M1.3 | Order Management & Pickup Verification | Orders |
| M1.4 | Admin Dashboard & Platform Settings | Common 2 |
| M2.1 | Auto-Expiry & Pickup Slot Control | Listings |
| M2.2 | Subscription & Payment (bKash) | Common 1 |
| M2.3 | Order History & Cancellation | Orders |
| M2.4 | Customer Profile & Dietary Preferences | Common 1 |
| M3.1 | Nearby Partner Map (Google Maps) | Partner profile with location |
| M3.2 | Review & Rating | Orders |
| M3.3 | Reward Points | Orders, Subscription |
| M3.4 | Fraud Detection & Account Blocking | `status` field on User |
| M3.5 | Notifications & Email (Gmail API, bell) | most modules |
| M3.6 | Food Quality Report & Disputes | Orders |
| M3.7 | FoodBot (OpenAI) | Subscription |
| M3.8 | Business Value Tracker | Orders |

**Current focus: Common 1 + Common 2.** Everything else builds on them, so the
data model below already leaves room for blocking (M3.4), plans (M2.2) and
partner location (M3.1).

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
  businessType: 'restaurant' | 'bakery' | 'cafe' | 'other',
  address: String,
  area: String,            // used by search filter (M1.2)
  tradeLicenseNumber: String,  // unique
  approvalStatus: 'pending' | 'approved' | 'rejected',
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
