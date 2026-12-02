import { z } from 'zod'

function number(label, min, max, { integer = false } = {}) {
  // The form sends null for an empty field; a missing key arrives as undefined.
  let n = z.number({
    error: (issue) => (issue.input == null ? `${label} is required` : `${label} must be a number`),
  })
  if (integer) n = n.int(`${label} must be a whole number`)
  return n.min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`)
}

export const settingsSchema = z.object({
  minDiscountPercent: number('Minimum discount', 0, 90, { integer: true }),
  maxQuantityPerOrder: number('Quantity limit', 1, 20, { integer: true }),
  serviceFeeFree: number('Service fee', 0, 500),
  plusPriceMonthly: number('Monthly price', 1, 10000),
  plusPriceYearly: number('Yearly price', 1, 100000),
  co2PerMealKg: number('CO₂ factor', 0, 100),
  rewardTakaPer100Points: number('Reward rate', 0, 1000),
})
