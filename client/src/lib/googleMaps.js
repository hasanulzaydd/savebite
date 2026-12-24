const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
const MAP_ID = 'DEMO_MAP_ID'
let googleMapsPromise
const authErrorSubscribers = new Set()
let authFailureHooked = false

export function listenForGoogleMapsAuthErrors(listener) {
  authErrorSubscribers.add(listener)
  if (!authFailureHooked) {
    window.gm_authFailure = () => {
      authErrorSubscribers.forEach((subscriber) => subscriber())
    }
    authFailureHooked = true
  }
  return () => authErrorSubscribers.delete(listener)
}

export function loadGoogleMaps() {
  if (!API_KEY) {
    return Promise.reject(new Error('Add VITE_GOOGLE_MAPS_API_KEY to client/.env, then restart the client.'))
  }
  if (window.google?.maps?.importLibrary) {
    return importMapLibraries()
  }
  if (googleMapsPromise) return googleMapsPromise

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const url = new URL('https://maps.googleapis.com/maps/api/js')
    url.searchParams.set('key', API_KEY)
    url.searchParams.set('v', 'weekly')
    url.searchParams.set('language', 'en')
    url.searchParams.set('region', 'BD')
    script.src = url.toString()
    script.async = true
    script.defer = true
    script.onload = () => {
      importMapLibraries().then(resolve, reject)
    }
    script.onerror = () => {
      googleMapsPromise = null
      reject(new Error('Google Maps could not be loaded. Check the API key restrictions and Maps JavaScript API.'))
    }
    document.head.append(script)
  })

  return googleMapsPromise
}

async function importMapLibraries() {
  const [maps, marker] = await Promise.all([
    window.google.maps.importLibrary('maps'),
    window.google.maps.importLibrary('marker'),
  ])
  return { ...window.google.maps, ...maps, ...marker }
}

export async function createGoogleMap(element, center, zoom = 12) {
  const maps = await loadGoogleMaps()
  const map = new maps.Map(element, {
    center,
    zoom,
    mapId: MAP_ID,
    mapTypeControl: false,
    streetViewControl: false,
  })
  return { map, maps }
}

export function createGoogleMarker(maps, map, position, options = {}) {
  let marker
  try {
    marker = new maps.AdvancedMarkerElement({
      map,
      position,
      title: options.title,
      content: options.content,
      zIndex: options.zIndex,
      gmpClickable: Boolean(options.onClick),
    })
  } catch (error) {
    // Google throws here once it has rejected the key; an uncaught throw in an effect blanks the whole page.
    console.error('Map marker could not be created.', error)
    return null
  }
  if (options.onClick) marker.addEventListener('gmp-click', options.onClick)
  return marker
}

export function removeGoogleMarker(marker) {
  if (marker) marker.map = null
}
