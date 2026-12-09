import { z } from 'zod'

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().min(1, 'Write a short review').max(500, 'Reviews must be 500 characters or fewer'),
})

export const partnerOrderStatusSchema = z.object({
  status: z.enum([
    'confirmed',
    'completed',
    'rejected',
    'noShow',
  ]),
  pickupCode: z.string().regex(
    /^\d{6}$/,
    'Pickup code must contain exactly 6 digits'
  ).optional(),
}).refine(
  (data) => data.status !== 'completed' || !!data.pickupCode,
  {
    message: 'Pickup code is required to complete an order',
    path: ['pickupCode'],
  }
)

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(200, 'Cancellation reason must be 200 characters or fewer').optional().default(''),
})

export const rewardConversionSchema = z.object({
  points: z.number().int().min(1).max(1000000),
})
