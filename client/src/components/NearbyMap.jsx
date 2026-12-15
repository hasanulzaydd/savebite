import { Link } from 'react-router-dom'
import { Alert } from './ui'
import { buttonClass } from './buttonClass'

export default function NearbyMap({
  mapRef,
  loadingPartners,
  partnerError,
  partnerCount,
  mapStatus,
  mapError,
  locationStatus,
  unlocatedPartnerCount = 0,
}) {
  return (
    <section aria-label="Partner map" className="space-y-4">
      {partnerError && <Alert>{partnerError}</Alert>}
      {loadingPartners && <Alert tone="info">Loading approved partner locations.</Alert>}
      {locationStatus}
      {mapStatus === 'ready' && unlocatedPartnerCount > 0 && (
        <Alert tone="info">
          {unlocatedPartnerCount} approved {unlocatedPartnerCount === 1 ? 'partner has' : 'partners have'} no saved map point and cannot be shown.
        </Alert>
      )}
      {mapStatus === 'loading' && <Alert tone="info">Loading the map and partner locations.</Alert>}
      {mapStatus === 'error' && <Alert>{mapError || 'The map could not be loaded.'}</Alert>}
      {mapStatus === 'ready' && !loadingPartners && !partnerError && partnerCount === 0 && (
        <Alert tone="info">No approved partners were found.</Alert>
      )}
      <div className="relative">
        <div
          ref={mapRef}
          role="region"
          aria-label="Map of all approved food partners"
          className="min-h-[480px] overflow-hidden rounded-lg border-[1.5px] border-frame bg-surface-sunken xl:min-h-[640px]"
        />
        <Link
          to="/customer/search"
          className={`absolute right-3 top-3 z-10 ${buttonClass('primary')}`}
        >
          Search food
        </Link>
      </div>
    </section>
  )
}
