import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Chip, Field } from './ui'
import {
  createGoogleMap,
  createGoogleMarker,
  listenForGoogleMapsAuthErrors,
  removeGoogleMarker,
} from '../lib/googleMaps'
import { createLocationMarkerElement } from '../lib/mapMarkers'

const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 }
const RADII_KM = [1, 5, 10, 20]

function getLocationError(error) {
  if (error.code === 1) return 'Location access was denied. Allow it in your browser or choose a point on the map.'
  if (error.code === 3) return 'Your location could not be found in time. Try again or choose a point on the map.'
  return 'Your location is unavailable. Try again or choose a point on the map.'
}

export default function NearbySearchFilter({
  enabled,
  onEnabledChange,
  radiusKm,
  onRadiusChange,
  location,
  locationSource,
  onLocationChange,
}) {
  const [mapOpen, setMapOpen] = useState(false)
  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState('')
  const [locationError, setLocationError] = useState('')
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const mapClickListenerRef = useRef(null)
  const googleMapsRef = useRef(null)
  const locationRef = useRef(location)
  const onLocationChangeRef = useRef(onLocationChange)

  useEffect(() => {
    locationRef.current = location
    onLocationChangeRef.current = onLocationChange
  }, [location, onLocationChange])

  const setMarker = useCallback((point) => {
    const map = mapRef.current
    const maps = googleMapsRef.current
    if (!map || !maps) return
    removeGoogleMarker(markerRef.current)
    const element = createLocationMarkerElement({
      name: 'Search location',
      detail: 'Selected point',
      iconName: 'user',
      variant: 'location',
    })
    markerRef.current = createGoogleMarker(maps, map, point, { content: element, title: 'Search location' })
  }, [])

  useEffect(() => {
    if (!mapOpen) return undefined

    let active = true
    let map
    const stopListeningForAuthErrors = listenForGoogleMapsAuthErrors(() => {
      if (active) setMapError('Google Maps rejected the API key. Check its restrictions and enabled APIs.')
    })

    async function initializeMap() {
      try {
        const modules = await createGoogleMap(
          mapElementRef.current,
          locationRef.current || DEFAULT_CENTER,
          locationRef.current ? 14 : 11,
        )
        if (!active) return
        map = modules.map
        mapRef.current = map
        googleMapsRef.current = modules.maps
        setMapReady(true)
        if (locationRef.current) setMarker(locationRef.current)
        mapClickListenerRef.current = map.addListener('click', (event) => {
          onLocationChangeRef.current(
            { lat: event.latLng.lat(), lng: event.latLng.lng() },
            'map',
          )
          setLocationError('')
        })
      } catch (error) {
        if (active) setMapError(error.message)
      }
    }

    void initializeMap()

    return () => {
      active = false
      mapClickListenerRef.current?.remove()
      mapClickListenerRef.current = null
      removeGoogleMarker(markerRef.current)
      markerRef.current = null
      if (mapRef.current === map) {
        mapRef.current = null
      }
      googleMapsRef.current = null
      stopListeningForAuthErrors()
    }
  }, [mapOpen, setMarker])

  useEffect(() => {
    if (!location || !mapRef.current) return
    mapRef.current.panTo(location)
    mapRef.current.setZoom(14)
    setMarker(location)
  }, [location, setMarker])

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError('Location access is not available in this browser. Choose a point on the map instead.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onLocationChange(
          { lat: position.coords.latitude, lng: position.coords.longitude },
          'current',
        )
        setLocationError('')
      },
      (error) => setLocationError(getLocationError(error)),
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    )
  }

  return (
    <section aria-label="Nearby food filter" className="space-y-3 rounded-lg border-[1.5px] border-frame bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-small font-medium text-ink">Distance:</span>
        <Chip
          active={enabled}
          aria-pressed={enabled}
          onClick={() => onEnabledChange(!enabled)}
        >
          Nearby only
        </Chip>
      </div>
      {enabled && (
        <div className="space-y-3">
          <Field
            id="nearbyRadius"
            label="Within radius"
            as="select"
            value={radiusKm}
            onChange={(event) => onRadiusChange(event.target.value)}
          >
            {RADII_KM.map((radius) => (
              <option key={radius} value={radius}>{radius} km</option>
            ))}
          </Field>
          <p className="text-small text-muted">
            Choose your current location or select any point on the map.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={useCurrentLocation}>
              Use my location
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setMapError('')
                setMapReady(false)
                setMapOpen((open) => !open)
              }}
            >
              {mapOpen ? 'Hide map' : 'Choose on map'}
            </Button>
          </div>
          {location && (
            <p className="text-small text-ink" role="status">
              {locationSource === 'current' ? 'Using your current location' : 'Using the selected map point'}
              {' · '}
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </p>
          )}
          {!location && (
            <p className="text-small text-muted" role="status">
              Choose a location to show nearby food.
            </p>
          )}
          {locationError && <Alert tone="info">{locationError}</Alert>}
          {mapOpen && mapError && <Alert>{mapError}</Alert>}
          {mapOpen && !mapReady && !mapError && <Alert tone="info">Loading the location map.</Alert>}
          {mapOpen && (
            <div
              ref={mapElementRef}
              role="region"
              aria-label="Choose a search location by clicking the map"
              className="min-h-[280px] overflow-hidden rounded-lg border-[1.5px] border-frame bg-surface-sunken"
            />
          )}
        </div>
      )}
    </section>
  )
}
