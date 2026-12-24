//Search and Filter FE (SK)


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

// Query string for GET /api/listings. Blank filters are left out.include new filter request
export function buildSearchQuery(filters, nearby = null) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    const text = String(value).trim()
    if (text !== '') params.set(key, text)
  }
  if (nearby?.enabled && nearby.location) {
    params.set('nearLat', String(nearby.location.lat))
    params.set('nearLng', String(nearby.location.lng))
    params.set('radiusKm', String(nearby.radiusKm))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

// M2.4 dietary needs. Keep the allergen values in sync with ALLERGENS in server/src/models/Listing.js.
export const ALLERGENS = [
  { value: 'nuts', label: 'Nuts' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'gluten', label: 'Gluten' },
  { value: 'eggs', label: 'Eggs' },
  { value: 'seafood', label: 'Seafood' },
]

export function allergenLabels(values) {
  return ALLERGENS.filter((a) => values.includes(a.value)).map((a) => a.label.toLowerCase())
}

// The customer's saved allergens that this listing contains.
export function allergenConflicts(listing, prefs) {
  const saved = prefs?.allergens || []
  return (listing.allergens || []).filter((a) => saved.includes(a))
}

// True when the customer saved at least one need and the listing meets all of them.
export function matchesNeeds(listing, prefs) {
  if (!prefs || (!prefs.vegetarian && !prefs.halal && !prefs.allergens?.length)) return false
  if (prefs.vegetarian && listing.dietType !== 'veg') return false
  if (prefs.halal && !listing.halal) return false
  return allergenConflicts(listing, prefs).length === 0
}

// Toggles one value in a list, keeping the list's order stable.
export function toggleValue(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}
