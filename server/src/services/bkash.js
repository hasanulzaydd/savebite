
function getConfig() {
  if (process.env.BKASH_MODE !== 'sandbox') {
    throw new Error('bKash Sandbox is not enabled')
  }

  const config = {
    baseUrl: process.env.BKASH_BASE_URL,
    username: process.env.BKASH_USERNAME,
    password: process.env.BKASH_PASSWORD,
    appKey: process.env.BKASH_APP_KEY,
    appSecret: process.env.BKASH_APP_SECRET,
    callbackUrl: process.env.BKASH_CALLBACK_URL,
  }

  if (Object.values(config).some(value => !value)) {
    throw new Error('Missing bKash Sandbox configuration')
  }

  if (
    config.baseUrl !==
    'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
  ) {
    throw new Error('Invalid bKash Sandbox URL')
  }

  return config
}

// Send a request to the official bKash Sandbox API
async function bkashRequest(endpoint, body, headers = {}) {
  const config = getConfig()

  const response = await fetch(`${config.baseUrl}${endpoint}`, {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  })

  if (!response.ok) {
    throw new Error(`bKash API request failed: ${response.status}`)
  }

  return response.json()
}

// Authenticate with bKash
export async function grantBkashToken() {
  const config = getConfig()

  const data = await bkashRequest(
    '/token/grant',
    {
      app_key: config.appKey,
      app_secret: config.appSecret,
    },
    {
      username: config.username,
      password: config.password,
    },
  )

  if (data.statusCode !== '0000' || !data.id_token) {
    throw new Error('bKash authentication failed')
  }

  return data.id_token
}

// Create a payment through bKash
export async function createBkashPayment(amount, invoiceNumber) {
  const config = getConfig()

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Invalid payment amount')
  }

  if (!invoiceNumber) {
    throw new Error('Invoice number is required')
  }

  const token = await grantBkashToken()

  const data = await bkashRequest(
    '/create',
    {
      mode: '0011',
      payerReference: invoiceNumber,
      callbackURL: config.callbackUrl,
      amount: amount.toFixed(2),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: invoiceNumber,
    },
    {
      Authorization: token,
      'X-App-Key': config.appKey,
    },
  )

  if (
    data.statusCode !== '0000' ||
    !data.paymentID ||
    !data.bkashURL
  ) {
    throw new Error('Unable to create bKash payment')
  }

  return {
    paymentId: data.paymentID,
    checkoutUrl: sandboxCheckoutUrl(data.bkashURL),
    amount,
    currency: 'BDT',
    status: 'pending',
  }
}

// Execute a payment after checkout
export async function executeBkashPayment(paymentId) {
  const config = getConfig()
  const token = await grantBkashToken()

  return bkashRequest(
    '/execute',
    {
      paymentID: paymentId,
    },
    {
      Authorization: token,
      'X-App-Key': config.appKey,
    },
  )
}

// Query payment status directly from bKash
export async function queryBkashPayment(paymentId) {
  const config = getConfig()
  const token = await grantBkashToken()

  return bkashRequest(
    '/payment/status',
    {
      paymentID: paymentId,
    },
    {
      Authorization: token,
      'X-App-Key': config.appKey,
    },
  )
}

function sandboxCheckoutUrl(value) {
  const url = new URL(value)
  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'sandbox.payment.bkash.com' ||
    url.username || url.password || url.port
  ) {
    throw new Error('Invalid bKash Sandbox checkout URL')
  }
  return url.href
}

// A browser redirect alone cannot prove that money was received.
export async function verifyBkashPayment(payment, { queryOnly = false } = {}) {
  if (!payment.paymentId || !payment.invoiceNumber) {
    throw new Error('Missing payment reference')
  }

  let data
  if (!queryOnly) {
    try {
      data = await executeBkashPayment(payment.paymentId)
    } catch {
      // A timeout can happen after bKash has completed the sale.
    }
  }
  if (
    data?.statusCode !== '0000' ||
    data.transactionStatus !== 'Completed' ||
    !(data.merchantInvoiceNumber ?? data.merchantInvoice)
  ) {
    data = await queryBkashPayment(payment.paymentId)
  }

  if (
    data?.statusCode !== '0000' ||
    data.transactionStatus !== 'Completed' ||
    data.paymentID !== payment.paymentId ||
    (data.merchantInvoiceNumber ?? data.merchantInvoice) !== payment.invoiceNumber ||
    data.currency !== 'BDT' || payment.currency !== 'BDT' ||
    !/^\d+(\.\d{1,2})?$/.test(String(data.amount)) ||
    Number(data.amount) !== payment.amount ||
    typeof data.trxID !== 'string' || !data.trxID.trim()
  ) {
    throw new Error('Unable to verify bKash payment')
  }

  return { transactionId: data.trxID.trim(), paidAt: new Date() }
}
