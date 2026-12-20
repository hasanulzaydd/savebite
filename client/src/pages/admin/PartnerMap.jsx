import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, EmptyState } from '../../components/ui'
import { api } from '../../lib/api'
import { createLocationMarkerElement } from '../../lib/mapMarkers'
import {
  createGoogleMap,
  createGoogleMarker,
  listenForGoogleMapsAuthErrors,
  removeGoogleMarker,
} from '../../lib/googleMaps'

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
  const infoWindowRef = useRef(null)
  const googleMapsRef = useRef(null)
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
    let maps
    const stopListeningForAuthErrors = listenForGoogleMapsAuthErrors(() => {
      if (active) setMapError('Google Maps rejected the API key. Check its restrictions and enabled APIs.')
    })
    async function initializeMap() {
      try {
        const mapModules = await createGoogleMap(mapElementRef.current, DEFAULT_CENTER, 11)
        if (!active) return
        map = mapModules.map
        maps = mapModules.maps
        mapRef.current = map
        googleMapsRef.current = maps
        infoWindowRef.current = new maps.InfoWindow()
        setMapReady(true)
      } catch (error) {
        if (active) setMapError(error.message)
      }
    }
    void initializeMap()

    return () => {
      active = false
      markersRef.current.forEach(removeGoogleMarker)
      markersRef.current.clear()
      infoWindowRef.current?.close()
      infoWindowRef.current = null
      if (map && maps) maps.event.clearInstanceListeners(map)
      stopListeningForAuthErrors()
      mapRef.current = null
      googleMapsRef.current = null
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
    const maps = googleMapsRef.current
    if (!mapReady || !map || !maps) return undefined

    const markers = new Map()
    markersRef.current.forEach(removeGoogleMarker)
    markersRef.current = markers
    const infoWindow = infoWindowRef.current
    locatedPartners.forEach((partner) => {
      const iconName = partner.businessType === 'restaurant'
        ? 'utensils'
        : partner.businessType === 'supershop'
          ? 'bag'
          : 'store'
      const marker = createGoogleMarker(maps, map, partner.location, {
        title: partner.businessName,
        content: createLocationMarkerElement({
          name: partner.businessName,
          detail: `${partner.approvalStatus} · ${partner.businessType}`,
          iconName,
          variant: 'admin',
          interactive: true,
        }),
        onClick: (event) => {
          event.stopPropagation()
          setSelectedPartnerId(partner.id)
          infoWindow.setContent(markerInfo(partner))
          infoWindow.open({ map, anchor: markers.get(partner.id) })
        },
      })
      markers.set(partner.id, marker)
    })

    if (!hasAutoFitRef.current && locatedPartners.length > 0) {
      const uniqueLocations = new Set(
        locatedPartners.map(({ location }) => `${location.lat},${location.lng}`),
      )
      if (uniqueLocations.size === 1) {
        map.setCenter(locatedPartners[0].location)
        map.setZoom(14)
      } else {
        const bounds = new maps.LatLngBounds()
        locatedPartners.forEach((partner) => bounds.extend(partner.location))
        map.fitBounds(bounds, 28)
      }
      hasAutoFitRef.current = true
    }

    if (selectedPartnerId) {
      const marker = markers.get(selectedPartnerId)
      const partner = locatedPartners.find((item) => item.id === selectedPartnerId)
      if (marker && partner) {
        infoWindow.setContent(markerInfo(partner))
        infoWindow.open({ map, anchor: marker })
      }
    }

    return () => {
      infoWindow.close()
      markers.forEach(removeGoogleMarker)
      markers.clear()
    }
  }, [locatedPartners, mapReady, selectedPartnerId])

  function selectPartner(partner) {
    setSelectedPartnerId(partner.id)
    const map = mapRef.current
    if (!hasLocation(partner.location) || !map) return
    map.panTo(partner.location)
    map.setZoom(Math.max(map.getZoom(), 14))
    const marker = markersRef.current.get(partner.id)
    if (marker) {
      const infoWindow = infoWindowRef.current
      infoWindow.setContent(markerInfo(partner))
      infoWindow.open({ map, anchor: marker })
    }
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
