import { Link } from 'react-router-dom'
import { buttonClass } from '../components/buttonClass'

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <div className="max-w-2xl">
        <p className="text-caption text-muted uppercase">Surplus food rescue</p>
        <h1 className="mt-3 text-display">Good food shouldn't end up in the bin.</h1>
        <p className="mt-4 text-body text-muted">
          Restaurants, bakeries and cafés list what they couldn't sell today. You reserve a surprise bag at a discount and pick it up with your code.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/register" className={buttonClass('primary')}>
            Start rescuing food
          </Link>
          <Link to="/register/partner" className={buttonClass('secondary')}>
            List your surplus food
          </Link>
        </div>
      </div>
    </div>
  )
}
