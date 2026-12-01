export default function Spinner({ full = false }) {
  const dot = <span className="inline-block size-6 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" aria-label="Loading" />
  if (!full) return dot
  return <div className="flex min-h-[60vh] items-center justify-center">{dot}</div>
}
