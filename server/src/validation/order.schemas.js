import { z } from 'zod'

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  review: z.string().trim().min(1, 'Write a short review').max(500, 'Reviews must be 500 characters or fewer'),
})

export const partnerOrderStatusSchema = z.object({
  status: z.enum(['confirmed', 'completed', 'rejected']),
})

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(200, 'Cancellation reason must be 200 characters or fewer').optional().default(''),
})

export const redeemRewardsSchema = z.object({
  points: z.number({ message: 'Enter the points to convert' }).int('Points must be a whole number').min(1).max(1000000),
})
