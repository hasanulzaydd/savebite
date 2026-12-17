# SaveBite

SaveBite is a food-rescue marketplace with a React/Vite client, an Express API, and MongoDB. These instructions set up a fresh local checkout on Windows, macOS, or Linux.

## Requirements

- Node.js 20 or newer and npm
- Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux)
- Git

Docker runs the local MongoDB replica set required by reservation transactions. The application runs on the host at `http://localhost:5173` and the API at `http://localhost:5000`.

## First-time setup

```sh
git clone https://github.com/hasanulzaydd/savebite.git
cd savebite
```

Install and prepare the API in one terminal:

```sh
cd server
npm install
npm run setup
npm run seed:demo
npm run dev
```

`npm run setup` creates `server/.env` from the checked-in example, generates a local JWT secret, and starts the MongoDB replica set with Docker Compose. Keep this terminal open. `npm run seed:demo` creates the sample accounts, food, shops, orders, and reviews in the local database. It is intended for a fresh local/demo database; do not run it against production data.

Install and start the client in a second terminal from the repository root:

```sh
cd client
npm install
npm run dev -- --host 127.0.0.1 --strictPort
```

Open `http://localhost:5173`. `client/.env.example` points the client at the local API. `server/.env.example` contains the local MongoDB URI, API port, demo seed password, and email settings; setup creates a private, ignored `server/.env` on each computer.

## Demo login

After seeding, demo accounts use the `DEMO_PASSWORD` value in `server/.env` (default: `Demo12345!`). For example, use `customer@savebite.test` for a customer or `partner@savebite.test` for a food partner. The seed script prints a summary when it finishes.

## Notifications and email

In-app notifications are stored in MongoDB and appear under the bell after events such as a reservation. Pickup reminders are checked by the API worker. With SMTP credentials blank, reminder email is simulated and saved as a formatted preview in the local email outbox; no external email is sent. Signed-in customers can open the in-app **Email inbox** at `/customer/email` and list their own previews with `GET /api/customer/notifications/emails`. **Simulate reminder** (the local-only `POST /api/customer/notifications/emails/test` API) uses the customer's earliest upcoming active/confirmed reservation, including its actual food, partner, pickup time, and pickup code. It creates a bell notification and formatted preview using the same template as automatic reminders. It returns `409` if the customer has no upcoming reservation. Legacy synthetic test emails with fake Demo meal details are hidden from inbox results without being deleted. API requests require a customer Bearer token. To send real email through the Gmail API, follow `GMAIL_SETUP.md` and set `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` and `GMAIL_SENDER` in `server/.env`, then restart the API. SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, optional `SMTP_FROM`) still works as a fallback when the Gmail settings are empty. Never commit `.env` files or real credentials.

## Demo walkthrough: reservation notifications and email

Use two separate browser profiles (or a normal window and an InPrivate/incognito window) for the customer and partner. SaveBite stores the login token per browser profile, so signing in as the partner in the same profile replaces the customer session.

1. Start MongoDB, the API, and the client using **First-time setup** above. Seed the local database with `npm run seed:demo` from `server/` if it has not been seeded yet.
2. In the customer browser, sign in with `customer@savebite.test` and the `DEMO_PASSWORD` value from `server/.env` (default `Demo12345!`).
3. Reserve an available item from the customer home page. The order should show **Awaiting confirmation**, and the bell should show **Reservation placed**.
4. In the separate partner browser, sign in as the owner of that shop and open **Pickup orders**. Example mappings: `restaurant@savebite.test` owns City Table Restaurant, `catering@savebite.test` owns Gather & Serve Catering, and `analytics@savebite.test` owns Analytics Demo Bakery. Use the same `DEMO_PASSWORD`. Pending orders are sorted first; use **Refresh orders** if needed.
5. Click **Confirm order**. In the customer browser, refresh/check **Your orders** and the bell. The order should say **Confirmed**, with an **Order confirmed** notification.
6. To demonstrate notification plus email, make sure this customer has an active/confirmed reservation with a future pickup time, then open **Email inbox** (`/customer/email`) and click **Simulate reminder**. A **Pickup reminder** should appear under the bell, and the matching message marked **Simulated** should appear in Email inbox with the reservation's real details. The button returns a clear error if there is no upcoming reservation.
7. To demonstrate the scheduled reminder worker, enable **Email reminders** in the customer **Profile before** the pickup enters its reminder window. Keep the order active or confirmed with pickup within the next hour. The worker checks about once a minute; the pickup reminder should then appear in the bell and Email inbox. There must be an available slot in that time window.

The simulated inbox is local to the MongoDB database on that computer. It does not deliver to Gmail. To demonstrate external delivery, configure the Gmail API (`GMAIL_SETUP.md`) or working SMTP credentials in `server/.env` and restart the API.

## Running later

Start Docker, then run `npm run dev` from `server/` and `npm run dev -- --host 127.0.0.1 --strictPort` from `client/` in separate terminals. The API's `predev` setup checks that the local database is available. To stop the local database, run `docker compose down` from the repository root; data persists in the `savebite-mongodb-data` Docker volume.

## Troubleshooting

- **Cannot reach the server:** Keep the API terminal running and check `http://localhost:5000/api/health`; it should return `{"status":"ok"}`. Open the client at the exact `http://localhost:5173` address. The API allows local Vite ports 5173–5180 in development.
- **MongoDB/transactions error:** Start Docker Desktop or Docker Engine and run `npm run setup` from `server/` again.
- **Port 5173 is occupied:** Stop the other process using it, or start Vite on another port from 5173–5180 and open the URL Vite prints.
- **No food or shops:** Run `npm run seed:demo` from `server/` against the local demo database, then refresh the customer page.
- **Real email not received:** Check that the Gmail API (or SMTP) credentials are configured and that the pickup reminder is enabled on the customer profile. Blank email settings intentionally use the email prototype.
