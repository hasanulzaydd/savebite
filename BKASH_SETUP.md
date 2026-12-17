# bKash Sandbox setup for SaveBite Plus

## What's wrong now

On the live site (https://savebite-omega.vercel.app), Subscription shows "bKash Sandbox checkout is currently
unavailable" and the "Upgrade to Plus" button is greyed out.

That's not a bug. The bKash payment code (M2.2, commit 7da1a3d) is finished. It only runs when the server has bKash
**Sandbox** settings, and the live server has none yet.

The Sandbox is bKash's test version for developers: a dummy wallet, and no real money ever moves.

## What I need from you: 4 values

These are bKash **Sandbox (test) credentials** for **Tokenized Checkout, version `v1.2.0-beta`**. The code only
accepts that version's address.

| Variable | Value |
|----------|-------|
| `BKASH_USERNAME` | |
| `BKASH_PASSWORD` | |
| `BKASH_APP_KEY` | |
| `BKASH_APP_SECRET` | |

Where they come from: bKash gives sandbox credentials to merchants during onboarding (developer.bka.sh, or bKash
support 16247). Many student and open-source projects use a set that's shared online for `v1.2.0-beta`. If you used
one while building the feature, send the same four.

Please send them to me privately (a direct message, not the group chat). Don't put them in GitHub: the repo is public.

## What happens after (done by me)

1. Add the 4 values above to the Railway API service (project `savebite`, service `api`, Variables).
2. Add the other 3 settings:

   | Variable | Value |
   |----------|-------|
   | `BKASH_MODE` | `sandbox` |
   | `BKASH_BASE_URL` | `https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout` |
   | `BKASH_CALLBACK_URL` | `https://api-production-46f29144.up.railway.app/api/subscriptions/bkash/callback` |

3. Railway redeploys the API by itself (a couple of minutes).
4. Test: log in as a Free customer → Subscription → choose monthly or yearly → Upgrade to Plus → pay on the bKash
   Sandbox page with the test wallet below → back on SaveBite, the account should show Plus with an expiry date and
   the payment in its history.

## Test wallet (for the bKash Sandbox payment page)

| Field | Value |
|-------|-------|
| Wallet number | `01770618575` |
| OTP | `123456` |
| PIN | `12121` |

These come from public developer notes and bKash changes them sometimes. If they're refused, use the ones shown on
bKash's sandbox demo page or in your onboarding email.

## Running it on your own computer (optional)

Put the same 7 variables in `server/.env`. Locally, `BKASH_CALLBACK_URL` stays
`http://localhost:5000/api/subscriptions/bkash/callback`, as in `server/.env.example`. Then restart the server.
