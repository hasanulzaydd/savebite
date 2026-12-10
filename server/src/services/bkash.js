import { randomUUID } from 'node:crypto'

function ensureSimulationEnabled() {
  if (
    process.env.BKASH_MODE !== 'simulation' ||
    process.env.NODE_ENV === 'production'
  ) {
    throw new Error('Simulated bKash payments are disabled')
  }
}

export function createBkashPayment(amount) {
  ensureSimulationEnabled()

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Invalid payment amount')
  }

  return {
    paymentId: `SIM-PAY-${randomUUID()}`,
    amount,
    currency: 'BDT',
    status: 'pending',
  }
}

export function executeBkashPayment(payment) {
  ensureSimulationEnabled()

  if (
    !payment ||
    payment.status !== 'pending' ||
    !payment.paymentId?.startsWith('SIM-PAY-')
  ) {
    throw new Error('Invalid or already processed payment')
  }

  return {
    paymentId: payment.paymentId,
    transactionId: `SIM-TRX-${randomUUID()}`,
    amount: payment.amount,
    currency: 'BDT',
    status: 'successful',
    paidAt: new Date(),
  }
}