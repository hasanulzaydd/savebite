# SaveBite — Tech Stack

| # | Area | Choice |
|---|------|--------|
| 1 | Stack | MERN (MongoDB, Express.js, React, Node.js) |
| 2 | Language | JavaScript |
| 3 | Frontend | React (with React Router) |
| 4 | Backend | Node.js with Express.js (REST API) |
| 5 | Styling | TailwindCSS, following the Pastel Clinic design system (`design-system/`, font Instrument Sans from Google Fonts) |
| 6 | Database | MongoDB (MongoDB Atlas) |
| 7 | ODM | Mongoose |
| 8 | Authentication | JWT (JSON Web Tokens) with bcrypt password hashing |
| 9 | Deployment | Vercel (frontend) and Railway (backend) |

## Packages

**client/** (Vite + React)
- `react`, `react-dom`, `react-router-dom`
- Google Maps JavaScript API (customer, partner and admin map display; key via client environment)
- `tailwindcss`, `@tailwindcss/vite` (Tailwind v4, wired through the Vite plugin)

**server/** (Node.js + Express)
- `express`: REST API
- `mongoose`: MongoDB ODM
- `jsonwebtoken`: JWT auth
- `bcryptjs`: bcrypt password hashing (pure JS, no native build needed)
- `cors`, `dotenv`
- `zod`: request validation
- `express-rate-limit`: limits login / sign-up attempts and FoodBot questions
- `openai`: FoodBot (M3.7) calls the OpenAI Chat Completions API from the server
- `nodemon` (dev)

## Project layout

```
savebite/
├── client/            React app → deployed to Vercel
│   ├── src/
│   ├── vercel.json    SPA rewrite so React Router routes work on refresh
│   └── .env.example
├── server/            Express API → deployed to Railway
│   ├── src/
│   │   ├── config/db.js
│   │   └── index.js
│   └── .env.example
├── design-system/     Pastel Clinic: brand book, tokens, component guidelines (CLAUDE.md Rule 4)
└── techstack.md
```

## Running locally

The portable development database uses Docker Compose so reservations, cancellations and other
transaction-backed features work consistently on Windows, macOS and Linux. Install Docker Desktop
(Windows/macOS) or Docker Engine with the Compose plugin (Linux), then start MongoDB from the repo
root:

```bash
docker compose up -d
```

Compose starts MongoDB on port `27018`, initializes the single-node `rs0` replica set, and keeps
database files in a named volume. The `MONGODB_URI` in `server/.env.example` points to this local
database. Do not use `docker compose down -v` unless you intend to erase its stored data.
For an existing `server/.env`, set `MONGODB_URI` to
`mongodb://127.0.0.1:27018/savebite?replicaSet=rs0` (copying `.env.example` is only needed when
creating the file for the first time).

```bash
# optional: setup separately before seeding; npm run dev does this automatically
cd server
npm install
npm run setup
npm run seed:admin    # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:demo     # optional: demo accounts for every user type (see "Demo accounts")
npm run seed:reviews-demo # optional: extra Analytics Demo Bakery items and unrated picked-up orders
npm run seed:marketplace-demo # optional: more shops/listings and completed unrated orders

# backend (http://localhost:5000, health check at /api/health)
npm run dev

# frontend (http://localhost:5173)
cd client
cp .env.example .env
npm install
npm run dev
```

The Windows MongoDB service setup in `server\scripts\enable-local-replica-set.ps1` remains an
alternative for developers who prefer their installed MongoDB server. Run it from PowerShell once
and approve the UAC prompt. Before running it, set `MONGODB_URI` to
`mongodb://127.0.0.1:27017/savebite`; the script backs up the service config, enables `rs0`, updates
`server\.env`, and verifies transactions. Restart the backend afterward. Do not run this script
when using the Docker Compose database above.

`npm run dev` automatically runs `npm run setup` first. The setup command requires Node.js 20+.
With the example or old standalone local URI, it starts the
Docker replica set when Docker Compose is available. On Windows, if Docker is unavailable but a
MongoDB service is installed, it configures that service instead and requests UAC approval. On
macOS/Linux, install Docker Compose or configure Atlas. The command preserves a private JWT
secret and custom database URI, replaces the public example JWT value, and switches an old
standalone localhost URI to the transaction-capable local database. If `MONGODB_URI` is set to
Atlas or another custom deployment, it keeps that URI and skips local database setup. The backend
checks MongoDB at startup and stops with setup guidance if the selected deployment is standalone,
because reservations and cancellations require transactions.

## Demo accounts

For local or test databases only, never the deployed site. Create or reset them with
`npm run seed:demo` in `server/` (refuses to run when `NODE_ENV=production`). Set
`DEMO_PASSWORD` in `server/.env` to reset all demo logins. If it is omitted, existing logins
are kept and new demo accounts reuse the existing approved partner login.

| Email | Role | State |
|-------|------|-------|
| `admin@savebite.test` | Admin | Control panel, settings, partner applications |
| `customer@savebite.test` | Customer | Active |
| `plus@savebite.test` | Customer | Plus plan, 160 points for reward/voucher demos |
| `blocked@savebite.test` | Customer | Blocked: login is refused |
| `partner@savebite.test` | Food Partner | Approved (Demo Bakery) |
| `supershop@savebite.test` | Food Partner | Approved (Green Basket Supershop) |
| `restaurant@savebite.test` | Food Partner | Approved (City Table Restaurant) |
| `catering@savebite.test` | Food Partner | Approved (Gather & Serve Catering) |
| `analytics@savebite.test` | Food Partner | Approved (Analytics Demo Bakery, sample completed orders) |
| `harvest@savebite.test` | Food Partner | Approved (Harvest Table Restaurant, packaging and listing demos) |
| `noodlebowl@savebite.test` | Food Partner | Approved (Noodle Bowl Kitchen, packaging and listing demos) |
| `dailybasket@savebite.test` | Food Partner | Approved (Daily Basket Supershop, packaging and listing demos) |
| `freshcorner@savebite.test` | Food Partner | Approved (Fresh Corner Supershop, packaging and listing demos) |
| `pending@savebite.test` | Food Partner | Waiting for review (Pending Cafe) |
| `rejected@savebite.test` | Food Partner | Rejected with a reason, can edit and resubmit (Rejected Restaurant) |

`.test` is a reserved domain, so these addresses can never receive real mail.
Accounts created by `seed:demo` use the `DEMO_PASSWORD` value in `server/.env`. Accounts first
created by `seed:marketplace-demo` reuse the password hash of `partner@savebite.test`; the script
preserves existing passwords and reviews. The Plus demo account is
created by `npm run seed:demo`, so it is available after cloning and setting up the local database.
Use it only with a local/test database; the demo seeder resets its plan and reward balance.

### Reward points demo

1. Start the local transaction-capable MongoDB replica set with `npm run setup` in `server/`.
2. Run `npm run seed:demo` in `server/`; this creates `plus@savebite.test` on Plus with 160 points.
3. Log in with that email and `DEMO_PASSWORD` from `server/.env`.
4. On **Reward points**, convert points to a voucher (the default rate is 100 points = ৳10), then
   apply the voucher to a cart with one shop and one pickup time.
5. To demonstrate earning, reserve orders as the Plus customer, confirm them as a seeded partner,
   and mark them completed after pickup time. Each completion earns 10 points; the third completed
   pickup within seven days also awards the 20-point bonus (at most once per rolling period).

The server requires MongoDB transactions. Use the local replica set configured by `npm run setup`
or a MongoDB Atlas connection; standalone MongoDB installations are not supported for reservations,
voucher redemption or reward awards.

Run `npm run seed:reviews-demo` after `npm run seed:demo` to add reviewable picked-up orders for
the Demo Customer. The command preserves existing demo reviews and account passwords.

Run `npm run seed:marketplace-demo` after `npm run seed:demo` to add four approved demo partners,
16 active listings with expiration dates at least three days ahead, and four completed but unrated
orders for `customer@savebite.test`. New partner accounts use the same password as
`partner@savebite.test`. Plus customers can access new listings immediately; Free customers see
them after the 15-minute early-access window. This seeder is repeat-safe and preserves existing
passwords and reviews. Demo partners use illustrative map points for their generated Dhaka
addresses; existing manually selected points are preserved. Real partners must choose their exact
map point during signup or from their profile.

## Environment variables

| Where | Variable | Purpose |
|-------|----------|---------|
| server | `PORT` | API port (Railway sets this automatically) |
| server | `MONGODB_URI` | MongoDB Atlas connection string |
| server | `JWT_SECRET` | Secret for signing JWTs |
| server | `CLIENT_URL` | Allowed CORS origin (the Vercel URL in production) |
| server | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Admin account created by `npm run seed:admin` |
| server | `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_SENDER`, `GMAIL_FROM` (optional) | Gmail API email sending, see `GMAIL_SETUP.md`; SMTP_* is the fallback |
| server | `OPENAI_API_KEY` | FoodBot (M3.7). Server only, never in the client or git. Without it FoodBot answers "not set up yet" |
| server | `OPENAI_MODEL` | Optional FoodBot model, default `gpt-5.4` |
| server | `DEMO_PASSWORD` | Shared password for the demo accounts from `npm run seed:demo` (local / test only) |
| client | `VITE_API_URL` | Base URL of the backend API |
| client | `VITE_GOOGLE_MAPS_API_KEY` | Browser key for the Google Maps JavaScript API; restrict by HTTP referrer |

Customer, partner, admin, and nearby-search maps use the Google Maps JavaScript API. Put the key in
`client/.env` for local development and the client deployment environment for production; do not
commit it. Restrict it to the app's HTTP referrers and enable Maps JavaScript API. Partners select
map points directly, so Places and Geocoding APIs are not required. The maps use Google's demo map
ID for advanced markers; configure a production map ID before public deployment if required by the
Google Maps project settings.

## Deployment notes

- **Vercel:** set the project root to `client/`, build command `npm run build`, output `dist`.
- **Railway:** set the service root to `server/`, start command `npm start`.
- **Live (2026-12-16):** website https://savebite-omega.vercel.app, API
  https://api-production-46f29144.up.railway.app (Singapore region, health check `/api/health`, pre-deploy command
  `npm run seed:admin`), database MongoDB Atlas free M0 in Mumbai. Railway also needs `PORT=8080` (its public domain
  targets 8080) and `CLIENT_URL` with every Vercel address, comma-separated.
