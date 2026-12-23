//Search and Filter FE (SK)
import { Button, Chip, Field, SearchField } from './ui' //reusable screen element
import { DIET_TYPES, LISTING_CATEGORIES, PICKUP_TIMES, activeFilterCount, priceRangeError } from '../lib/listingOptions'  //helper func of filter

// Controlled filter bar for the customer search page. The parent owns `filters` and refetches when they change. Filter bar components
export default function ListingFilters({ filters, areas = [], onChange, onClear, nearbyActive = false }) {
  const activeCount = activeFilterCount(filters) + Number(nearbyActive)
  const priceError = priceRangeError(filters)
  const set = (name) => (event) => onChange({ [name]: event.target.value })


  return (
    <section aria-label="Search filters" className="space-y-4"> //food search box
      <SearchField
        id="q"
        label="Search food"
        placeholder="Search by food name"
        value={filters.q}
        onChange={set('q')}
        maxLength={80}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="area" label="Area" as="select" value={filters.area} onChange={set('area')}>
          <option value="">All areas</option>
          {areas.map((area) => <option key={area} value={area}>{area}</option>)}
        </Field>
        <Field id="category" label="Food category" as="select" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {LISTING_CATEGORIES.map((category) => (
            <option key={category.value} value={category.value}>{category.label}</option>
          ))}
        </Field>
        <Field id="pickupTime" label="Pickup time" as="select" value={filters.pickupTime} onChange={set('pickupTime')}>
          <option value="">Any time</option>
          {PICKUP_TIMES.map((time) => <option key={time.value} value={time.value}>{time.label}</option>)}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="minPrice" label="Min price (৳)" type="number" min="0" step="1" inputMode="numeric" value={filters.minPrice} onChange={set('minPrice')} />
          <Field id="maxPrice" label="Max price (৳)" type="number" min="0" step="1" inputMode="numeric" value={filters.maxPrice} onChange={set('maxPrice')} error={priceError} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Veg or non-veg">
        <span className="text-small font-medium text-ink">Diet:</span>
        <Chip active={filters.diet === ''} aria-pressed={filters.diet === ''} onClick={() => onChange({ diet: '' })}>Any</Chip>
        {DIET_TYPES.map((diet) => (
          <Chip
            key={diet.value}
            active={filters.diet === diet.value}
            aria-pressed={filters.diet === diet.value}
            onClick={() => onChange({ diet: filters.diet === diet.value ? '' : diet.value })}
          >
            {diet.label}
          </Chip>
        ))}
        {activeCount > 0 && (
          <Button type="button" variant="secondary" className="ml-auto" onClick={onClear}>
            Clear filters ({activeCount})
          </Button>
        )}
      </div>
    </section>
  )
}
