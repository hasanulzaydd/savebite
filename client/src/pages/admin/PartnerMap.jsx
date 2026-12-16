import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, EmptyState } from '../../components/ui'
import { api } from '../../lib/api'
import { createLocationMarkerElement, createOpenFreeMap } from '../../lib/openFreeMap'

const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 }

function markerInfo(partner) {
  const content = document.createElement('div')
  content.className = 'space-y-1 rounded-md bg-surface p-3 text-ink'
  const name = document.createElement('p')
  name.className = 'text-label'
  name.textContent = partner.businessName
  const status = document.createElement('p')
  status.className = 'text-small'
  status.textContent = `Application: ${partner.approvalStatus}`
  const address = document.createElement('p')
  address.className = 'text-small'
  address.textContent = `${partner.address}, ${partner.area}`
  content.append(name, status, address)
  return content
}

function hasLocation(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng)
}

export default function AdminPartnerMap() {
  const [partners, setPartners] = useState([])
  const [loadingPartners, setLoadingPartners] = useState(true)
  const [partnerError, setPartnerError] = useState('')
  const [mapError, setMapError] = useState('')
  const [mapReady, setMapReady] = useState(false)
  const [selectedPartnerId, setSelectedPartnerId] = useState('')
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markerClassRef = useRef(null)
  const popupClassRef = useRef(null)
  const markersRef = useRef(new Map())
  const hasAutoFitRef = useRef(false)

  useEffect(() => {
    let active = true
    api('/api/admin/partner-locations')
      .then((result) => {
        if (active) setPartners(result.partners)
      })
      .catch((error) => {
        if (active) setPartnerError(error.message)
      })
      .finally(() => {
        if (active) setLoadingPartners(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    let map
    async function initializeMap() {
      try {
        const mapModules = await createOpenFreeMap(mapElementRef.current, DEFAULT_CENTER, 11)
        if (!active) {
          mapModules.map.remove()
          return
        }
        map = mapModules.map
        mapRef.current = map
        markerClassRef.current = mapModules.Marker
        popupClassRef.current = mapModules.Popup
        map.once('load', () => {
          if (active) setMapReady(true)
        })
      } catch (error) {
        if (active) setMapError(error.message)
      }
    }
    void initializeMap()

    return () => {
      active = false
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current.clear()
      map?.remove()
      mapRef.current = null
      markerClassRef.current = null
      popupClassRef.current = null
    }
  }, [])

  const locatedPartners = useMemo(
    () => partners.filter((partner) => hasLocation(partner.location)),
    [partners],
  )
  const unlocatedCount = partners.length - locatedPartners.length
  const selectedPartner = partners.find((partner) => partner.id === selectedPartnerId)

  useEffect(() => {
    const map = mapRef.current
    const MarkerClass = markerClassRef.current
    const PopupClass = popupClassRef.current
    if (!mapReady || !map || !MarkerClass || !PopupClass) return undefined

    const markers = new Map()
    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = markers
    locatedPartners.forEach((partner) => {
      const iconName = partner.businessType === 'restaurant'
        ? 'utensils'
        : partner.businessType === 'supershop'
          ? 'bag'
          : 'store'
      const marker = new MarkerClass({
        element: createLocationMarkerElement({
          name: partner.businessName,
          detail: `${partner.approvalStatus} · ${partner.businessType}`,
          iconName,
          variant: 'admin',
          interactive: true,
        }),
      })
        .setLngLat([partner.location.lng, partner.location.lat])
        .setPopup(new PopupClass({ offset: 18 }).setDOMContent(markerInfo(partner)))
        .addTo(map)
      marker.getElement().addEventListener('click', () => setSelectedPartnerId(partner.id))
      markers.set(partner.id, marker)
    })

    if (!hasAutoFitRef.current && locatedPartners.length > 0) {
      const lngs = locatedPartners.map((partner) => partner.location.lng)
      const lats = locatedPartners.map((partner) => partner.location.lat)
      map.fitBounds(
        [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
        { padding: 28, maxZoom: 14 },
      )
      hasAutoFitRef.current = true
    }

    if (selectedPartnerId) {
      const marker = markers.get(selectedPartnerId)
      const popup = marker?.getPopup()
      if (marker && popup && !popup.isOpen()) marker.togglePopup()
    }

    return () => {
      markers.forEach((marker) => marker.remove())
      markers.clear()
    }
  }, [locatedPartners, mapReady, selectedPartnerId])

  function selectPartner(partner) {
    setSelectedPartnerId(partner.id)
    const map = mapRef.current
    if (!hasLocation(partner.location) || !map) return
    map.easeTo({
      center: [partner.location.lng, partner.location.lat],
      zoom: Math.max(map.getZoom(), 14),
    })
    const marker = markersRef.current.get(partner.id)
    if (marker && !marker.getPopup()?.isOpen()) marker.togglePopup()
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-heading">Partner locations</h1>
        <p className="mt-1 text-body text-muted">All partner applications are shown, including pending and rejected businesses.</p>
      </div>
      {partnerError && <Alert>{partnerError}</Alert>}
      {mapError && <Alert>{mapError}</Alert>}
      {!mapReady && !mapError && <Alert tone="info">Loading the map and partner locations.</Alert>}
      {unlocatedCount > 0 && (
        <Alert tone="info">
          {unlocatedCount} partner {unlocatedCount === 1 ? 'has' : 'have'} no saved map point yet.
        </Alert>
      )}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]">
        <div
          ref={mapElementRef}
          role="region"
          aria-label="Map of all partner locations"
          className="min-h-[360px] overflow-hidden rounded-lg border-[1.5px] border-frame bg-surface-sunken xl:min-h-[620px]"
        />
        <section aria-labelledby="admin-partner-locations-heading" className="space-y-3">
          <h2 id="admin-partner-locations-heading" className="text-title">All partners:</h2>
          {loadingPartners ? (
            <EmptyState>Loading partner locations.</EmptyState>
          ) : partnerError ? (
            <EmptyState>The partner list could not be loaded.</EmptyState>
          ) : partners.length === 0 ? (
            <EmptyState>No partner applications were found.</EmptyState>
          ) : (
            <ul className="max-h-[620px] space-y-2 overflow-y-auto">
              {partners.map((partner) => {
                const selected = partner.id === selectedPartnerId
                return (
                  <li key={partner.id} className={`overflow-hidden rounded-md ${selected ? 'bg-pink' : 'bg-surface-sunken'}`}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectPartner(partner)}
                      className="w-full rounded-md border-[1.5px] border-frame px-4 py-3 text-left outline-none hover:border-ink focus-visible:outline-2 focus-visible:outline-ink"
                    >
                      <span className="block text-label text-ink">{partner.businessName}</span>
                      <span className="mt-1 block text-small text-ink-soft">
                        {partner.approvalStatus} · {partner.businessType}
                      </span>
                      <span className="mt-1 block text-small text-ink-soft">
                        {partner.area} · {partner.address}
                      </span>
                      {!hasLocation(partner.location) && (
                        <span className="mt-1 block text-small text-ink-soft">No map point available</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
      {selectedPartner && !hasLocation(selectedPartner.location) && (
        <p className="sr-only" aria-live="polite">
          {selectedPartner.businessName} has no saved map point.
        </p>
      )}
    </div>
  )
}
