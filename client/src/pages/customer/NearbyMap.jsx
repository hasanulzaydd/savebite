import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui'
import NearbyMapView from '../../components/NearbyMap'
import { api } from '../../lib/api'
import {
  createCustomerMarkerElement,
  createPartnerMarkerElement,
} from '../../lib/mapMarkers'
import {
  createGoogleMap,
  createGoogleMarker,
  listenForGoogleMapsAuthErrors,
  removeGoogleMarker,
} from '../../lib/googleMaps'
import { groupNearbyPartners } from '../../lib/nearbyPartners'

const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 }

function getLocationError(error) {
  if (error.code === 1) return 'Location access was denied. Allow it in your browser or choose a point on the map in Search Food.'
  if (error.code === 3) return 'Your location could not be found in time. Try again or choose a point in Search Food.'
  return 'Your location is unavailable. Try again or choose a point in Search Food.'
}

export default function CustomerNearbyMap({ embedded = false }) {
  const navigate = useNavigate()
  const [partners, setPartners] = useState([])
  const [loadingPartners, setLoadingPartners] = useState(true)
  const [partnerError, setPartnerError] = useState('')
  const [center, setCenter] = useState(DEFAULT_CENTER)
  const [userLocation, setUserLocation] = useState(null)
  const [locationError, setLocationError] = useState(() => (
    typeof navigator !== 'undefined' && !navigator.geolocation
      ? 'Location access is not available in this browser. You can still browse all partner locations.'
      : ''
  ))
  const [mapError, setMapError] = useState('')
  const [mapReady, setMapReady] = useState(false)
  const [googleMaps, setGoogleMaps] = useState(null)
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef(new Map())
  const fittedLocationsRef = useRef('')

  useEffect(() => {
    let active = true
    api('/api/listings/nearby')
      .then((data) => {
        if (active) {
          setPartners(data.partners)
          setPartnerError('')
        }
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
    if (!navigator.geolocation) return undefined

    let active = true
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return
        const point = { lat: position.coords.latitude, lng: position.coords.longitude }
        setCenter(point)
        setUserLocation(point)
        setLocationError('')
      },
      (error) => {
        if (active) setLocationError(getLocationError(error))
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    )
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    let map
    const stopListeningForAuthErrors = listenForGoogleMapsAuthErrors(() => {
      if (active) setMapError('Google Maps rejected the API key. Check its restrictions and enabled APIs.')
    })
    createGoogleMap(mapElementRef.current, DEFAULT_CENTER)
      .then((created) => {
        if (!active) return
        map = created.map
        mapRef.current = map
        setGoogleMaps(created.maps)
        setMapError('')
        setMapReady(true)
      })
      .catch((error) => {
        if (active) setMapError(error.message)
      })

    return () => {
      active = false
      markersRef.current.forEach(removeGoogleMarker)
      markersRef.current.clear()
      if (map) window.google?.maps?.event?.clearInstanceListeners(map)
      stopListeningForAuthErrors()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    mapRef.current?.panTo(center)
  }, [center, mapReady])

  const { partners: locatedPartners, unlocatedPartnerCount } = useMemo(
    () => groupNearbyPartners(partners, center),
    [partners, center],
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !googleMaps) return undefined

    markersRef.current.forEach(removeGoogleMarker)
    const markers = new Map()
    locatedPartners.forEach((partner) => {
      const markerElement = createPartnerMarkerElement({
        name: partner.partner.businessName,
        businessType: partner.partner.businessType,
      })
      markerElement.title = partner.partner.businessName
      const marker = createGoogleMarker(googleMaps, map, partner.partner.location, {
        content: markerElement,
        title: partner.partner.businessName,
        onClick: () => {
          navigate(`/customer/shops/${partner.id}`, {
            state: userLocation ? { origin: userLocation } : undefined,
          })
        },
      })
      markers.set(partner.id, marker)
    })

    if (userLocation) {
      const marker = createGoogleMarker(googleMaps, map, userLocation, {
        content: createCustomerMarkerElement(),
        title: 'You',
        zIndex: 9999,
      })
      markers.set('user-location', marker)
    }
    markersRef.current = markers

    const locations = [
      ...locatedPartners.map((partner) => partner.partner.location),
      ...(userLocation ? [userLocation] : []),
    ]
    const fitSignature = locations
      .map(({ lat, lng }) => `${lat},${lng}`)
      .sort()
      .join('|')
    if (fitSignature && fitSignature !== fittedLocationsRef.current) {
      fittedLocationsRef.current = fitSignature
      const uniqueLocations = new Set(locations.map(({ lat, lng }) => `${lat},${lng}`))
      if (uniqueLocations.size === 1) {
        map.setCenter(locations[0])
        map.setZoom(13)
      } else {
        const bounds = new googleMaps.LatLngBounds()
        locations.forEach((location) => bounds.extend(location))
        map.fitBounds(bounds, 48)
      }
    }

    return () => {
      markers.forEach(removeGoogleMarker)
      markers.clear()
    }
  }, [locatedPartners, googleMaps, mapReady, navigate, userLocation])

  return (
    <div className={embedded ? 'space-y-4' : 'mx-auto max-w-7xl space-y-6 px-4 py-8'}>
      {!embedded && (
        <div>
          <h1 className="text-heading">Food partners</h1>
          <p className="mt-1 text-body text-muted">Find approved restaurants, shops, and other food partners.</p>
        </div>
      )}
      <NearbyMapView
        mapRef={mapElementRef}
        loadingPartners={loadingPartners}
        partnerError={partnerError}
        partnerCount={partners.length}
        mapStatus={mapError ? 'error' : mapReady ? 'ready' : 'loading'}
        mapError={mapError}
        locationStatus={locationError ? <Alert tone="info">{locationError}</Alert> : null}
        unlocatedPartnerCount={unlocatedPartnerCount}
      />
    </div>
  )
}
