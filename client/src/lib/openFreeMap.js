import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { ICON_PATHS } from '../components/iconPaths.js'
import { applyEnglishLabels } from './mapLabels.js'

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'

export async function createOpenFreeMap(element, center, zoom = 12) {
  const { AttributionControl, Map: MapLibreMap, NavigationControl, Marker, Popup, setWorkerUrl } = await import('maplibre-gl')
  setWorkerUrl(workerUrl)
  const map = new MapLibreMap({
    container: element,
    style: STYLE_URL,
    center: [center.lng, center.lat],
    zoom,
    attributionControl: false,
  })

  map.addControl(new NavigationControl({ showCompass: false }), 'top-left')
  map.addControl(new AttributionControl({ compact: false }), 'bottom-left')
  map.once('load', () => applyEnglishLabels(map))
  return { map, Marker, Popup }
}

export function createLocationMarkerElement({
  name,
  detail,
  iconName = 'store',
  variant = 'partner',
  interactive = false,
}) {
  const marker = document.createElement(interactive ? 'button' : 'span')
  if (interactive) marker.type = 'button'
  marker.className = `savebite-maplibre-pin savebite-maplibre-pin--${variant}`
  marker.setAttribute('aria-label', detail ? `${name}, ${detail}` : name)

  const body = document.createElement('span')
  body.className = 'savebite-maplibre-pin__body'

  const icon = document.createElement('span')
  icon.className = 'savebite-maplibre-pin__icon'
  icon.setAttribute('aria-hidden', 'true')

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.6')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', ICON_PATHS[iconName])
  svg.append(path)
  icon.append(svg)

  const details = document.createElement('span')
  details.className = 'savebite-maplibre-pin__details'
  const partnerName = document.createElement('span')
  partnerName.className = 'savebite-maplibre-pin__name'
  partnerName.textContent = name
  details.append(partnerName)
  if (detail) {
    const meta = document.createElement('span')
    meta.className = 'savebite-maplibre-pin__meta'
    meta.textContent = detail
    details.append(meta)
  }
  body.append(icon, details)

  const tail = document.createElement('span')
  tail.className = 'savebite-maplibre-pin__tail'
  tail.setAttribute('aria-hidden', 'true')

  marker.append(body, tail)
  return marker
}

export function createPartnerMarkerElement({ name, businessType }) {
  const iconName = businessType === 'restaurant'
    ? 'utensils'
    : businessType === 'supershop'
      ? 'bag'
      : 'store'
  return createLocationMarkerElement({
    name,
    iconName,
    variant: 'partner',
    interactive: true,
  })
}

export function createCustomerMarkerElement() {
  const marker = document.createElement('span')
  marker.className = 'savebite-maplibre-pin savebite-maplibre-pin--user'
  marker.setAttribute('aria-label', 'You')

  const icon = document.createElement('span')
  icon.className = 'savebite-maplibre-pin__icon'
  icon.setAttribute('aria-hidden', 'true')

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 30')
  const pin = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  pin.setAttribute('d', 'M12 29s9-7.5 9-17a9 9 0 1 0-18 0c0 9.5 9 17 9 17Z')
  pin.setAttribute('fill', 'currentColor')
  pin.setAttribute('stroke', 'var(--color-surface)')
  pin.setAttribute('stroke-width', '1.5')
  const center = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
  center.setAttribute('cx', '12')
  center.setAttribute('cy', '12')
  center.setAttribute('r', '3')
  center.setAttribute('fill', 'var(--color-surface)')
  svg.append(pin, center)
  icon.append(svg)

  const name = document.createElement('span')
  name.className = 'savebite-maplibre-pin__name'
  name.textContent = 'You'
  marker.append(icon, name)
  return marker
}
