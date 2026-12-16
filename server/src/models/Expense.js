import mongoose from 'mongoose'

export const EXPENSE_CATEGORIES = {
  partner: ['ingredients', 'packaging', 'utilities', 'wages', 'rent', 'transport', 'other'],
  platform: ['hosting', 'database', 'domain', 'marketing', 'paymentProcessing', 'maintenance', 'other'],
}

const reference = mongoose.Schema.Types.ObjectId
const expenseFields = {
  category: { type: String, required: true, enum: [...new Set(Object.values(EXPENSE_CATEGORIES).flat())] },
  amountPaisa: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  expenseDate: { type: Date, required: true, validate: date => date.getTime() <= Date.now() },
  description: { type: String, trim: true, required: true, maxlength: 500 },
}

// Keep the previous values so the original entry can be reconstructed.
const changeSchema = new mongoose.Schema({
  ...expenseFields,
  action: { type: String, enum: ['correct', 'void'], required: true },
  reason: { type: String, trim: true, required: true, maxlength: 500 },
  changedBy: { type: reference, ref: 'User', required: true },
  changedAt: { type: Date, default: Date.now, required: true },
}, { _id: false })

const expenseSchema = new mongoose.Schema({
  ...expenseFields,
  scope: { type: String, enum: ['partner', 'platform'], required: true, immutable: true },
  partner: { type: reference, ref: 'Partner', immutable: true, required() { return this.scope === 'partner' } },
  createdBy: { type: reference, ref: 'User', required: true, immutable: true },
  status: { type: String, enum: ['active', 'voided'], default: 'active', required: true },
  history: { type: [changeSchema], default: [], select: false },
}, { timestamps: true, optimisticConcurrency: true })

expenseSchema.pre('validate', function () {
  if (this.scope === 'platform' && this.partner != null) {
    this.invalidate('partner', 'A platform expense cannot belong to a partner')
  }
  if (!Object.hasOwn(EXPENSE_CATEGORIES, this.scope) || !EXPENSE_CATEGORIES[this.scope].includes(this.category)) {
    this.invalidate('category', 'Choose a category for this expense type')
  }
})

// The service must authorize the actor and load the document with +history before editing.
expenseSchema.methods.recordChange = function (actorId, change) {
  if (!this.isSelected('history')) throw new Error('Load expense history before editing')
  if (this.status !== 'active') throw new Error('A voided expense cannot be changed')
  const { category, amountPaisa, expenseDate, description } = this
  const { action, reason } = change
  if (!['correct', 'void'].includes(action)) throw new Error('Invalid expense action')
  this.history.push({ category, amountPaisa, expenseDate, description, action, reason, changedBy: actorId })
  if (action === 'void') {
    this.status = 'voided'
  } else {
    for (const key of ['category', 'amountPaisa', 'expenseDate', 'description']) {
      if (change[key] !== undefined) this[key] = change[key]
    }
  }
}

expenseSchema.index({ scope: 1, partner: 1, status: 1, expenseDate: -1 })
export const Expense = mongoose.model('Expense', expenseSchema)
