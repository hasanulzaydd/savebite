// Shared form and layout pieces, styled with the Pastel Clinic design system
// (design-system/components/<Name>/README.md).
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { buttonClass } from './buttonClass'

export function Field({ label, error, hint, id, as = 'input', children, ...props }) {
  const Tag = as
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-small font-medium text-ink">
        {label}
      </label>
      <Tag
        id={id}
        name={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`block w-full rounded-md bg-surface px-3 py-2 text-body text-ink outline-none placeholder:text-muted ${
          error ? 'border-2 border-ink' : 'border-[1.5px] border-frame focus:border-2 focus:border-ink'
        }`}
        {...props}
      >
        {children}
      </Tag>
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1 text-small font-medium text-ink">
          <Icon name="alert" size={16} />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Button({ variant = 'primary', loading = false, className = '', children, disabled, ...props }) {
  return (
    <button className={buttonClass(variant, className)} disabled={disabled || loading} {...props}>
      {loading && <Spinner small />}
      {children}
    </button>
  )
}

export function IconButton({ icon, label, variant = 'dark', className = '', ...props }) {
  const styles = {
    dark: 'bg-ink text-on-ink',
    ghost: 'text-ink hover:bg-surface-sunken',
    'on-ink': 'text-on-ink hover:text-pink-accent',
  }
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-grid size-10 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-accent ${styles[variant]} ${className}`}
      {...props}
    >
      <Icon name={icon} size={18} />
    </button>
  )
}

const ALERT_TONES = {
  error: { fill: 'bg-pink', icon: 'alert' },
  success: { fill: 'bg-olive', icon: 'check' },
  info: { fill: 'bg-surface-sunken', icon: 'info' },
  warning: { fill: 'bg-yellow', icon: 'alert' },
}

export function Alert({ tone = 'error', children }) {
  if (!children) return null
  const { fill, icon } = ALERT_TONES[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-md px-4 py-3 text-body text-ink ${fill}`}>
      <Icon name={icon} className="mt-px" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function Card({ className = '', children }) {
  return <div className={`rounded-lg bg-surface p-6 ${className}`}>{children}</div>
}

// One pastel per meaning: yellow = counts, pink = time and pickups, olive = status, blue = sessions and channels.
const DEEP = { yellow: 'bg-yellow-deep', pink: 'bg-pink-deep', olive: 'bg-olive-deep', blue: 'bg-blue-deep' }

// The design system's card shapes (viewBox 200), one per pastel, drawn in the card's deep tone.
const SHAPES = {
  yellow: 'M70 0h60v70h70v60h-70v70H70v-70H0V70h70z', // cross
  pink: 'M0 160a100 100 0 0 1 200 0z', // half-round arch
  olive: 'M0 20h200L100 190z', // triangle
  blue: 'M100 0l22 50 50-22-22 50 50 22-50 22 22 50-50-22-22 50-22-50-50 22 22-50L0 100l50-22-22-50 50 22z', // burst
}
const SHAPE_FILL = { yellow: 'fill-yellow-deep', pink: 'fill-pink-deep', olive: 'fill-olive-deep', blue: 'fill-blue-deep' }
// Tilted and partly off the card, like the reference: each tone sits at its own angle and edge.
const SHAPE_PLACE = {
  yellow: '-top-8 -right-12 rotate-[15deg]',
  olive: '-bottom-14 -right-10 -rotate-[20deg]',
  blue: '-bottom-12 -right-12 rotate-[12deg]',
  pink: '-top-6 -right-14 -rotate-[14deg]',
}

// Pastel tint of the glass; solid pastel when the system asks for more contrast or less transparency.
const GLASS_TINT = {
  yellow: 'bg-yellow/65 contrast-more:bg-yellow reduce-transparency:bg-yellow',
  pink: 'bg-pink/65 contrast-more:bg-pink reduce-transparency:bg-pink',
  olive: 'bg-olive/65 contrast-more:bg-olive reduce-transparency:bg-olive',
  blue: 'bg-blue/65 contrast-more:bg-blue reduce-transparency:bg-blue',
}

// The whole card is one frosted glass surface tinted with its pastel (design-system/README.md, "Glass"):
// the tone's tilted shape sits behind the glass and shows through blurred. Title ending in a colon,
// optional headline number, value-first stats, optional extra line. All text on the glass is ink.
export function StatCard({ tone, title, value, stats = [], children }) {
  return (
    <section className="relative overflow-hidden rounded-lg border border-surface/60 bg-canvas text-ink shadow-glass contrast-more:border-frame">
      <svg viewBox="0 0 200 200" aria-hidden="true" className={`pointer-events-none absolute size-40 lg:size-56 ${SHAPE_PLACE[tone]} ${SHAPE_FILL[tone]}`}>
        <path d={SHAPES[tone]} />
      </svg>
      <div
        aria-hidden="true"
        className={`absolute inset-0 backdrop-blur-md backdrop-saturate-150 contrast-more:backdrop-blur-none reduce-transparency:backdrop-blur-none ${GLASS_TINT[tone]}`}
      />
      <div className="relative p-6">
        <h2 className="text-title">{title}</h2>
        {value !== undefined && <p className="mt-2 text-display tabular-nums">{value}</p>}
        {stats.length > 0 && (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse gap-0.5">
                <dt className="text-caption uppercase">{s.label}</dt>
                <dd className="text-label">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children && <div className="mt-4 text-small font-medium">{children}</div>}
      </div>
    </section>
  )
}

// Small pill toggle: dashed when available, solid ink when selected.
export function Chip({ active, className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-[22px] items-center gap-1 rounded-full border-[1.5px] px-3 text-[11px] font-medium whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
        active ? 'border-ink bg-ink text-on-ink' : 'border-dashed border-frame text-ink hover:bg-surface-sunken'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

// Pill search input with a pink search disc (design-system/components/SearchField).
export function SearchField({ id = 'search', label = 'Search', className = '', ...props }) {
  return (
    <div className={`flex items-center gap-3 ${className}`} role="search">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pink-accent text-ink" aria-hidden="true">
        <Icon name="search" size={18} />
      </span>
      <div className="flex h-10 min-w-0 flex-1 items-center rounded-full bg-surface px-4 ring-[1.5px] ring-inset ring-line focus-within:ring-ink">
        <input
          id={id}
          name={id}
          type="search"
          aria-label={label}
          className="min-w-0 flex-1 bg-transparent text-label font-normal text-ink outline-none placeholder:text-muted"
          {...props}
        />
      </div>
    </div>
  )
}

// A row on surface-sunken linking to a record: tinted icon disc, title, subtitle, and something on the right.
export function ListRow({ to, icon, tone, title, subtitle, aside }) {
  return (
    <Link
      to={to}
      className="group flex flex-col gap-3 rounded-md bg-surface-sunken px-3 py-2.5 text-ink outline-none hover:bg-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:flex-row sm:items-center"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className={`grid size-8 shrink-0 place-items-center rounded-full ${DEEP[tone]}`}>
          <Icon name={icon} size={18} />
        </span>
        <span className="min-w-0">
          <span className="block text-label">{title}</span>
          {/* muted on the hover colour (line) is under 4.5:1, so it darkens to ink-soft */}
          <span className="block text-small text-muted group-hover:text-ink-soft">{subtitle}</span>
        </span>
      </span>
      {aside && <span className="shrink-0 text-small text-muted group-hover:text-ink-soft sm:text-right">{aside}</span>}
    </Link>
  )
}

// A compact pill for a time (design-system/components/TimePill): pink = time.
const TIME_PILL_TONES = { surface: 'bg-surface', yellow: 'bg-yellow', pink: 'bg-pink', olive: 'bg-olive', blue: 'bg-blue' }

export function TimePill({ tone = 'surface', children }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-3 text-[11px] leading-none font-semibold whitespace-nowrap text-ink ${TIME_PILL_TONES[tone]}`}>
      {children}
    </span>
  )
}

export function EmptyState({ children }) {
  return <div className="rounded-lg bg-surface-sunken p-6 text-center text-body text-muted">{children}</div>
}

export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="flex items-start gap-2 text-body text-ink">
      <input type="checkbox" checked={checked} onChange={onChange} className="mt-0.5 size-4 shrink-0 accent-ink" />
      {children}
    </label>
  )
}

// Numbered steps as chips: done and current are ink, upcoming are dashed.
export function Stepper({ steps, current }) {
  return (
    <ol aria-label="Steps" className="flex flex-wrap gap-2">
      {steps.map((label, i) => (
        <li
          key={label}
          aria-current={i === current ? 'step' : undefined}
          className={`inline-flex h-[22px] items-center rounded-full border-[1.5px] px-3 text-[11px] font-medium ${
            i <= current ? 'border-ink bg-ink text-on-ink' : 'border-dashed border-frame text-ink'
          }`}
        >
          {i + 1} {label}
          {i < current && <span className="sr-only">(done)</span>}
        </li>
      ))}
    </ol>
  )
}

const ORDER_STATUS_LABELS = {
  active: 'Awaiting confirmation',
  confirmed: 'Confirmed',
  completed: 'Picked up',
  rejected: 'Rejected',
  noShow: 'No-show',
  cancelled: 'Cancelled',
}
const STATUS_LABELS = { soldOut: 'Sold out' }

export function StatusBadge({ status, tone = 'neutral' }) {
  const olive = tone === 'olive'
  const label = olive ? ORDER_STATUS_LABELS[status] || status : STATUS_LABELS[status] || status
  return (
    <span className={`inline-flex h-[22px] items-center rounded-sm px-2 text-[11px] font-medium text-ink ring-1 ring-inset ${
      olive ? 'bg-olive ring-olive' : 'bg-surface-sunken ring-line'
    }`}>
      {label}
    </span>
  )
}

export function Spinner({ small = false }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 ${small ? 'size-4 border-current border-t-transparent' : 'size-6 border-line border-t-ink'}`}
      aria-label="Loading"
    />
  )
}
