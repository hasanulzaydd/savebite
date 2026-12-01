# SaveBite — Tech Stack

| # | Area | Choice |
|---|------|--------|
| 1 | Stack | MERN (MongoDB, Express.js, React, Node.js) |
| 2 | Language | JavaScript |
| 3 | Frontend | React (with React Router) |
| 4 | Backend | Node.js with Express.js (REST API) |
| 5 | Styling | TailwindCSS |
| 6 | Database | MongoDB (MongoDB Atlas) |
| 7 | ODM | Mongoose |
| 8 | Authentication | JWT (JSON Web Tokens) with bcrypt password hashing |
| 9 | Deployment | Vercel (frontend) and Railway (backend) |

## Packages

**client/** (Vite + React)
- `react`, `react-dom`, `react-router-dom`
- `tailwindcss`, `@tailwindcss/vite` (Tailwind v4, wired through the Vite plugin)

**server/** (Node.js + Express)
- `express`: REST API
- `mongoose`: MongoDB ODM
- `jsonwebtoken`: JWT auth
- `bcryptjs`: bcrypt password hashing (pure JS, no native build needed)
- `cors`, `dotenv`
- `zod`: request validation
- `express-rate-limit`: limits login / sign-up attempts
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
└── techstack.md
```

## Running locally

```bash
# backend (http://localhost:5000, health check at /api/health)
cd server
cp .env.example .env   # fill in MONGODB_URI and JWT_SECRET
npm install
npm run seed:admin    # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev

# frontend (http://localhost:5173)
cd client
cp .env.example .env
npm install
npm run dev
```

## Environment variables

| Where | Variable | Purpose |
|-------|----------|---------|
| server | `PORT` | API port (Railway sets this automatically) |
| server | `MONGODB_URI` | MongoDB Atlas connection string |
| server | `JWT_SECRET` | Secret for signing JWTs |
| server | `CLIENT_URL` | Allowed CORS origin (the Vercel URL in production) |
| server | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Admin account created by `npm run seed:admin` |
| client | `VITE_API_URL` | Base URL of the backend API |

## Deployment notes

- **Vercel:** set the project root to `client/`, build command `npm run build`, output `dist`.
- **Railway:** set the service root to `server/`, start command `npm start`.
