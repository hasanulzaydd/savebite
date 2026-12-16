import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Card, Chip, EmptyState, Field, StatCard, StatusBadge, TimePill } from '../../components/ui'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { Link } from 'react-router-dom'
import BusinessPerformance from '../../components/BusinessPerformance'
import ExpenseManager from '../../components/ExpenseManager'
import ListingForm from './ListingForm'
import PartnerLocationPicker from '../../components/PartnerLocationPicker'

function localMonth() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dhaka' }).format(new Date()).slice(0, 7)
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2 }).format(value)
}

function toProfileValues(partner) {
  const openingSchedule = partner.openingSchedule || {}
  return {
    businessName: partner.businessName || '',
    photoUrl: partner.photoUrl || '',
    address: partner.address || '',
    area: partner.area || '',
    openingSchedule: {
      openTime: openingSchedule.openTime || '',
      closeTime: openingSchedule.closeTime || '',
      closedDays: openingSchedule.closedDays || [],
    },
    pickupInstructions: partner.pickupInstructions || '',
    bagFee: String(partner.bagFee ?? 0),
    foodBoxFee: String(partner.foodBoxFee ?? 0),
  }
}

const WEEKDAYS = [
  { value: 'sunday', label: 'Sunday' },
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
]

function ProfileForm({ partner, onSaved }) {
  const [values, setValues] = useState(() => toProfileValues(partner))
  const [locationPickerOpen, setLocationPickerOpen] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  function onChange(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function updateOpeningSchedule(field, value) {
    setValues((current) => ({
      ...current,
      openingSchedule: { ...current.openingSchedule, [field]: value },
    }))
  }

  function onLocationSaved(updatedPartner) {
    setValues((current) => ({
      ...current,
      address: updatedPartner.address,
      area: updatedPartner.area,
    }))
    onSaved(updatedPartner)
  }

  function toggleClosedDay(day) {
    const closedDays = values.openingSchedule.closedDays.includes(day)
      ? values.openingSchedule.closedDays.filter((closedDay) => closedDay !== day)
      : [...values.openingSchedule.closedDays, day]
    updateOpeningSchedule('closedDays', closedDays)
  }

  async function onSubmit(event) {
    event.preventDefault()
    setErrors({})
    setFormError('')
    setSaving(true)
    try {
      const result = await api('/api/partner/profile', { method: 'PUT', body: values })
      onSaved(result.partner)
    } catch (error) {
      setFormError(error.message)
      setErrors(error.fields || {})
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <h2 className="mb-4 text-title">Business profile:</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <Alert>{formError}</Alert>
        {(!partner.location || partner.location.lat == null || partner.location.lng == null) && (
          <Alert tone="warning">
            Your shop is not on the nearby map yet. Choose and save its point on the map below.
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="businessName" label="Business name" value={values.businessName} onChange={onChange} error={errors.businessName} required />
          <Field id="photoUrl" label="Shop photo URL" type="url" value={values.photoUrl} onChange={onChange} error={errors.photoUrl} hint="Use a direct HTTP or HTTPS image URL." />
          <Field id="area" label="Area" value={values.area} onChange={onChange} error={errors.area} required />
          <Field id="address" label="Address" value={values.address} onChange={onChange} error={errors.address} required />
          <div className="space-y-3 sm:col-span-2">
            <Button
              type="button"
              variant="secondary"
              aria-expanded={locationPickerOpen}
              onClick={() => setLocationPickerOpen((open) => !open)}
            >
              {locationPickerOpen ? 'Close location map' : 'Choose location on map'}
            </Button>
            {locationPickerOpen && (
              <PartnerLocationPicker
                partner={partner}
                onSaved={onLocationSaved}
              />
            )}
          </div>
          <Field
            id="openTime"
            label="Opens at"
            type="time"
            value={values.openingSchedule.openTime}
            onChange={(event) => updateOpeningSchedule('openTime', event.target.value)}
            error={errors['openingSchedule.openTime']}
            required
          />
          <Field
            id="closeTime"
            label="Closes at"
            type="time"
            value={values.openingSchedule.closeTime}
            onChange={(event) => updateOpeningSchedule('closeTime', event.target.value)}
            error={errors['openingSchedule.closeTime']}
            required
          />
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-small font-medium text-ink">Open days</legend>
            <p className="text-small text-muted">These hours apply every day. Turn off any days your business is closed.</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => {
                const isOpen = !values.openingSchedule.closedDays.includes(day.value)
                return (
                  <Chip
                    key={day.value}
                    active={isOpen}
                    aria-pressed={isOpen}
                    onClick={() => toggleClosedDay(day.value)}
                  >
                    {day.label}
                  </Chip>
                )
              })}
            </div>
            {errors['openingSchedule.closedDays'] && (
              <p className="text-small font-medium text-ink">{errors['openingSchedule.closedDays']}</p>
            )}
          </fieldset>
          <div className="sm:col-span-2">
            <Field id="pickupInstructions" label="Pickup instructions" as="textarea" rows="3" value={values.pickupInstructions} onChange={onChange} error={errors.pickupInstructions} />
          </div>
          <Field id="bagFee" label="Carry bag fee (BDT)" type="number" min="0" max="1000" step="0.01" value={values.bagFee} onChange={onChange} error={errors.bagFee} required />
          <Field id="foodBoxFee" label="Food box fee (BDT)" type="number" min="0" max="1000" step="0.01" value={values.foodBoxFee} onChange={onChange} error={errors.foodBoxFee} required />
          <p className="text-small text-muted sm:col-span-2">Packaging is optional for customers. Each selected package is charged once per cart line.</p>
        </div>
        <Button type="submit" loading={saving}>Save profile</Button>
      </form>
    </Card>
  )
}

function ListingCard({ listing, onEdit, onStatusChange, busy }) {
  const canManage = !listing.firstReservedAt && ['active', 'paused'].includes(listing.status)
  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <img
          src={listing.photoUrl}
          alt={listing.itemName}
          loading="lazy"
          className="h-40 w-full rounded-md object-cover sm:w-48"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-title">{listing.itemName}</h3>
            <StatusBadge status={listing.status} />
          </div>
          <p className="mt-2 text-body text-muted">
            {listing.quantity} units left · {listing.discountPercent}% off
          </p>
          <p className="mt-1 text-body">
            <span className="line-through text-muted">{formatMoney(listing.originalPrice)}</span>
            {' · '}
            <span className="text-label">{formatMoney(listing.salePrice)}</span>
          </p>
          <p className="mt-2 text-small text-muted">
            Pickup {formatDate(listing.pickupStart)}–{formatDate(listing.pickupEnd)}
          </p>
          <p className="mt-1 text-small text-muted">
            {listing.slots?.[0]?.capacity ?? listing.maxCustomersPerSlot} customers per {listing.pickupSlotMinutes ?? 15}-minute slot, shared across this shop's items
          </p>
        </div>
      </div>
      {listing.slots?.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Pickup slot reservations">
          {listing.slots.map((slot) => (
            <TimePill key={slot.startsAt} tone="pink">
              {new Date(slot.startsAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {slot.reservedCount}/{slot.capacity}
            </TimePill>
          ))}
        </div>
      )}
      {listing.firstReservedAt && (
        <p className="text-small text-muted">
          Locked after its first reservation on {formatDate(listing.firstReservedAt)}.
        </p>
      )}
      {canManage && (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => onEdit(listing)}>Edit</Button>
          <Button variant="secondary" loading={busy} onClick={() => onStatusChange(listing)}>
            {listing.status === 'paused' ? 'Resume' : 'Pause'}
          </Button>
        </div>
      )}
    </Card>
  )
}

function PartnerOrderCard({ order, onStatusChange, busy }) {
  const [confirmReject, setConfirmReject] = useState(false)
  const [pickupCode, setPickupCode] = useState('')
  const items = order.items?.length
    ? order.items
    : [{ listing: order.listing, quantity: order.quantity, packagingType: 'none' }]

  return (
    <div className="space-y-3 rounded-md bg-surface-sunken p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-label">
            Order · {order._id.slice(-6).toUpperCase()}
          </h3>
          <p className="text-small text-muted">{order.customer?.name || 'Customer'} · Pickup {formatDate(order.pickupAt)}</p>
        </div>
        <StatusBadge status={order.status} tone="olive" />
      </div>
      <ul className="list-inside list-disc text-body">
        {items.map((item, index) => (
          <li key={`${item.listing?._id || item.listing}-${index}`}>
            {item.listing?.itemName || 'Food item'} × {item.quantity}
            {item.packagingType && item.packagingType !== 'none'
              ? ` · ${item.packagingType === 'bag' ? 'Carry bag' : 'Food box'} (${formatMoney(item.packagingFee || 0)})`
              : ''}
          </li>
        ))}
      </ul>
      {(order.packagingFee || 0) > 0 && <p className="text-small text-muted">Packaging {formatMoney(order.packagingFee)}</p>}
      <p className="text-small text-muted">Total {formatMoney(order.totalPrice ?? order.unitPrice * order.quantity)}</p>
      {order.status === 'active' && <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          loading={busy}
          disabled={!order.canConfirm}
          onClick={() => onStatusChange(order, 'confirmed')}
        >
          Confirm order
        </Button>
        {order.canReject && !confirmReject && (
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmReject(true)}>
            Reject order
          </Button>
        )}
        {confirmReject && (
          <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm order rejection">
            <p className="text-small text-muted">Reject this order and return its items to available stock?</p>
            <Button variant="secondary" loading={busy} onClick={() => onStatusChange(order, 'rejected')}>
              Confirm rejection
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmReject(false)}>
              Keep order
            </Button>
          </div>
        )}
      </div>}
      {order.status === 'confirmed' && !order.canNoShow && (
        <div className="space-y-3">
          <label
            htmlFor={`pickup-${order._id}`}
            className="block text-label"
          >
            Customer pickup code
          </label>

          <input
            id={`pickup-${order._id}`}
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit code"
            value={pickupCode}
            disabled={busy || !order.canComplete}
            onChange={(e) =>
              setPickupCode(
                e.target.value.replace(/\D/g, '').slice(0, 6)
              )
            }
            className="w-full rounded-md border bg-surface p-3"
          />

          <Button
            variant="secondary"
            loading={busy}
            disabled={
              !order.canComplete ||
              pickupCode.length !== 6
            }
            onClick={() =>
              onStatusChange(order, 'completed', pickupCode)
            }
          >
            Verify pickup code
          </Button>

          {!order.canComplete && (
            <p className="text-small text-muted">
              Pickup verification is not currently available.
            </p>
          )}
        </div>
      )}

      {order.canNoShow && (
        <div className="space-y-2">
          <p className="text-small text-muted">
            The pickup window has ended.
            Marking this order as No-Show will not return its
            items to available stock.
          </p>

          <Button
            variant="secondary"
            loading={busy}
            onClick={() => onStatusChange(order, 'noShow')}
          >
            Mark as No-Show
          </Button>
        </div>
      )}
      {order.status === 'completed' && order.rating != null && (
        <div className="rounded-md bg-surface p-3 text-small">
          <p aria-label={`${order.rating} out of 5 stars`}>
            <span aria-hidden="true">{'★'.repeat(order.rating)}{'☆'.repeat(5 - order.rating)}</span>
            <span className="ml-2">{order.rating}/5</span>
          </p>
          {order.review && <p className="mt-1">{order.review}</p>}
        </div>
      )}
    </div>
  )
}

export default function ApprovedDashboard({ partner, setPartner, view }) {
  const [profile, setProfile] = useState(partner)
  const [listings, setListings] = useState([])
  const [orders, setOrders] = useState([])
  const [reviewSummary, setReviewSummary] = useState(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [minimumDiscountPercent, setMinimumDiscountPercent] = useState(20)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingListing, setEditingListing] = useState(null)
  const [showNewListing, setShowNewListing] = useState(false)
  const [busyListingId, setBusyListingId] = useState('')
  const [busyOrderId, setBusyOrderId] = useState('')
  const [refreshingOrders, setRefreshingOrders] = useState(false)
  const [period, setPeriod] = useState('month')
  const [date, setDate] = useState(localMonth)
  const [analytics, setAnalytics] = useState(null)
  const [reportRevision, setReportRevision] = useState(0)
  const validPeriod = period === 'month' ? /^\d{4}-(0[1-9]|1[0-2])$/.test(date) : /^\d{4}$/.test(date)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [analyticsError, setAnalyticsError] = useState('')

  const loadWorkspace = useCallback(async () => {
    setLoadError('')
    try {
      const [profileResult, listingsResult, ordersResult] = await Promise.all([
        api('/api/partner/profile'),
        api('/api/partner/listings'),
        api('/api/partner/orders'),
      ])
      setProfile(profileResult.partner)
      setPartner(profileResult.partner)
      setListings(listingsResult.listings)
      setOrders(ordersResult.orders)
      setMinimumDiscountPercent(listingsResult.minimumDiscountPercent)
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setLoading(false)
    }
  }, [setPartner])

  const refreshOrders = useCallback(async () => {
    setRefreshingOrders(true)
    try {
      const result = await api('/api/partner/orders')
      setOrders(result.orders)
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setRefreshingOrders(false)
    }
  }, [])

  const loadReviews = useCallback(async (showLoading = true) => {
    if (showLoading) setReviewLoading(true)
    setReviewError('')
    try {
      setReviewSummary(await api('/api/partner/reviews'))
    } catch (error) {
      setReviewError(error.message)
    } finally {
      if (showLoading) setReviewLoading(false)
    }
  }, [])

  useEffect(() => {
    // This async fetch mirrors API data into the mounted view.
    // oxlint-disable-next-line react/set-state-in-effect
    loadWorkspace()
  }, [loadWorkspace])

  useEffect(() => {
    if (!['dashboard', 'orders'].includes(view)) return undefined
    const refresh = () => refreshOrders()
    const intervalId = window.setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refresh)
    }
  }, [view, refreshOrders])

  useEffect(() => {
    if (view !== 'reviews') return undefined
    // oxlint-disable-next-line react/set-state-in-effect
    loadReviews()
    const refreshReviews = () => loadReviews(false)
    const intervalId = window.setInterval(refreshReviews, 15000)
    window.addEventListener('focus', refreshReviews)
    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshReviews)
    }
  }, [view, loadReviews])

  useEffect(() => {
    let active = true
    if (!validPeriod || !['dashboard', 'analytics'].includes(view)) return
    api(`/api/partner/analytics?period=${period}&date=${date}`)
      .then((result) => {
        if (active) {
          setAnalyticsError('')
          setAnalytics(result.analytics)
        }
      })
      .catch((error) => {
        if (active) setAnalyticsError(error.message)
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false)
      })
    return () => {
      active = false
    }
  }, [period, date, view, reportRevision, validPeriod])

  function refreshAnalytics() {
    setAnalyticsLoading(true)
    setAnalyticsError('')
    setReportRevision(value => value + 1)
  }

  function onProfileSaved(updatedPartner) {
    setProfile(previous => ({ ...previous, ...updatedPartner }))
    setPartner(updatedPartner)
    setNotice('Business profile saved.')
  }

  function onListingSaved() {
    setEditingListing(null)
    setShowNewListing(false)
    setNotice('Listing saved.')
    loadWorkspace()
  }

  function changePeriod(nextPeriod) {
    if (nextPeriod === period) return
    setAnalyticsLoading(true)
    setAnalyticsError('')
    setPeriod(nextPeriod)
    const year = validPeriod ? date.slice(0, 4) : localMonth().slice(0, 4)
    setDate(nextPeriod === 'year' ? year : year + '-01')
  }

  function changeDate(nextDate) {
    if (nextDate === date) return
    setAnalyticsLoading(true)
    setAnalyticsError('')
    setDate(nextDate)
  }

  async function onStatusChange(listing) {
    const status = listing.status === 'paused' ? 'active' : 'paused'
    setBusyListingId(listing.id)
    setLoadError('')
    try {
      await api(`/api/partner/listings/${listing.id}/status`, { method: 'PATCH', body: { status } })
      setNotice(status === 'paused' ? 'Listing paused.' : 'Listing resumed.')
      await loadWorkspace()
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setBusyListingId('')
    }
  }

  async function onOrderStatusChange(
    order,
    status,
    pickupCode
  ) {
    setBusyOrderId(order._id)
    setLoadError('')

    try {
      await api(`/api/partner/orders/${order._id}/status`, {
        method: 'PATCH',
        body: {
          status,
          ...(status === 'completed' ? { pickupCode } : {}),
        },
      })

      const notices = {
        confirmed: 'Order confirmed.',
        completed: 'Pickup verified. Order completed successfully.',
        rejected: 'Order rejected and its items returned to available stock.',
        noShow: 'Order marked as No-Show. Stock was not returned.',
      }

      setNotice(notices[status])
      await loadWorkspace()
    } catch (error) {
      setLoadError(error.message)
    } finally {
      setBusyOrderId('')
    }
  }

  const currentListings = listings.filter((listing) => ['active', 'paused'].includes(listing.status))
  const historyListings = listings.filter((listing) => ['expired', 'soldOut'].includes(listing.status))
  const showDashboard = view === 'dashboard'
  const schedule = profile.openingSchedule
  const hasOpeningSchedule = Boolean(
    schedule?.openTime
    && schedule?.closeTime
    && schedule.openTime < schedule.closeTime
    && schedule.closedDays?.length < WEEKDAYS.length,
  )

  return (
    <div className="space-y-6">
      <Alert>{loadError}</Alert>
      <Alert tone="success">{notice}</Alert>
      {profile.listingSuspended && (
        <Alert tone="warning">
          New listings are suspended pending admin review. {profile.listingSuspensionReason}.
          {' '}You can still manage existing orders and <Link to="/partner/quality-reports" className="underline">review reports</Link>.
        </Alert>
      )}
      {!hasOpeningSchedule && (showDashboard || view === 'listings') && (
        <Alert tone="warning">
          Set opening and closing times in Business profile before posting listings. Listings will not appear to customers until hours are configured.
        </Alert>
      )}
      {(showDashboard || view === 'profile') && <section id="profile" className="scroll-mt-24">
        <ProfileForm key={profile.id || profile.businessName} partner={profile} onSaved={onProfileSaved} />
      </section>}

      {(showDashboard || view === 'orders') && (
        <section id="orders" className="scroll-mt-24">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title">Pickup orders:</h2>
                <p className="mt-1 text-small text-muted" aria-live="polite">
                  {orders.filter((order) => order.status === 'active').length} awaiting confirmation
                </p>
              </div>
              <Button variant="secondary" loading={refreshingOrders} onClick={refreshOrders}>
                Refresh orders
              </Button>
            </div>
            <p className="mt-1 text-small text-muted">Confirm reservations, reject unavailable orders, and mark confirmed orders picked up.</p>
            {orders.length === 0 ? (
              <p className="mt-4 text-body text-muted">Orders will appear here after customers reserve your listings.</p>
            ) : (
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                {orders.map((order) => (
                  <PartnerOrderCard
                    key={order._id}
                    order={order}
                    onStatusChange={onOrderStatusChange}
                    busy={busyOrderId === order._id}
                  />
                ))}
              </div>
            )}
          </Card>
        </section>
      )}

      {view === 'reviews' && (
        <section aria-labelledby="partner-reviews-heading">
          <Card className="space-y-4">
            <div>
              <h2 id="partner-reviews-heading" className="text-title">Reviews and ratings:</h2>
              <p className="mt-1 text-small text-muted">Reviews customers submitted for their picked-up orders.</p>
            </div>
            <Alert>{reviewError}</Alert>
            {reviewLoading ? (
              <p className="text-body text-muted">Loading reviews…</p>
            ) : reviewSummary?.reviewCount ? (
              <>
                <StatCard
                  tone="olive"
                  title="Rating summary:"
                  value={`${reviewSummary.averageRating.toFixed(1)} / 5`}
                  stats={[{ value: reviewSummary.reviewCount, label: 'Reviews' }]}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  {reviewSummary.reviews.map((review, index) => (
                    <blockquote
                      key={`${review.reviewedAt}-${index}`}
                      className="rounded-md bg-surface-sunken p-4 text-small"
                    >
                      <div className="flex flex-wrap justify-between gap-2">
                        <p className="text-label">{review.customerName}</p>
                        <p className="text-muted">{formatDate(review.reviewedAt)}</p>
                      </div>
                      <p className="mt-2" aria-label={`${review.rating} out of 5 stars`}>
                        <span aria-hidden="true">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
                        <span className="ml-2">{review.rating}/5</span>
                      </p>
                      {review.itemNames.length > 0 && (
                        <p className="mt-1 text-muted">Order: {review.itemNames.join(', ')}</p>
                      )}
                      <p className="mt-2">{review.review}</p>
                    </blockquote>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState>Customer reviews will appear here after a picked-up order is rated.</EmptyState>
            )}
          </Card>
        </section>
      )}

      {(showDashboard || view === 'analytics') && (
        <section id="analytics" className="scroll-mt-24 space-y-5">
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-title">Business analytics:</h2>
                <p className="mt-1 text-small text-muted">Reports follow Bangladesh time. {showDashboard && <Link className="underline" to="/partner/analytics">View trends and expenses</Link>}</p>
              </div>
              <div className="flex gap-2" aria-label="Analytics period">
                <Chip active={period === 'month'} aria-pressed={period === 'month'} onClick={() => {
                  changePeriod('month')
                }}>Month</Chip>
                <Chip active={period === 'year'} aria-pressed={period === 'year'} onClick={() => {
                  changePeriod('year')
                }}>Year</Chip>
              </div>
            </div>
            <div className="mt-4 max-w-xs">
              <Field
                id="analyticsDate"
                label={period === 'month' ? 'Report month' : 'Report year'}
                type={period === 'month' ? 'month' : 'number'}
                min={period === 'year' ? '2000' : undefined}
                max={period === 'year' ? '2100' : undefined}
                value={date}
                onChange={(event) => changeDate(event.target.value)}
              />
            </div>
            {!validPeriod ? (
              <p className="mt-4 text-small">Choose a valid report period.</p>
            ) : analyticsError ? (
              <div className="mt-4 space-y-3">
                <Alert>{analyticsError}</Alert>
                <Button variant="secondary" onClick={refreshAnalytics}>Retry report</Button>
              </div>
            ) : analyticsLoading ? (
              <p role="status" className="mt-4 text-body text-muted">Loading report…</p>
            ) : analytics && (
              <BusinessPerformance analytics={analytics} compact={showDashboard} />
            )}
          </Card>
          {!showDashboard && validPeriod && (
            <ExpenseManager key={period + date} period={period} date={date} onChanged={refreshAnalytics} />
          )}
        </section>
      )}

      {(showDashboard || view === 'listings') && (
        <section id="listings" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-heading">Food listings</h2>
            {!loading && !profile.listingSuspended && !showNewListing && !editingListing && <Button onClick={() => setShowNewListing(true)}>New listing</Button>}
          </div>
          {((showNewListing && !profile.listingSuspended) || editingListing) && (
            <Card>
              <ListingForm
                key={editingListing?.id || 'new'}
                listing={editingListing}
                minimumDiscountPercent={minimumDiscountPercent}
                onSaved={onListingSaved}
                onCancel={() => {
                  setShowNewListing(false)
                  setEditingListing(null)
                }}
              />
            </Card>
          )}
          {loading ? (
            <p className="text-body text-muted">Loading listings…</p>
          ) : currentListings.length === 0 ? (
            <EmptyState>{profile.listingSuspended ? 'No current listings.' : 'Post your first listing to offer surplus food to customers.'}</EmptyState>
          ) : (
            <div className="space-y-3">
              {currentListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  busy={busyListingId === listing.id}
                  onEdit={(item) => {
                    setShowNewListing(false)
                    setEditingListing(item)
                  }}
                  onStatusChange={onStatusChange}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {(showDashboard || view === 'history') && (
        <section id="listing-history" className="scroll-mt-24 space-y-4">
          <h2 className="text-heading">Listing history</h2>
          {historyListings.length === 0 ? (
            <EmptyState>Expired and sold-out listings will appear here.</EmptyState>
          ) : (
            <div className="space-y-3">
              {historyListings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
