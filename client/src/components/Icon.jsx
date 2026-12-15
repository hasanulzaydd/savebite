import { ICON_PATHS } from './iconPaths'

// Line icons from the Pastel Clinic design system: 24px grid, 1.6px round stroke, currentColor.
// Paths for further icons are in design-system/components/bundle.js; add them to iconPaths.js.
export default function Icon({ name, size = 20, label, className = '' }) {
  return (
    <svg
      className={`block shrink-0 ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
