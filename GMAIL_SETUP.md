# Gmail API setup (email notifications)

SaveBite sends its emails through the Gmail API: reservation confirmation with the pickup
code, new-reservation alert to the partner, the pickup reminder 30 minutes before the
window closes, cancellation notices, the Plus receipt and the partner application result.

Without these settings nothing breaks: emails fall back to SMTP (`SMTP_*`), and with
neither they are only saved in the customer's SaveBite email inbox (`delivery: simulated`).

## One-time setup (about 10 minutes)

1. Open the [Google Cloud Console](https://console.cloud.google.com/), create a project
   (for example "SaveBite") and enable the **Gmail API** (APIs & Services → Library).
2. APIs & Services → **OAuth consent screen**: choose External, add your sending Gmail
   address under **Test users**. Testing mode is enough.
3. APIs & Services → **Credentials** → Create credentials → **OAuth client ID** →
   type **Web application**. Add `https://developers.google.com/oauthplayground` as an
   authorised redirect URI. Copy the **client ID** and **client secret**.
4. Open the [OAuth Playground](https://developers.google.com/oauthplayground). Click the
   gear icon, tick **Use your own OAuth credentials** and paste the client ID and secret.
5. In Step 1 enter the scope `https://www.googleapis.com/auth/gmail.send`, click
   **Authorize APIs** and sign in with the sending Gmail address.
6. In Step 2 click **Exchange authorization code for tokens** and copy the **refresh token**.
7. Put the four values in `server/.env` (and in Railway's variables for the deployed API):

   ```
   GMAIL_CLIENT_ID=...
   GMAIL_CLIENT_SECRET=...
   GMAIL_REFRESH_TOKEN=...
   GMAIL_SENDER=your.address@gmail.com
   ```

8. Restart the server and reserve something. The customer gets the confirmation and the
   partner gets the alert.

## Good to know

- While the OAuth consent screen is in **Testing**, Google expires refresh tokens after
  7 days. For a demo longer than that, publish the app (**In production**); the
  `gmail.send` scope needs no verification for a personal sender, you just see an
  "unverified app" warning once when authorising.
- Gmail limits personal accounts to about 500 emails a day, plenty for this project.
- Never commit `.env`. The refresh token can send mail as that Gmail account.
