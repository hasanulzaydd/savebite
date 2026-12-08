// Client-side checks that mirror the server's zod rules, so users see errors before submitting.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalisePhone(v) {
  return v.replace(/[\s-]/g, '').replace(/^\+?880/, '0')
}

export const rules = {
  name: (v) => (v.trim().length < 2 ? 'Name must be at least 2 characters' : ''),
  email: (v) => (!EMAIL.test(v.trim()) ? 'Enter a valid email' : ''),
  phone: (v) => (!/^01[3-9]\d{8}$/.test(normalisePhone(v.trim())) ? 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)' : ''),
  password: (v) => (v.length < 8 ? 'Password must be at least 8 characters' : ''),
  businessName: (v) => (v.trim().length < 2 ? 'Business name is required' : ''),
  businessType: (v) => (!v ? 'Choose a business type' : ''),
  address: (v) => (v.trim().length < 5 ? 'Address is required' : ''),
  area: (v) => (v.trim().length < 2 ? 'Area is required' : ''),
  tradeLicenseNumber: (v) =>
    !/^[A-Z0-9/-]{5,30}$/.test(v.trim().toUpperCase()) ? 'Trade licence number should be 5–30 letters, digits, / or -' : '',
}

// Returns { field: message } for every listed field that fails.
export function check(values, fields) {
  const errors = {}
  for (const f of fields) {
    const msg = rules[f]?.(values[f] ?? '')
    if (msg) errors[f] = msg
  }
  return errors
}

export const BUSINESS_TYPES = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'cafe', label: 'Café' },
  { value: 'supershop', label: 'Supershop' },
  { value: 'catering', label: 'Catering service' },
  { value: 'other', label: 'Other' },
]

export const DHAKA_AREAS = [
  'Banani', 'Bashundhara', 'Dhanmondi', 'Gulshan', 'Mirpur', 'Mohakhali', 'Mohammadpur',
  'Motijheel', 'Old Dhaka', 'Rampura', 'Tejgaon', 'Uttara', 'Badda', 'Farmgate', 'Khilgaon',
]
