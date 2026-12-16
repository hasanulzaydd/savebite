import { createExpense, listExpenses, updateExpense } from '../services/expenses.js'

// The authenticated role determines whether these are platform or business expenses.
export async function getExpenses(req, res) {
  res.json(await listExpenses(req.user, req.validatedQuery))
}

// The admin can inspect a business's expenses without gaining write access.
export async function getBusinessExpenses(req, res) {
  res.json(await listExpenses(req.user, req.validatedQuery, req.params.id))
}

export async function addExpense(req, res) {
  const expense = await createExpense(req.user, req.body)
  res.status(201).json({ expense })
}

export async function changeExpense(req, res) {
  const expense = await updateExpense(req.user, req.params.id, req.body)
  res.json({ expense })
}
