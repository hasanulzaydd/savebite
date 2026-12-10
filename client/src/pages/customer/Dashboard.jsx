import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import Icon from '../../components/Icon'
import { Alert, Button, Card, Checkbox, EmptyState, Field, StatCard, StatusBadge } from '../../components/ui'
import ListingFilters from '../../components/ListingFilters'
import { CategoryTag, DietMark, HalalTag, MatchTag } from '../../components/FoodTags'
import { api } from '../../lib/api'
import {
  EMPTY_FILTERS,
  activeFilterCount,
  allergenConflicts,
  allergenLabels,
  buildSearchQuery,
  matchesNeeds,
  priceRangeError,
} from '../../lib/listingOptions'
import { useDebouncedValue } from '../../lib/useDebouncedValue'
import { BUSINESS_TYPES } from '../../lib/validators'

function formatMoney(value) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2 }).format(value)
}

function formatPickupTime(value) {
  return new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function formatDhakaDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

function formatDhakaDateTime(value) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function ReviewList({ reviews }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {reviews.map((review, index) => (
        <blockquote
          key={`${review.reviewedAt}-${index}`}
          className="rounded-md bg-surface-sunken p-3 text-small"
        >
          <p aria-label={`${review.rating} out of 5 stars`}>
            <span aria-hidden="true">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
            <span className="ml-2">{review.rating}/5</span>
          </p>
          <p className="mt-1">{review.review}</p>
          <footer className="mt-2 text-muted">
            {review.customerName} · {formatDhakaDate(review.reviewedAt)}
          </footer>
        </blockquote>
      ))}
    </div>
  )
}

function ReviewForm({ order, partnerName, onSubmitted }) {
  const [rating, setRating] = useState(0)
  const [review, setReview] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submitReview(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await api(`/api/customer/orders/${order.id}/review`, {
        method: 'POST',
        body: { rating, review },
      })
      await onSubmitted()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submitReview} className="space-y-3 rounded-md bg-surface-sunken p-4">
      <h4 className="text-label">Rate {partnerName}</h4>
      <div className="flex gap-1" role="group" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
            aria-pressed={rating === value}
            onClick={() => setRating(value)}
            className={`rounded-sm px-1 text-heading focus-visible:outline-2 focus-visible:outline-ink ${value <= rating ? 'text-ink' : 'text-muted'}`}
          >
            ★
          </button>
        ))}
      </div>
      <Field
        id={`review-${order.id}`}
        label="Short review"
        as="textarea"
        rows={3}
        maxLength={500}
        value={review}
        onChange={(event) => setReview(event.target.value)}
        hint={`${review.length}/500 characters`}
        required
      />
      <Alert>{error}</Alert>
      <Button type="submit" loading={saving} disabled={!rating || !review.trim()}>
        Submit review
      </Button>
    </form>
  )
}

function CustomerOrderCard({ order, onReviewSubmitted, showReviewDetails = false, onReorder, onCancel, cancelPending = false, cancelling, cancelError, onCancelConfirm, onCancelDismiss }) {
  const partnerName = order.partner?.businessName || 'SaveBite partner'
  const items = order.items?.length
    ? order.items.map((item) => `${item.listing?.itemName || 'Food item'} × ${item.quantity}`)
    : [`${order.quantity} item${order.quantity === 1 ? '' : 's'}`]

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-title">{partnerName}</h3>
          <p className="text-small text-muted">Pickup {formatDhakaDateTime(order.pickupAt)}</p>
        </div>
        <StatusBadge status={order.status} tone="olive" />
      </div>
      <ul className="list-inside list-disc text-body">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="text-small text-muted">
        Service fee {formatMoney(order.serviceFee ?? 0)}
      </p>
      <p className="text-small text-muted">
        Total {formatMoney(order.totalPrice)}
      </p>
      {order.voucherDiscount > 0 && <p className="text-small text-muted">Voucher discount {formatMoney(order.voucherDiscount)}</p>}
      {order.status === 'rejected' ? (
        <p className="text-small text-muted">This reservation was rejected. No payment was taken.</p>
      ) : (
        <p className="text-small text-muted">You saved {formatMoney(order.totalSavings || 0)}.</p>
      )}
      {order.pickupCode && ['active', 'confirmed'].includes(order.status) && (
        <p className="text-small text-muted">Pickup code: <strong className="text-ink">{order.pickupCode}</strong></p>
      )}
      {order.status === 'cancelled' && order.cancelledAt && (
        <p className="text-small text-muted">Cancelled {formatDhakaDateTime(order.cancelledAt)}. The food was returned to the shop.</p>
      )}
      {onCancel && order.canCancel && (
        <div className="space-y-2">
          {cancelPending ? (
            <>
              <Alert tone="warning">Cancelling returns your reserved quantity to this listing and frees your pickup place.</Alert>
              <Alert>{cancelError}</Alert>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={onCancelDismiss} disabled={cancelling}>Keep reservation</Button>
                <Button variant="secondary" onClick={onCancelConfirm} loading={cancelling}>Confirm cancellation</Button>
              </div>
            </>
          ) : (
            <Button variant="secondary" onClick={onCancel}>Cancel reservation</Button>
          )}
          <p className="text-small text-muted">Free cancellation until {formatDhakaDateTime(order.cancelDeadline)}.</p>
        </div>
      )}
      {onCancel && !order.canCancel && ['active', 'confirmed'].includes(order.status) && (
        <p className="text-small text-muted">Cancellation closed (less than 1 hour before pickup).</p>
      )}
      {onReorder && ['completed', 'noShow', 'cancelled', 'rejected'].includes(order.status) && (
        <Button variant="secondary" onClick={() => onReorder(order)}>Reorder</Button>
      )}
      {showReviewDetails && order.status === 'completed' && order.rating == null && order.canReview && (
        <ReviewForm order={order} partnerName={partnerName} onSubmitted={onReviewSubmitted} />
      )}
      {showReviewDetails && order.rating != null && (
        <div className="rounded-md bg-surface-sunken p-4">
          <p className="text-label" aria-label={`${order.rating} out of 5 stars`}>
            <span aria-hidden="true">{'★'.repeat(order.rating)}{'☆'.repeat(5 - order.rating)}</span>
            <span className="ml-2">{order.rating}/5</span>
          </p>
          {order.review && <p className="mt-2 text-body">{order.review}</p>}
          {order.reviewedAt && <p className="mt-1 text-small text-muted">Reviewed {formatDhakaDate(order.reviewedAt)}</p>}
        </div>
      )}
    </Card>
  )
}

function ListingCard({ listing, prefs, maxQuantity, cartItem, onAdd, onRemove }) {
  const conflicts = allergenLabels(allergenConflicts(listing, prefs))
  const [allergenAcknowledged, setAllergenAcknowledged] = useState(Boolean(cartItem))
  const firstAvailable = listing.slots.find((slot) => !slot.isFull)
  const [pickupAt, setPickupAt] = useState(() => (
    cartItem?.pickupAt || (firstAvailable ? new Date(firstAvailable.startsAt).toISOString() : '')
  ))
  const [quantity, setQuantity] = useState(() => String(cartItem?.quantity || 1))
  const [error, setError] = useState('')
  const maxAvailable = Math.min(maxQuantity, listing.quantity)
  const selectedSlotAvailable = listing.slots.some(
    (slot) => !slot.isFull && new Date(slot.startsAt).toISOString() === pickupAt,
  )

  function submitToCart(event) {
    event.preventDefault()
    setError('')
    const itemQuantity = Number(quantity)
    if (!Number.isInteger(itemQuantity) || itemQuantity < 1 || itemQuantity > maxAvailable) {
      setError(`Choose between 1 and ${maxAvailable} units`)
      return
    }
    if (!selectedSlotAvailable) {
      setError('Choose an available pickup slot')
      return
    }
    if (conflicts.length && !allergenAcknowledged) {
      setError('Confirm the allergen warning first')
      return
    }
    onAdd({
      listingId: String(listing.id),
      itemName: listing.itemName,
      photoUrl: listing.photoUrl,
      quantity: itemQuantity,
      pickupAt,
      unitPrice: listing.salePrice,
      partner: listing.partner,
      partnerId: String(listing.partner._id || listing.partner.id),
    })
  }

  return (
    <Card className="space-y-4">
      <img src={listing.photoUrl} alt={listing.itemName} loading="lazy" className="h-48 w-full rounded-md object-cover" />
      <div>
        <h3 className="text-title">{listing.itemName}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategoryTag category={listing.category} />
          <DietMark dietType={listing.dietType} />
          {listing.halal && <HalalTag />}
          {matchesNeeds(listing, prefs) && <MatchTag />}
        </div>
        {listing.allergens?.length > 0 && (
          <p className="mt-2 text-small text-ink">Contains {allergenLabels(listing.allergens).join(', ')}</p>
        )}
        <p className="mt-2 text-body text-muted">{listing.partner.area}</p>
        <p className="mt-1 text-small text-muted">{listing.partner.address}</p>
        <p className="mt-2 text-small text-muted">
          {listing.pickupSlotMinutes ?? 15}-minute slots follow the partner’s open days and hours through expiration
        </p>
        <p className="mt-1 text-small text-ink">Pickup by {formatDhakaDateTime(listing.pickupEnd)}</p>
      </div>
      <p className="text-label">
        {formatMoney(listing.salePrice)}
        {' · '}
        <span className="font-normal text-muted line-through">{formatMoney(listing.originalPrice)}</span>
        {' · '}
        {listing.quantity} units left
      </p>
      <form onSubmit={submitToCart} className="space-y-3">
        <Field
          id={`pickup-${listing.id}`}
          label="Pickup slot"
          as="select"
          value={pickupAt}
          onChange={(event) => setPickupAt(event.target.value)}
          required
        >
          <option value="" disabled>Select a pickup slot</option>
          {listing.slots.map((slot) => {
            const startsAt = new Date(slot.startsAt).toISOString()
            return (
              <option key={startsAt} value={startsAt} disabled={slot.isFull}>
                {formatPickupTime(startsAt)}–{formatPickupTime(new Date(Math.min(
                  new Date(startsAt).getTime() + (listing.pickupSlotMinutes ?? 15) * 60 * 1000,
                  new Date(listing.pickupEnd).getTime(),
                )))}
                {slot.isFull ? ' · Slot full' : ` · ${slot.capacity - slot.reservedCount} spots`}
              </option>
            )
          })}
        </Field>
        <Field
          id={`quantity-${listing.id}`}
          label="Quantity"
          type="number"
          min="1"
          max={maxAvailable}
          step="1"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
        />
        {conflicts.length > 0 && (
          <div className="space-y-3">
            <Alert tone="warning">
              Contains {conflicts.join(' and ')}, which you saved as {conflicts.length === 1 ? 'an allergen' : 'allergens'}.
            </Alert>
            <Checkbox checked={allergenAcknowledged} onChange={(event) => setAllergenAcknowledged(event.target.checked)}>
              I understand this contains {conflicts.join(' and ')}
            </Checkbox>
          </div>
        )}
        <Alert>{error}</Alert>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!selectedSlotAvailable || (conflicts.length > 0 && !allergenAcknowledged)}>
            {cartItem ? 'Update cart' : 'Add to cart'}
          </Button>
          {cartItem && (
            <Button type="button" variant="secondary" onClick={() => onRemove(listing.id)}>
              Remove
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}

function groupListingsByPartner(listings) {
  const groups = new Map()
  for (const listing of listings) {
    const partnerId = String(listing.partner._id || listing.partner.id)
    if (!groups.has(partnerId)) groups.set(partnerId, { partner: listing.partner, listings: [] })
    groups.get(partnerId).listings.push(listing)
  }
  return [...groups.values()]
}

function groupCartByShopAndSlot(items) {
  const groups = new Map()
  for (const item of items) {
    const key = `${item.partnerId}:${new Date(item.pickupAt).toISOString()}`
    if (!groups.has(key)) {
      groups.set(key, { partner: item.partner, pickupAt: item.pickupAt, items: [] })
    }
    groups.get(key).items.push(item)
  }
  return [...groups.values()]
}

export default function CustomerDashboard() {
  const { user } = useAuth()
  const location = useLocation()
  const isReviewsView = location.pathname.endsWith('/reviews')
  const isShopsView = location.pathname.endsWith('/shops')
  const isOrdersView = location.pathname.endsWith('/orders')
  const isSearchView = location.pathname.endsWith('/search')
  const [listings, setListings] = useState([])
  const [areas, setAreas] = useState([])
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [maxQuantity, setMaxQuantity] = useState(3)
  const [serviceFee, setServiceFee] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [cart, setCart] = useState({})
  const [availableVouchers, setAvailableVouchers] = useState([])
  const [selectedVoucherId, setSelectedVoucherId] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [cartError, setCartError] = useState('')
  const [orders, setOrders] = useState([])
  const [reserving, setReserving] = useState(false)
  const [customerOrders, setCustomerOrders] = useState([])
  const [ordersError, setOrdersError] = useState('')
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [orderTab, setOrderTab] = useState('active')
  const [cancelOrderId, setCancelOrderId] = useState('')
  const [cancellingOrder, setCancellingOrder] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [cancelNotice, setCancelNotice] = useState('')
  const [reorderNotice, setReorderNotice] = useState(null)

  // Filters only apply on the search page; Home and Shops always show everything.
  // Waiting 300 ms after the last change keeps typing from firing one request per key.
  const debouncedFilters = useDebouncedValue(filters, 300)
  const priceError = priceRangeError(debouncedFilters)
  // null = impossible price range: keep the current results instead of searching
  const searchQuery = !isSearchView ? '' : priceError ? null : buildSearchQuery(debouncedFilters)
  const latestRequest = useRef(0)

  const loadListings = useCallback(async () => {
    if (searchQuery === null) return
    const requestId = ++latestRequest.current
    try {
      const result = await api(`/api/listings${searchQuery}`)
      if (requestId !== latestRequest.current) return // a newer search is already on its way
      setLoadError('')
      setListings(result.listings)
      setAreas(result.areas || [])
      setMaxQuantity(result.maxQuantityPerOrder)
      setServiceFee(result.serviceFee)
    } catch (error) {
      if (requestId === latestRequest.current) setLoadError(error.message)
    } finally {
      if (requestId === latestRequest.current) setLoading(false)
    }
  }, [searchQuery])

  const loadOrders = useCallback(async () => {
    try {
      const result = await api('/api/customer/orders')
      setCustomerOrders(result.orders)
      setOrdersError('')
    } catch (error) {
      setOrdersError(error.message)
    } finally {
      setOrdersLoading(false)
    }
  }, [])

  const loadVouchers = useCallback(async () => {
    try {
      const result = await api('/api/customer/rewards')
      setAvailableVouchers(result.vouchers.filter((voucher) => voucher.status === 'available'))
    } catch {
      setAvailableVouchers([])
    }
  }, [])

  async function confirmCancelOrder(orderId) {
    setCancellingOrder(true)
    setCancelError('')
    try {
      await api(`/api/customer/orders/${orderId}/cancel`, { method: 'PATCH', body: {} })
      setCancelOrderId('')
      setCancelNotice('Reservation cancelled. The available quantity and pickup place have been restored.')
      await Promise.all([loadOrders(), loadListings(), loadVouchers()])
    } catch (error) {
      setCancelError(error.message)
    } finally {
      setCancellingOrder(false)
    }
  }

  // Reorder = put what is still available from a past order, from the same shop, into the cart.
  // A closed listing is matched by shop and item name; the customer then reviews the cart and reserves.
  function reorder(order) {
    const partnerId = String(order.partner?._id || order.partner?.id || '')
    const shopName = order.partner?.businessName || 'this shop'
    const added = []
    const unavailable = []
    const allergic = []
    let pickupAt = ''

    for (const line of order.lines || []) {
      const listing = listings.find((candidate) => String(candidate.id) === line.listingId)
        || listings.find((candidate) => (
          String(candidate.partner._id || candidate.partner.id) === partnerId
          && candidate.itemName.trim().toLowerCase() === line.itemName.trim().toLowerCase()
        ))
      const slots = listing?.slots.filter((slot) => !slot.isFull) || []
      if (!listing || slots.length === 0) {
        unavailable.push(line.itemName)
        continue
      }
      if (allergenConflicts(listing, user.dietaryPreferences).length) {
        allergic.push(line.itemName)
        continue
      }
      // Keep every item on one pickup time when its slots allow it, so the cart makes a single order.
      const slot = slots.find((candidate) => candidate.startsAt === pickupAt) || slots[0]
      pickupAt ||= slot.startsAt
      updateCart({
        listingId: String(listing.id),
        itemName: listing.itemName,
        photoUrl: listing.photoUrl,
        quantity: Math.max(1, Math.min(line.quantity, listing.quantity, maxQuantity)),
        pickupAt: new Date(slot.startsAt).toISOString(),
        unitPrice: listing.salePrice,
        partner: listing.partner,
        partnerId,
      })
      added.push(listing.itemName)
    }

    const problems = [
      unavailable.length ? `Not available right now: ${unavailable.join(', ')}.` : '',
      allergic.length ? `Not added because it contains an allergen you saved: ${allergic.join(', ')}. Add it from the shop page after reading the warning.` : '',
    ].filter(Boolean).join(' ')

    if (added.length === 0) {
      setReorderNotice({ tone: 'warning', message: `Nothing from this order can be added right now. ${problems}`.trim(), browse: true, shopName })
    } else {
      setReorderNotice({
        tone: problems ? 'warning' : 'success',
        message: `Added ${added.join(', ')} from ${shopName} to your cart. Choose pickup times and reserve in the cart. ${problems}`.trim(),
      })
    }
  }

  useEffect(() => {
    // This async fetch mirrors API data into the mounted view.
    // oxlint-disable-next-line react/set-state-in-effect
    loadListings()
  }, [loadListings])

  useEffect(() => {
    // Load picked-up orders so customers can submit an eligible review.
    // oxlint-disable-next-line react/set-state-in-effect
    loadOrders()
  }, [loadOrders])

  useEffect(() => {
    // Refresh usable vouchers when the marketplace opens.
    // oxlint-disable-next-line react/set-state-in-effect
    loadVouchers()
  }, [loadVouchers])

  useEffect(() => {
    const refreshOnFocus = () => {
      loadListings()
      loadOrders()
    }
    window.addEventListener('focus', refreshOnFocus)
    return () => window.removeEventListener('focus', refreshOnFocus)
  }, [loadListings, loadOrders, loadVouchers])

  function changeFilters(patch) {
    setFilters((current) => ({ ...current, ...patch }))
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS)
  }

  function updateCart(item) {
    setCart((current) => ({ ...current, [item.listingId]: item }))
    setCartError('')
    setCartOpen(true)
  }

  function removeFromCart(listingId) {
    if (Object.keys(cart).length === 1) setSelectedVoucherId('')
    setCart((current) => {
      const next = { ...current }
      delete next[listingId]
      return next
    })
  }

  async function reserveCart() {
    const items = Object.values(cart)
    if (!items.length) return
    setReserving(true)
    setCartError('')
    setOrders([])
    try {
      const result = await api('/api/listings/reservations', {
        method: 'POST',
        body: {
          items: items.map(({ listingId, pickupAt, quantity }) => ({ listingId, pickupAt, quantity })),
          ...(selectedVoucherId && { voucherId: selectedVoucherId }),
        },
      })
      setOrders(result.orders)
      setCart({})
      setSelectedVoucherId('')
      setCartOpen(false)
      await Promise.all([loadListings(), loadOrders(), loadVouchers()])
    } catch (error) {
      setCartError(error.message)
    } finally {
      setReserving(false)
    }
  }

  const cartItems = Object.values(cart)
  const cartGroups = groupCartByShopAndSlot(cartItems)
  const cartSubtotal = cartItems.reduce(
  (sum, item) => sum + item.unitPrice * item.quantity,
  0,
)

const selectedVoucher = availableVouchers.find(
  (voucher) => voucher._id === selectedVoucherId,
)

const cartVoucherDiscount = cartGroups.length === 1
  ? Math.min(selectedVoucher?.amount || 0, cartSubtotal)
  : 0

const cartServiceFee = (serviceFee ?? 0) * cartGroups.length

const cartGrandTotal = Math.round(
  (cartSubtotal - cartVoucherDiscount + cartServiceFee) * 100,
) / 100
  const businesses = groupListingsByPartner(listings)
  const reviewOrders = isReviewsView
    ? customerOrders.filter(
      (order) => order.status === 'completed' && (order.rating != null || order.canReview),
    )
    : customerOrders
  const orderTabStatuses = {
    active: ['active', 'confirmed'],
    completed: ['completed'],
    missed: ['noShow'],
    cancelled: ['cancelled'],
    rejected: ['rejected'],
  }
  const visibleOrders = isOrdersView
    ? reviewOrders.filter((order) => orderTabStatuses[orderTab].includes(order.status))
    : reviewOrders
  const showOrders = !isShopsView && !isSearchView
  const showListings = !isReviewsView && !isOrdersView

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 pb-24">
      <h1 className="text-display">
        {isReviewsView ? 'Reviews' : isShopsView ? 'Shops & Restaurants' : isOrdersView ? 'Your orders' : isSearchView ? 'Search food' : `Hi, ${user.name.split(' ')[0]}`}
      </h1>
      <p className="mt-1 text-body text-muted">
        {isReviewsView
          ? 'Review eligible picked-up orders and see the reviews you have submitted.'
          : isSearchView
            ? 'Filter surplus food by area, price, category, diet and pickup time. Soonest pickup deadline first.'
          : isShopsView
              ? 'Browse available food from local shops and restaurants.'
            : isOrdersView
              ? 'Track your reservations, pickup codes, and order updates.'
            : 'Find surplus meals near you and pick them up at a discount.'}
      </p>
      {isShopsView && (
        <p className="mt-2 text-small text-muted">
          After pickup, rate a shop or restaurant from{' '}
          <Link to="/customer/reviews" className="text-ink underline underline-offset-2">Reviews</Link>.
        </p>
      )}

      {!isReviewsView && !isShopsView && !isOrdersView && !isSearchView && <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <StatCard tone="olive" title="Plan:">
          <span className="text-title capitalize">{user.plan}</span>
        </StatCard>
        <StatCard tone="blue" title="Email:">
          <span className="break-all text-label">{user.email}</span>
        </StatCard>
        <StatCard tone="blue" title="Phone:">
          <span className="text-label">{user.phone}</span>
        </StatCard>
      </div>}

      {!isReviewsView && !isShopsView && !isOrdersView && orders.length > 0 && (
        <section className="mt-8 space-y-3" aria-label="Confirmed orders">
          <Alert tone="success">
            <p className="text-label">Reservation confirmed. Each shop and pickup time has its own order.</p>
            {orders.map((order) => (
              <p key={order.id} className="mt-1">
                Pickup code: <strong>{order.pickupCode}</strong> · {order.quantity} units · {formatMoney(order.totalPrice)}
                {' · '}Service fee: {formatMoney(order.serviceFee ?? 0)}
              </p>
            ))}
          </Alert>
        </section>
      )}

      {showOrders && <section className="mt-8 space-y-4" aria-labelledby="customer-orders-heading">
        <div>
          <h2 id="customer-orders-heading" className="text-heading">{isReviewsView ? 'Your reviews' : 'Your orders'}</h2>
          <p className="mt-1 text-body text-muted">
            {isReviewsView
              ? 'Submitted reviews and eligible orders are shown here.'
              : 'Reservation status and pickup details.'}
          </p>
        </div>
        <Alert>{ordersError}</Alert>
        {isOrdersView && <>
          <Alert tone="success">{cancelNotice}</Alert>
          <Alert tone={reorderNotice?.tone || 'info'}>
            {reorderNotice && (
              <>
                {reorderNotice.message}
                {reorderNotice.browse && (
                  <> <Link to="/customer/shops" className="font-medium underline">Browse {reorderNotice.shopName} and other shops</Link></>
                )}
              </>
            )}
          </Alert>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order history">
            {[
              ['active', 'Active'], ['completed', 'Completed'], ['missed', 'Missed'], ['cancelled', 'Cancelled'], ['rejected', 'Rejected'],
            ].map(([key, label]) => {
              const count = customerOrders.filter((order) => orderTabStatuses[key].includes(order.status)).length
              return <Button key={key} type="button" variant={orderTab === key ? 'primary' : 'secondary'} role="tab" aria-selected={orderTab === key} onClick={() => setOrderTab(key)}>
                {label} ({count})
              </Button>
            })}
          </div>
        </>}
        {ordersLoading ? (
          <p className="text-body text-muted">Loading your orders…</p>
        ) : visibleOrders.length === 0 ? (
          <EmptyState>
            {isReviewsView
              ? 'Your submitted reviews and eligible picked-up orders will appear here.'
              : isOrdersView
                ? 'Your reservations and order updates will appear here.'
                : 'Your orders and updates will appear here.'}
          </EmptyState>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {visibleOrders.map((order) => (
              <CustomerOrderCard
                key={order.id}
                order={order}
                onReviewSubmitted={loadOrders}
                showReviewDetails={isReviewsView}
                onReorder={isOrdersView ? reorder : undefined}
                onCancel={isOrdersView ? () => { setCancelOrderId(order.id); setCancelError('') } : undefined}
                cancelPending={isOrdersView && cancelOrderId === order.id}
                cancelling={cancellingOrder}
                cancelError={cancelError}
                onCancelConfirm={() => confirmCancelOrder(order.id)}
                onCancelDismiss={() => { setCancelOrderId(''); setCancelError('') }}
              />
            ))}
          </div>
        )}
      </section>}

      {showListings && <section className="mt-8 space-y-4">
        {isSearchView && (
          <ListingFilters filters={filters} areas={areas} onChange={changeFilters} onClear={clearFilters} />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading" aria-live="polite">
            {isSearchView
              ? (loading ? 'Results' : `${listings.length} result${listings.length === 1 ? '' : 's'}`)
              : isShopsView ? 'Available shops and restaurants' : 'Available food'}
          </h2>
          <Button variant="secondary" onClick={loadListings}>Refresh listings</Button>
        </div>
        <div>
          {!isShopsView && <p className="mt-1 text-body text-muted">Choose quantities per item. Pickup places are shared across each shop’s items.</p>}
        </div>
        <Alert>{loadError}</Alert>
        {loading ? (
          <p className="text-body text-muted">Loading available food…</p>
        ) : listings.length === 0 ? (
          <EmptyState>
            {isSearchView && activeFilterCount(filters) > 0 ? (
              <div className="space-y-3">
                <p className="text-title text-ink">No results found</p>
                <p>Nothing matches the selected filters. Try widening them.</p>
                <Button type="button" variant="secondary" onClick={clearFilters}>Clear filters</Button>
              </div>
            ) : (
              'No active listings are available right now.'
            )}
          </EmptyState>
        ) : isSearchView ? (
          // One flat list so the soonest pickup deadline stays first across all shops.
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {listings.map((listing) => (
              <ListingCard
                key={`${listing.id}-${debouncedFilters.pickupTime}`}
                listing={listing}
                prefs={user.dietaryPreferences}
                maxQuantity={maxQuantity}
                cartItem={cart[String(listing.id)]}
                onAdd={updateCart}
                onRemove={removeFromCart}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {businesses.map(({ partner, listings: partnerListings }) => (
              <section key={String(partner._id || partner.id)} className="space-y-4">
                <div className="flex items-center gap-4">
                  {partner.photoUrl && (
                    <img
                      src={partner.photoUrl}
                      alt={`${partner.businessName} shop`}
                      loading="lazy"
                      className="h-20 w-20 rounded-lg object-cover"
                    />
                  )}
                  <div>
                    <h3 className="text-title">{partner.businessName}</h3>
                    <p className="text-body text-muted">
                      {BUSINESS_TYPES.find((type) => type.value === partner.businessType)?.label || partner.businessType}
                      {' · '}
                      {partner.area}
                    </p>
                    <p className="mt-1 text-small text-ink">
                      {partner.ratingSummary.reviewCount
                        ? `${partner.ratingSummary.averageRating.toFixed(1)} / 5 · ${partner.ratingSummary.reviewCount} review${partner.ratingSummary.reviewCount === 1 ? '' : 's'}`
                        : 'No reviews yet'}
                    </p>
                  </div>
                </div>
                {partner.ratingSummary.reviews.length > 0 && (
                  <ReviewList reviews={partner.ratingSummary.reviews} />
                )}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {partnerListings.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                prefs={user.dietaryPreferences}
                      maxQuantity={maxQuantity}
                      cartItem={cart[String(listing.id)]}
                      onAdd={updateCart}
                      onRemove={removeFromCart}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>}

      <aside className="fixed bottom-4 left-4 z-50 flex w-[calc(100vw-2rem)] flex-col items-start gap-3 sm:w-96">
        {cartOpen && (
          <div
            id="customer-cart-panel"
            role="region"
            aria-labelledby="customer-cart-heading"
            className="glass max-h-[70vh] w-full overflow-y-auto rounded-lg p-4"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="customer-cart-heading" className="text-title">Your cart:</h2>
                <p className="mt-1 text-small text-muted">
                  {cartItems.length} item{cartItems.length === 1 ? '' : 's'} · orders split by shop and pickup time.
                </p>
              </div>
              <button
                type="button"
                className="rounded-full px-3 py-1 text-small text-ink hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-ink"
                onClick={() => setCartOpen(false)}
              >
                Close
              </button>
            </div>
            {cartGroups.length === 0 ? (
              <EmptyState>Add food items to see them here.</EmptyState>
            ) : (
              <div className="space-y-3">
                {cartGroups.map((group) => (
                  <div key={`${group.partner.businessName}-${group.pickupAt}`} className="rounded-md bg-surface-sunken p-3">
                    <div className="flex items-center gap-3">
                      {group.partner.photoUrl && (
                        <img src={group.partner.photoUrl} alt="" className="h-10 w-10 rounded-md object-cover" />
                      )}
                      <div>
                        <h3 className="text-label">{group.partner.businessName}</h3>
                        <p className="text-small text-muted">Pickup {new Date(group.pickupAt).toLocaleString('en-GB')}</p>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {group.items.map((item) => (
                        <li key={item.listingId} className="flex items-center justify-between gap-3 text-small">
                          <span className="flex min-w-0 items-center gap-2">
                            {item.photoUrl && <img src={item.photoUrl} alt="" className="h-9 w-9 rounded-sm object-cover" />}
                            <span className="min-w-0">{item.itemName} × {item.quantity}</span>
                          </span>
                          <span className="shrink-0">{formatMoney(item.unitPrice * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {availableVouchers.length > 0 && (
                  <div className="space-y-2">
                    <Field
                      id="cartVoucher"
                      label="Discount voucher"
                      as="select"
                      value={selectedVoucherId}
                      onChange={(event) => setSelectedVoucherId(event.target.value)}
                    >
                      <option value="">Do not use a voucher</option>
                      {availableVouchers.map((voucher) => (
                        <option key={voucher._id} value={voucher._id}>{formatMoney(voucher.amount)} · {voucher.code}</option>
                      ))}
                    </Field>
                    {cartGroups.length !== 1 && <p className="text-small text-muted">A voucher can be used when the cart has one shop and pickup time.</p>}
                  </div>
                )}
                <div className="space-y-2 rounded-md bg-surface-sunken p-3 text-small">
  <div className="flex justify-between">
    <span>Food subtotal</span>
    <span>{formatMoney(cartSubtotal)}</span>
  </div>

  {cartVoucherDiscount > 0 && (
    <div className="flex justify-between">
      <span>Voucher discount</span>
      <span>-{formatMoney(cartVoucherDiscount)}</span>
    </div>
  )}

  <div className="flex justify-between">
    <span>Service fee</span>
    <span>
      {serviceFee == null
        ? 'Unavailable'
        : formatMoney(cartServiceFee)}
    </span>
  </div>

  {serviceFee === 0 && user.plan === 'plus' && (
    <p className="text-muted">
      Service fee waived with Plus membership.
    </p>
  )}

  <div className="flex justify-between border-t pt-2 font-semibold">
    <span>Estimated total payable at pickup</span>
    <span>
      {serviceFee == null
        ? 'Unavailable'
        : formatMoney(cartGrandTotal)}
    </span>
  </div>
</div>
                <Alert>{cartError}</Alert>
                <Button
                  className="w-full"
                  loading={reserving}
                  disabled={serviceFee == null || Boolean(selectedVoucherId && cartGroups.length !== 1)}
                  onClick={reserveCart}
                >
                  Reserve {cartItems.length} item{cartItems.length === 1 ? '' : 's'}
                </Button>
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          aria-controls="customer-cart-panel"
          aria-expanded={cartOpen}
          aria-label={`Cart, ${cartItems.length} item${cartItems.length === 1 ? '' : 's'}`}
          className="inline-flex items-center gap-3 rounded-full bg-ink px-5 py-3 text-label text-on-ink hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-accent"
          onClick={() => setCartOpen((open) => !open)}
        >
          <Icon name="cart" size={20} />
          <span>Cart</span>
          <span className="grid min-w-6 place-items-center rounded-full bg-surface px-2 py-1 text-small text-ink">
            {cartItems.length}
          </span>
        </button>
      </aside>
    </div>
  )
}
