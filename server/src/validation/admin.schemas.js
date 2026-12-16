import { z } from 'zod'
import { hasPaisaPrecision } from '../utils/financialRules.js'

function number(label, min, max, { integer = false } = {}) {
  // The form sends null for an empty field; a missing key arrives as undefined.
  let n = z.number({
    error: (issue) => (issue.input == null ? `${label} is required` : `${label} must be a number`),
  })
  if (integer) n = n.int(`${label} must be a whole number`)
  return n.min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`)
}

function money(label, min, max) {
  return number(label, min, max).refine(hasPaisaPrecision, label + ' must have at most two decimal places')
}

export const settingsSchema = z.object({
  minDiscountPercent: number('Minimum discount', 0, 90, { integer: true }),
  maxQuantityPerOrder: number('Quantity limit', 1, 20, { integer: true }),
  serviceFeeFree: money('Service fee', 0, 500),
  plusPriceMonthly: money('Monthly price', 1, 10000),
  plusPriceYearly: money('Yearly price', 1, 100000),
  co2PerMealKg: number('CO₂ factor', 0, 100),
  rewardTakaPer100Points: money('Reward rate', 0, 1000),
  fraudNoShowLimit: number('No-show limit', 1, 50, { integer: true }),
  fraudCancellationLimit: number('Cancellation limit', 1, 50, { integer: true }),
})

// M3.4: blocking, unblocking or dismissing a flag needs a short reason for the record
export const reviewNoteSchema = z.object({
  note: z.string({ error: 'Add a short reason' }).trim().min(1, 'Add a short reason').max(500, 'Keep the reason under 500 characters'),
})
