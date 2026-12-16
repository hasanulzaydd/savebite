import { z } from 'zod'
import { HttpError } from '../utils/httpError.js'
import { analyticsQuerySchema } from './listing.schemas.js'
import { reportDateRange } from '../utils/listingRules.js'

// Reuse the existing month/year rules and Dhaka calendar boundaries.
export const analyticsPeriodSchema = analyticsQuerySchema.strict()
export const analyticsIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid record ID')
export const analyticsParamsSchema = z.object({ id: analyticsIdSchema }).strict()

export function reportingRange(query) {
  const result = analyticsPeriodSchema.safeParse(query)
  if (!result.success) throw new HttpError(400, 'Choose a valid reporting month or year')
  const { period, date } = result.data
  const { start, end } = reportDateRange(period, date)
  return { period, date, start, end }
}
