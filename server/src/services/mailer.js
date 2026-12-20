//Email-bell BE (SK)



import nodemailer from 'nodemailer'
import MailComposer from 'nodemailer/lib/mail-composer/index.js'

const GMAIL_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
const REQUEST_TIMEOUT_MS = 15000

let cachedToken = { value: null, expiresAt: 0 }

// 'gmail' when the Gmail API credentials are set, else 'smtp' when SMTP is set,
// else 'simulated' (the email is only saved in the customer's SaveBite inbox).
export function getMailProvider(env = process.env) {
  if (env.GMAIL_CLIENT_ID && env.GMAIL_CLIENT_SECRET && env.GMAIL_REFRESH_TOKEN && env.GMAIL_SENDER) return 'gmail'
  if (env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS) return 'smtp'
  return 'simulated'
}

export function getSenderAddress(env = process.env) {
  const provider = getMailProvider(env)
  if (provider === 'gmail') return env.GMAIL_FROM || `SaveBite <${env.GMAIL_SENDER}>`
  if (provider === 'smtp') return env.SMTP_FROM || env.SMTP_USER
  return 'SaveBite <no-reply@savebite.local>'
}

export function resetGmailTokenCache() {
  cachedToken = { value: null, expiresAt: 0 }
}

async function getGmailAccessToken(env, { forceRefresh = false } = {}) {
  if (!forceRefresh && cachedToken.value && Date.now() < cachedToken.expiresAt) return cachedToken.value
  const response = await fetch(GMAIL_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GMAIL_CLIENT_ID,
      client_secret: env.GMAIL_CLIENT_SECRET,
      refresh_token: env.GMAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.access_token) {
    throw new Error(`Gmail authorisation failed (${data.error || response.status})`)
  }
  // Refresh a minute early so a token never expires mid-request.
  cachedToken = { value: data.access_token, expiresAt: Date.now() + Math.max((data.expires_in || 3600) - 60, 30) * 1000 }
  return cachedToken.value
}

function buildRawMessage(message) {
  return new Promise((resolve, reject) => {
    new MailComposer(message).compile().build((error, buffer) => {
      if (error) reject(error)
      else resolve(buffer.toString('base64url'))
    })
  })
}

async function sendViaGmail({ from, to, subject, text, html }, env) {
  const raw = await buildRawMessage({ from, to, subject, text, html })
  const post = async (token) => fetch(GMAIL_SEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  let response = await post(await getGmailAccessToken(env))
  if (response.status === 401) response = await post(await getGmailAccessToken(env, { forceRefresh: true }))
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(`Gmail API rejected the email (${data.error?.status || response.status})`)
  }
}

async function sendViaSmtp({ from, to, subject, text, html }, env) {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT),
    secure: Number(env.SMTP_PORT) === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })
  const info = await transporter.sendMail({ from, to, subject, text, ...(html && { html }) })
  if (!info.accepted?.length) throw new Error('Email was not accepted')
}

// Sends one email with the configured provider. Resolves { delivery: 'sent' | 'simulated', from }.
// With no provider configured nothing leaves the server and delivery is 'simulated';
// the caller saves the message so it still shows in the customer's inbox.
export async function sendMail({ to, subject, text, html }, env = process.env) {
  const provider = getMailProvider(env)
  const from = getSenderAddress(env)
  if (provider === 'gmail') await sendViaGmail({ from, to, subject, text, html }, env)
  else if (provider === 'smtp') await sendViaSmtp({ from, to, subject, text, html }, env)
  else return { delivery: 'simulated', from }
  return { delivery: 'sent', from }
}
