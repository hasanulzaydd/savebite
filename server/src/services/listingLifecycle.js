import { Listing } from '../models/Listing.js'

export async function closeUnavailableListings(now = new Date()) {
  await Listing.updateMany(
    { status: { $in: ['active', 'paused'] }, pickupEnd: { $lte: now } },
    { $set: { status: 'expired', closedAt: now } },
  )
  await Listing.updateMany(
    { status: { $in: ['active', 'paused'] }, quantity: { $lte: 0 } },
    { $set: { status: 'soldOut', closedAt: now } },
  )
}

export function startListingExpiryWorker() {
  const run = () => {
    closeUnavailableListings().catch((error) => {
      console.error('Could not update expired listings', error)
    })
  }

  run()
  const timer = setInterval(run, 30_000)
  timer.unref()
  return timer
}
