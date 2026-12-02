import { Spinner as Ring } from './ui'

export default function Spinner({ full = false }) {
  if (!full) return <Ring />
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Ring />
    </div>
  )
}
