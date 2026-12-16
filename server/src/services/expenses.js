import { Expense } from '../models/Expense.js'
import { Partner } from '../models/Partner.js'
import { HttpError } from '../utils/httpError.js'
import { toBDT } from '../utils/financialRules.js'
import { analyticsIdSchema, reportingRange } from '../validation/analytics.schemas.js'

function validId(id) {
  if (!analyticsIdSchema.safeParse(String(id)).success) throw new HttpError(400, 'Invalid record ID')
  return String(id)
}

// Only an admin can explicitly select another business, and only for reading.
async function expenseScope(actor, businessId) {
  if (!actor?._id) throw new HttpError(401, 'Please log in')
  if (actor.role === 'admin') {
    if (businessId === undefined) return { scope: 'platform' }
    const partner = await Partner.findById(validId(businessId)).select('_id')
    if (!partner) throw new HttpError(404, 'Business not found')
    return { scope: 'partner', partner: partner._id }
  }
  if (actor.role !== 'partner' || businessId !== undefined) throw new HttpError(403, 'Access denied')
  const partner = await Partner.findOne({ user: actor._id, approvalStatus: 'approved' }).select('_id')
  if (!partner) throw new HttpError(403, 'An approved business is required')
  return { scope: 'partner', partner: partner._id }
}

function expenseView(row) {
  return {
    id: row._id, category: row.category, amount: toBDT(row.amountPaisa),
    expenseDate: row.expenseDate, description: row.description, status: row.status,
    createdAt: row.createdAt, updatedAt: row.updatedAt,
    history: row.history.map(({ amountPaisa, ...entry }) => ({ ...entry, amount: toBDT(amountPaisa) })),
  }
}

// Input comes from the expense validation middleware, already converted to paisa.
export async function createExpense(actor, { category, amountPaisa, expenseDate, description }) {
  const scope = await expenseScope(actor)
  const expense = await Expense.create({
    ...scope, createdBy: actor._id, category, amountPaisa, expenseDate, description,
  })
  return expenseView(expense.toObject())
}

export async function updateExpense(actor, id, change) {
  const scope = await expenseScope(actor)
  const expense = await Expense.findOne({ ...scope, _id: validId(id) }).select('+history')
  if (!expense) throw new HttpError(404, 'Expense not found')
  if (expense.status !== 'active') throw new HttpError(409, 'Expense already voided')
  expense.recordChange(actor._id, change)
  try {
    await expense.save()
  } catch (error) {
    if (error.name === 'VersionError') throw new HttpError(409, 'Expense changed. Refresh before editing.')
    throw error
  }
  return expenseView(expense.toObject())
}

export async function listExpenses(actor, query, businessId) {
  const scope = await expenseScope(actor, businessId)
  const { start, end } = reportingRange(query)
  const rows = await Expense.find({ ...scope, expenseDate: { $gte: start, $lt: end } })
    .select('+history').sort({ expenseDate: -1, createdAt: -1 }).lean()
  const total = rows.reduce((sum, row) => row.status === 'active' ? sum + row.amountPaisa : sum, 0)
  return { expenses: rows.map(expenseView), total: toBDT(total) }
}

export async function expenseBreakdown(actor, query, businessId) {
  const scope = await expenseScope(actor, businessId)
  const { start, end, period } = reportingRange(query)
  return Expense.aggregate([
    { $match: { ...scope, status: 'active', expenseDate: { $gte: start, $lt: end } } },
    { $group: {
      _id: { $dateToString: {
        date: '$expenseDate', timezone: 'Asia/Dhaka', format: period === 'year' ? '%Y-%m' : '%Y-%m-%d',
      } },
      amountPaisa: { $sum: '$amountPaisa' },
    } },
  ])
}
