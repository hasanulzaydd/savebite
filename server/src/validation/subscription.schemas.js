import { z } from 'zod'

export const createSubscriptionSchema = z.object({
  billingCycle: z.enum(['monthly', 'yearly']),
}).strict()

export const executeSubscriptionPaymentSchema = z.object({
  paymentId: z.string().trim().min(1).max(200),
}).strict()