import test from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { Expense } from '../src/models/Expense.js'
import { partnerExpenseSchemas as partner, platformExpenseSchemas as platform } from '../src/validation/expense.schemas.js'
import { createExpense, listExpenses } from '../src/services/expenses.js'

const id = () => new mongoose.Types.ObjectId()
const input = { amount: 1500.75, expenseDate: '2024-02-29', category: 'ingredients', description: '  Flour  ' }

test('expense dates use Dhaka midnight and currency is stored as integer paisa', () => {
  const data = partner.create.parse(input)
  assert.equal(data.expenseDate.toISOString(), '2024-02-28T18:00:00.000Z')
  assert.equal(data.amountPaisa, 150075)
  assert.equal(data.description, 'Flour')
  assert.ok(!('amount' in data))
})

test('reject invalid amounts, dates, descriptions and forged ownership or history', () => {
  for (const patch of [
    { amount: 0 }, { amount: -1 }, { amount: 0.001 }, { amount: Infinity },
    { expenseDate: '2025-02-29' }, { expenseDate: '2999-01-01' }, { description: ' ' },
    { amountPaisa: 1 }, { scope: 'platform' }, { partner: id() }, { createdBy: id() },
    { history: [] }, { status: 'voided' },
  ]) assert.equal(partner.create.safeParse({ ...input, ...patch }).success, false)
})

test('platform and partner categories and ownership are separate', async () => {
  assert.equal(platform.create.safeParse(input).success, false)
  assert.equal(partner.create.safeParse({ ...input, category: 'hosting' }).success, false)
  const fields = platform.create.parse({ ...input, category: 'hosting' })
  const platformRow = { ...fields, scope: 'platform', createdBy: id() }
  await new Expense(platformRow).validate()
  await assert.rejects(new Expense({ ...platformRow, partner: id() }).validate())
  await assert.rejects(new Expense({ ...partner.create.parse(input), scope: 'partner', createdBy: id() }).validate())
})

test('unauthenticated users and customers cannot record expenses or inspect another business', async () => {
  await assert.rejects(createExpense(null, input), { status: 401 })
  await assert.rejects(createExpense({ role: 'customer', _id: id() }, input), { status: 403 })
  await assert.rejects(listExpenses({ role: 'partner', _id: id() }, {}, id()), { status: 403 })
})

test('corrections require a field and reason, voiding cannot alter financial fields', () => {
  for (const change of [
    { action: 'correct', reason: 'No change' }, { action: 'correct', amount: 5, reason: ' ' },
    { action: 'correct', category: 'hosting', reason: 'Incorrect scope' },
    { action: 'void', amount: 1, reason: 'Duplicate' }, { action: 'void' },
  ]) assert.equal(partner.update.safeParse(change).success, false)
})

test('correction and voiding preserve previous values, reasons and actor identity', async () => {
  const owner = id()
  const expense = new Expense({ ...partner.create.parse(input), scope: 'partner', createdBy: owner, partner: id() })
  expense.recordChange(owner, partner.update.parse({ action: 'correct', amount: 12.50, reason: 'Typo' }))
  expense.recordChange(owner, partner.update.parse({ action: 'void', reason: 'Duplicate' }))
  await expense.validate()
  assert.equal(expense.status, 'voided')
  assert.deepEqual(expense.history.map(change => change.amountPaisa), [150075, 1250])
  assert.deepEqual(expense.history.map(change => change.reason), ['Typo', 'Duplicate'])
  assert.ok(expense.history.every(change => change.changedBy.equals(owner)))
  assert.throws(() => expense.recordChange(owner, { action: 'correct' }), /voided/)
})
