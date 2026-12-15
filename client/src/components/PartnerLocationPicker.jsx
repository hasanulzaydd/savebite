import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button } from './ui'
import { api } from '../lib/api'
import { createLocationMarkerElement, createOpenFreeMap } from '../lib/openFreeMap'

const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 }

export default function PartnerLocationPicker({ partner, onSaved, location, onLocationChange }) {
  const [selectionError, setSelectionError] = useState('')
  const [uncontrolledLocation, setUncontrolledLocation] = useState(null)
  const [saving, setSaving] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [mapError, setMapError] = useState('')
  const [loadedMapFor, setLoadedMapFor] = useState(null)
  const mapElementRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)
  const markerClassRef = useRef(null)
  const saveCallbackRef = useRef(onSaved)
  const locationChangeCallbackRef = useRef(onLocationChange)
  const savedLocation = partner?.location
  const isControlled = typeof onLocationChange === 'function'
  const selectedLocation = isControlled ? location : uncontrolledLocation
  const mapReady = Boolean(loadedMapFor && loadedMapFor.savedLocation === savedLocation)

  const selectLocation = useCallback((nextLocation) => {
    if (isControlled) locationChangeCallbackRef.current(nextLocation)
    else setUncontrolledLocation(nextLocation)
  }, [isControlled])

  function setMarker(location, detail) {
    const map = mapRef.current
    const MarkerClass = markerClassRef.current
    if (!map || !MarkerClass) return
    markerRef.current?.remove()
    markerRef.current = new MarkerClass({
      element: createLocationMarkerElement({
        name: 'Shop location',
        detail,
        iconName: 'store',
        variant: 'location',
      }),
    }).setLngLat([location.lng, location.lat]).addTo(map)
  }

  useEffect(() => {
    saveCallbackRef.current = onSaved
  }, [onSaved])

  useEffect(() => {
    locationChangeCallbackRef.current = onLocationChange
  }, [onLocationChange])

  useEffect(() => {
    const center = savedLocation?.lat != null && savedLocation?.lng != null
      ? savedLocation
      : DEFAULT_CENTER
    let active = true
    let map

    async function initializeMap() {
      try {
        const mapModules = await createOpenFreeMap(mapElementRef.current, center, savedLocation ? 15 : 12)
        if (!active) {
          mapModules.map.remove()
          return
        }
        map = mapModules.map
        mapRef.current = map
        markerClassRef.current = mapModules.Marker
        if (savedLocation) setMarker(savedLocation, 'Saved point')
        map.once('load', () => {
          if (active) setLoadedMapFor({ savedLocation })
        })

        map.on('click', (event) => {
          const location = { lat: event.lngLat.lat, lng: event.lngLat.lng }
          setSelectionError('')
          setLocationError('')
          setMarker(location, 'Selected point')
          selectLocation(location)
        })
      } catch (error) {
        if (active) setMapError(error.message)
      }
    }

    void initializeMap()

    return () => {
      active = false
      markerRef.current?.remove()
      markerRef.current = null
      map?.remove()
      if (mapRef.current === map) {
        mapRef.current = null
        markerClassRef.current = null
      }
    }
  }, [savedLocation, selectLocation])

  async function saveLocation() {
    if (!selectedLocation || isControlled) return
    setSaving(true)
    setSelectionError('')
    try {
      const result = await api('/api/partner/location', {
        method: 'PUT',
        body: selectedLocation,
      })
      saveCallbackRef.current(result.partner)
      setUncontrolledLocation(null)
    } catch (error) {
      setSelectionError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const displayLocation = selectedLocation || savedLocation

  return (
    <div className="space-y-3">
      <p className="text-small text-muted">
        {isControlled
          ? 'Click the map to choose the exact place for your business. This location will be saved with your application.'
          : 'Click the map to choose your shop location, then save it. This saves the map pin; edit the written address separately in your business profile.'}
      </p>
      {selectionError && <Alert>{selectionError}</Alert>}
      {mapError && <Alert>{mapError}</Alert>}
      {!mapReady && !mapError && <Alert tone="info">Loading the map.</Alert>}
      {locationError && <Alert tone="info">{locationError}</Alert>}
      {displayLocation && (
        <p className="text-small text-ink" role="status">
          {selectedLocation ? 'Selected map point: ' : 'Saved shop coordinates: '}
          {displayLocation.lat.toFixed(5)}, {displayLocation.lng.toFixed(5)}
        </p>
      )}
      <Button
        type="button"
        variant="secondary"
        onClick={() => {
          if (!navigator.geolocation) {
            setLocationError('Location access is not available in this browser.')
            return
          }
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const location = { lat: position.coords.latitude, lng: position.coords.longitude }
              const map = mapRef.current
              if (!map) {
                setMapError('The map is not ready. Refresh the page and try again.')
                return
              }
              map.easeTo({ center: [location.lng, location.lat], zoom: 16 })
              setMarker(location, 'Selected point')
              selectLocation(location)
              setLocationError('')
            },
            () => setLocationError('Your location could not be read. Allow browser location access or choose a point on the map.'),
            { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
          )
        }}
      >
        Use my location
      </Button>
      {selectedLocation && !isControlled && (
        <Button type="button" loading={saving} onClick={saveLocation}>
          Save shop location
        </Button>
      )}
      <div
        ref={mapElementRef}
        role="region"
        aria-label="Choose shop location by clicking the map"
        className="min-h-[320px] overflow-hidden rounded-lg border-[1.5px] border-frame bg-surface-sunken"
      />
    </div>
  )
}
