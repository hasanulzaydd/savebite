import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Alert } from '../../components/ui'
import NearbyMapView from '../../components/NearbyMap'
import { api } from '../../lib/api'
import {
  createCustomerMarkerElement,
  createOpenFreeMap,
  createPartnerMarkerElement,
} from '../../lib/openFreeMap'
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
  const [mapLibrary, setMapLibrary] = useState(null)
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
    let loaded = false
    createOpenFreeMap(mapElementRef.current, DEFAULT_CENTER)
      .then(({ map: createdMap, Marker }) => {
        if (!active) {
          createdMap.remove()
          return
        }
        map = createdMap
        mapRef.current = map
        setMapLibrary({ Marker })
        map.once('load', () => {
          loaded = true
          if (active) {
            setMapError('')
            setMapReady(true)
          }
        })
        map.on('error', (event) => {
          if (active && !loaded) setMapError(event.error?.message || 'The map could not be loaded.')
        })
      })
      .catch((error) => {
        if (active) setMapError(error.message)
      })

    return () => {
      active = false
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current.clear()
      map?.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    mapRef.current?.easeTo({ center: [center.lng, center.lat], duration: 300 })
  }, [center, mapReady])

  const { partners: locatedPartners, unlocatedPartnerCount } = useMemo(
    () => groupNearbyPartners(partners, center),
    [partners, center],
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !mapLibrary) return undefined

    markersRef.current.forEach((marker) => marker.remove())
    const markers = new Map()
    locatedPartners.forEach((partner) => {
      const markerElement = createPartnerMarkerElement({
        name: partner.partner.businessName,
        businessType: partner.partner.businessType,
      })
      markerElement.title = partner.partner.businessName
      const marker = new mapLibrary.Marker({
        element: markerElement,
        anchor: 'bottom',
      })
        .setLngLat([partner.partner.location.lng, partner.partner.location.lat])
        .addTo(map)
      markerElement.addEventListener('click', () => {
        navigate(`/customer/shops/${partner.id}`, {
          state: userLocation ? { origin: userLocation } : undefined,
        })
      })
      markers.set(partner.id, marker)
    })

    if (userLocation) {
      const marker = new mapLibrary.Marker({
        element: createCustomerMarkerElement(),
        anchor: 'bottom',
      }).setLngLat([userLocation.lng, userLocation.lat]).addTo(map)
      marker.getElement().style.zIndex = '9999'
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
      const longitudes = locations.map(({ lng }) => lng)
      const latitudes = locations.map(({ lat }) => lat)
      map.fitBounds(
        [
          [Math.min(...longitudes), Math.min(...latitudes)],
          [Math.max(...longitudes), Math.max(...latitudes)],
        ],
        { padding: 48, maxZoom: 13, duration: 0 },
      )
    }

    return () => {
      markers.forEach((marker) => marker.remove())
      markers.clear()
    }
  }, [locatedPartners, mapLibrary, mapReady, navigate, userLocation])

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
