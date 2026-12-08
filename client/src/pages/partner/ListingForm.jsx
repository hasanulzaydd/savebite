import { useState } from 'react'
import { Button, Checkbox, Chip, Field, Alert } from '../../components/ui'
import { api } from '../../lib/api'
import { ALLERGENS, DIET_TYPES, LISTING_CATEGORIES, toggleValue } from '../../lib/listingOptions'

function dhakaDate(value) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]))
  return `${values.year}-${values.month}-${values.day}`
}

function initialValues(listing) {
  if (listing) {
    return {
      itemName: listing.itemName,
      photoUrl: listing.photoUrl,
      category: listing.category || 'other',
      dietType: listing.dietType || 'non-veg',
      allergens: listing.allergens || [],
      halal: Boolean(listing.halal),
      quantity: String(listing.quantity),
      originalPrice: String(listing.originalPrice),
      discountPercent: String(listing.discountPercent),
      expiryDate: listing.expiryDate ? dhakaDate(listing.expiryDate) : dhakaDate(listing.pickupEnd),
      maxCustomersPerSlot: String(listing.maxCustomersPerSlot),
    }
  }

  return {
    itemName: '',
    photoUrl: '',
    category: '',
    dietType: '',
    allergens: [],
    halal: false,
    quantity: '1',
    originalPrice: '',
    discountPercent: '20',
    expiryDate: dhakaDate(Date.now() + 60 * 60 * 1000),
    maxCustomersPerSlot: '4',
  }
}

export default function ListingForm({ listing, minimumDiscountPercent, onSaved, onCancel }) {
  const [values, setValues] = useState(() => initialValues(listing))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  function onChange(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function onSubmit(event) {
    event.preventDefault()
    setErrors({})
    setFormError('')
    setSaving(true)

    try {
      const body = {
        ...values,
        quantity: Number(values.quantity),
        originalPrice: Number(values.originalPrice),
        discountPercent: Number(values.discountPercent),
        maxCustomersPerSlot: Number(values.maxCustomersPerSlot),
      }
      const path = listing ? `/api/partner/listings/${listing.id}` : '/api/partner/listings'
      const result = await api(path, { method: listing ? 'PUT' : 'POST', body })
      onSaved(result.listing)
    } catch (error) {
      setFormError(error.message)
      setErrors(error.fields || {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <h2 className="text-title">{listing ? 'Edit listing' : 'Create a listing'}:</h2>
      <Alert>{formError}</Alert>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="itemName" label="Food item" value={values.itemName} onChange={onChange} error={errors.itemName} required />
        <Field id="photoUrl" label="Photo URL" type="url" value={values.photoUrl} onChange={onChange} error={errors.photoUrl} required />
        <Field id="category" label="Food category" as="select" value={values.category} onChange={onChange} error={errors.category} required>
          <option value="" disabled>Select a category</option>
          {LISTING_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>{category.label}</option>
          ))}
        </Field>
        <Field id="dietType" label="Veg or non-veg" as="select" value={values.dietType} onChange={onChange} error={errors.dietType} required>
          <option value="" disabled>Select one</option>
          {DIET_TYPES.map((diet) => <option key={diet.value} value={diet.value}>{diet.label}</option>)}
        </Field>
        <Field id="quantity" label="Available units" type="number" min="1" max="1000" step="1" value={values.quantity} onChange={onChange} error={errors.quantity} required />
        <Field id="originalPrice" label="Original price (৳)" type="number" min="0.01" step="0.01" value={values.originalPrice} onChange={onChange} error={errors.originalPrice} required />
        <Field
          id="discountPercent"
          label="Discount (%)"
          type="number"
          min={minimumDiscountPercent}
          max="99"
          step="1"
          value={values.discountPercent}
          onChange={onChange}
          error={errors.discountPercent}
          hint={`At least ${minimumDiscountPercent}%`}
          required
        />
        <Field
          id="expiryDate"
          label="Food expiration date"
          type="date"
          value={values.expiryDate}
          onChange={onChange}
          error={errors.expiryDate}
          hint="Pickup starts when posted and offers 30-minute slots during your opening hours through this date."
          required
        />
        <Field
          id="maxCustomersPerSlot"
          label="Customers per 30-minute slot"
          type="number"
          min="1"
          max="100"
          step="1"
          value={values.maxCustomersPerSlot}
          onChange={onChange}
          error={errors.maxCustomersPerSlot}
          hint="Capacity is shared by this shop's items at the same pickup time."
          required
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-small font-medium text-ink">Contains allergens</legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((allergen) => (
            <Chip
              key={allergen.value}
              active={values.allergens.includes(allergen.value)}
              aria-pressed={values.allergens.includes(allergen.value)}
              onClick={() => setValues((current) => ({ ...current, allergens: toggleValue(current.allergens, allergen.value) }))}
            >
              {allergen.label}
            </Chip>
          ))}
        </div>
        <p className="text-small text-muted">Customers who saved one of these see a warning before reserving.</p>
      </fieldset>
      <Checkbox checked={values.halal} onChange={(event) => setValues((current) => ({ ...current, halal: event.target.checked }))}>
        This food is halal
      </Checkbox>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={saving}>{listing ? 'Save listing' : 'Create listing'}</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
