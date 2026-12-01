import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold tracking-wide text-brand-700 uppercase">Surplus food rescue</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Good food shouldn't end up in the bin.</h1>
        <p className="mt-4 text-lg text-stone-600">
          Restaurants, bakeries and cafés list what they couldn't sell today. You reserve a surprise bag at a discount and pick it up with your code.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/register" className="rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700">
            Start rescuing food
          </Link>
          <Link to="/register/partner" className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold text-stone-800 hover:bg-stone-50">
            List your surplus food
          </Link>
        </div>
      </div>
    </div>
  )
}
