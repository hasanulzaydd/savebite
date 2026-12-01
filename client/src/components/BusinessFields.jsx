import { Field } from './ui'
import { BUSINESS_TYPES, DHAKA_AREAS } from '../lib/validators'

// Business details used in partner registration and when resubmitting a rejected application.
export function BusinessInfoFields({ values, errors, onChange }) {
  return (
    <>
      <Field id="businessName" label="Business name" value={values.businessName} onChange={onChange} error={errors.businessName} placeholder="e.g. Karim Bakery" />
      <Field id="businessType" label="Business type" as="select" value={values.businessType} onChange={onChange} error={errors.businessType}>
        <option value="">Choose one…</option>
        {BUSINESS_TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </Field>
      <Field id="address" label="Business address" as="textarea" rows={2} value={values.address} onChange={onChange} error={errors.address} placeholder="House, road, area, city" />
      <Field id="area" label="Area" list="area-options" value={values.area} onChange={onChange} error={errors.area} hint="Customers search by area" placeholder="e.g. Dhanmondi" />
      <datalist id="area-options">
        {DHAKA_AREAS.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </>
  )
}

export function LicenceField({ values, errors, onChange }) {
  return (
    <Field
      id="tradeLicenseNumber"
      label="Trade licence number"
      value={values.tradeLicenseNumber}
      onChange={onChange}
      error={errors.tradeLicenseNumber}
      hint="As printed on your trade licence. Our admin team checks it before approval."
      placeholder="e.g. TRAD/DNCC/012345/2026"
      autoComplete="off"
    />
  )
}
