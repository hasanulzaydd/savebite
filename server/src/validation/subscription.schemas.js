import { z } from 'zod'

export const createSubscriptionSchema = z.object({
  billingCycle: z.enum(['monthly', 'yearly']),
}).strict()

export const executeSubscriptionPaymentSchema = z.object({
  status: z.enum(['success', 'cancel', 'failure', 'check']).default('check'),
  paymentId: z.string().trim().min(1).max(200),
}).strict()
export const bkashCallbackSchema = z.object({
  paymentID: z.string().trim().min(1).max(200),
  status: z.enum(['success', 'cancel', 'failure']),
})
