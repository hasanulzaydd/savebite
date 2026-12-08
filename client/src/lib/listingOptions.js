// Food categories, diet types and pickup-time presets for M1.2 (search & filter).
// Keep the values in sync with server/src/models/Listing.js and server/src/utils/listingSearch.js.

export const LISTING_CATEGORIES = [
  { value: 'bakery', label: 'Bakery' },
  { value: 'meals', label: 'Meals' },
  { value: 'snacks', label: 'Snacks' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'other', label: 'Other' },
]

export const DIET_TYPES = [
  { value: 'veg', label: 'Veg' },
  { value: 'non-veg', label: 'Non-veg' },
]

export const PICKUP_TIMES = [
  { value: 'morning', label: 'Morning (6 am–12 pm)' },
  { value: 'afternoon', label: 'Afternoon (12–5 pm)' },
  { value: 'evening', label: 'Evening (5–10 pm)' },
]

export const EMPTY_FILTERS = { q: '', area: '', category: '', diet: '', pickupTime: '', minPrice: '', maxPrice: '' }

export function categoryLabel(value) {
  return LISTING_CATEGORIES.find((category) => category.value === value)?.label || 'Other'
}

export function activeFilterCount(filters) {
  return Object.values(filters).filter((value) => String(value).trim() !== '').length
}

// Returns an error message when the price range is impossible, otherwise ''.
export function priceRangeError({ minPrice, maxPrice }) {
  if (minPrice === '' || maxPrice === '') return ''
  return Number(minPrice) > Number(maxPrice) ? 'Maximum price must be at least the minimum price' : ''
}

// Query string for GET /api/listings. Blank filters are left out.
export function buildSearchQuery(filters) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    const text = String(value).trim()
    if (text !== '') params.set(key, text)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}
