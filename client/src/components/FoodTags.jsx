import { categoryLabel, DIET_TYPES } from '../lib/listingOptions'

// Veg / non-veg mark: a square outline with a circle (veg) or triangle (non-veg), drawn in ink with a text label.
export function DietMark({ dietType }) {
  const veg = dietType === 'veg'
  const label = DIET_TYPES.find((diet) => diet.value === dietType)?.label || 'Non-veg'
  return (
    <span className="inline-flex items-center gap-1.5 text-small text-ink">
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
        <rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        {veg
          ? <circle cx="8" cy="8" r="3.5" fill="currentColor" />
          : <path d="M8 4l4 7.5H4z" fill="currentColor" />}
      </svg>
      {label}
    </span>
  )
}

export function CategoryTag({ category }) {
  return (
    <span className="inline-flex h-[22px] items-center rounded-sm bg-surface-sunken px-2 text-[11px] font-medium text-ink ring-1 ring-inset ring-line">
      {categoryLabel(category)}
    </span>
  )
}

export function HalalTag() {
  return (
    <span className="inline-flex h-[22px] items-center rounded-sm bg-surface-sunken px-2 text-[11px] font-medium text-ink ring-1 ring-inset ring-line">
      Halal
    </span>
  )
}

// Olive = condition: the listing fits every dietary need the customer saved (M2.4).
export function MatchTag() {
  return (
    <span className="inline-flex h-[22px] items-center rounded-sm bg-olive px-2 text-[11px] font-medium text-ink ring-1 ring-inset ring-olive">
      Good match
    </span>
  )
}
