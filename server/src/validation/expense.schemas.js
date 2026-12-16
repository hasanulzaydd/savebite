import { z } from 'zod'
import { EXPENSE_CATEGORIES } from '../models/Expense.js'
import { toPaisa } from '../utils/financialRules.js'

const note = z.string().trim().min(1).max(500)
const amount = z.number().positive().transform((value, ctx) => {
  try {
    return toPaisa(value)
  } catch {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid BDT amount with at most two decimal places' })
    return z.NEVER
  }
})

// A calendar date is stored at midnight in Dhaka, matching reportDateRange.
const expenseDate = z.iso.date()
  .transform(value => new Date(value + 'T00:00:00+06:00'))
  .refine(date => date.getTime() <= Date.now(), 'Expense date cannot be in the future')

function normalize({ amount, ...fields }) {
  return amount === undefined ? fields : { ...fields, amountPaisa: amount }
}

// The route selects the scope. Clients cannot supply ownership or audit fields.
function expenseSchemas(scope) {
  const fields = z.object({
    category: z.enum(EXPENSE_CATEGORIES[scope]),
    amount,
    expenseDate,
    description: note,
  }).strict()

  const correction = fields.partial().extend({ action: z.literal('correct'), reason: note })
  const voidExpense = z.object({ action: z.literal('void'), reason: note }).strict()
  return {
    create: fields.transform(normalize),
    update: z.discriminatedUnion('action', [correction, voidExpense])
      .refine(change => change.action === 'void' ||
        Object.keys(fields.shape).some(key => change[key] !== undefined), 'Specify a field to correct')
      .transform(normalize),
  }
}

export const partnerExpenseSchemas = expenseSchemas('partner')
export const platformExpenseSchemas = expenseSchemas('platform')
