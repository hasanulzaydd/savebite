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

In-app notifications are stored in MongoDB and appear under the bell after events such as a reservation. Pickup reminders are checked by the API worker. With SMTP credentials blank, reminder email is simulated and saved as a formatted preview in the local email outbox; no external email is sent. Signed-in customers can open the in-app **Email inbox** at `/customer/email`, list their own previews with `GET /api/customer/notifications/emails`, or click **Simulate reminder** (the local-only `POST /api/customer/notifications/emails/test` API). That test creates both a bell notification and a formatted email preview; API requests require a customer Bearer token. To send real email, set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` in `server/.env`, then restart the API. Never commit `.env` files or real credentials.

## Running later

Start Docker, then run `npm run dev` from `server/` and `npm run dev -- --host 127.0.0.1 --strictPort` from `client/` in separate terminals. The API's `predev` setup checks that the local database is available. To stop the local database, run `docker compose down` from the repository root; data persists in the `savebite-mongodb-data` Docker volume.

## Troubleshooting

- **Cannot reach the server:** Keep the API terminal running and check `http://localhost:5000/api/health`; it should return `{"status":"ok"}`. Open the client at the exact `http://localhost:5173` address. The API allows local Vite ports 5173–5180 in development.
- **MongoDB/transactions error:** Start Docker Desktop or Docker Engine and run `npm run setup` from `server/` again.
- **Port 5173 is occupied:** Stop the other process using it, or start Vite on another port from 5173–5180 and open the URL Vite prints.
- **No food or shops:** Run `npm run seed:demo` from `server/` against the local demo database, then refresh the customer page.
- **Real email not received:** Check that SMTP credentials are configured and that the pickup reminder is enabled on the customer profile. Blank SMTP settings intentionally use the email prototype.
