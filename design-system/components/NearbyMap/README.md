# NearbyMap

A customer-home map showing every approved partner that has a saved map point, including partners
with no currently reservable listings. The map has no radius cutoff.

## Structure

- On the customer home page, show the map first with a "Search food" link to the existing
  `/customer/search` page. Do not expand filters or create a second search interface on the map.
- Show the customer's current location with a red map-pin icon and an adjacent ink "You" label
  when browser location is available. Use only the `location-red` token for the pin; do not use
  it for partner markers, alerts, or status.
- Fit the map to all saved partner pins and the customer's location when available.
- Show a compact, keyboard-operable pin for every approved restaurant, supershop, and other partner
  with a saved point: a small utensils, bag, or store icon beside the partner name. Do not show
  listing counts or pickup deadlines on the pin; available food appears in the shop preview. The
  customer marker stays above partner pins when locations overlap.
- Activating a partner pin opens that partner's shop preview, which shows only its currently
  available food. Directions are available from the preview when the customer's location is known;
  otherwise, link to the partner's map point.
- Prefer English and Latin-script labels, with a local-script fallback if no Latin label exists.
- Use the same English/Latin-label OpenFreeMap style on the partner location picker and admin
  partner map.
- Warn when an approved partner has no saved location, and provide an empty state when no approved
  partners exist.
- Use the OpenFreeMap Liberty style with OpenStreetMap data and keep visible OpenFreeMap,
  OpenMapTiles, and OpenStreetMap attribution intact. Map tiles are provider-owned content; all
  SaveBite controls and surrounding surfaces use Pastel Clinic tokens.

## Interaction

- Nearby search and its radius filter live on the existing Search Food page.
- The nearby search controls use the existing `Chip`, `Field`, `Button`, and `Alert` patterns:
  toggle "Nearby only", choose 1, 5, 10, or 20 km, then use GPS or choose a point on the map.
- Do not show nearby results until a location is selected; explain location permission errors and
  keep map selection available as the fallback.
- Clicking a partner pin navigates to its shop preview and passes the customer's location only as
  in-app navigation state for an optional OpenStreetMap directions link.
- A denied or unavailable location permission does not block the map or partner pin navigation.
- Directions open OpenStreetMap in a new tab with a safe `rel` value.

OpenFreeMap is a free, keyless map style. Do not send personal/confidential data to public map
services or assume public tile services have a production SLA.

## Accessibility

- Give the map a descriptive accessible name and make partner pins keyboard-operable.
- Do not communicate partner type or selection by colour alone.
- Show location, map loading, and API errors as visible status or alert messages.
- Keep focus visible on every control and offer the partner list as an alternative to map pins.

See `preview.html` for a token-based structural example.
