import { hasConfiguredOpeningSchedule, WEEKDAYS } from './openingSchedule.js'

export const PICKUP_SLOT_MS = 30 * 60 * 1000

export function calculateSalePrice(originalPrice, discountPercent) {
  return Math.round((originalPrice * (1 - discountPercent / 100) + Number.EPSILON) * 100) / 100
}

export function expiryEnd(value) {
  const date = new Date(`${value}T23:59:59.999+06:00`)
  return Number.isFinite(date.getTime()) ? date : null
}

export function currentPickupSlotStart(start, now = new Date(), slotDurationMs = PICKUP_SLOT_MS) {
  const startMs = new Date(start).getTime()
  const nowMs = new Date(now).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs) || slotDurationMs <= 0) return null
  if (nowMs <= startMs) return new Date(startMs)
  return new Date(startMs + Math.floor((nowMs - startMs) / slotDurationMs) * slotDurationMs)
}

export function pickupSlotStarts(start, end, slotDurationMs = PICKUP_SLOT_MS) {
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs || slotDurationMs <= 0) return []
  const slots = []
  for (let time = startMs; time < endMs; time += slotDurationMs) {
    slots.push(new Date(time))
  }
  return slots
}

export function scheduledPickupSlotStarts(start, end, schedule, slotDurationMs = PICKUP_SLOT_MS) {
  const startDate = new Date(start)
  const endDate = new Date(end)
  if (
    !Number.isFinite(startDate.getTime())
    || !Number.isFinite(endDate.getTime())
    || endDate <= startDate
    || slotDurationMs <= 0
    || !hasConfiguredOpeningSchedule(schedule)
  ) return []

  const localDate = (date) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date)
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
    return `${values.year}-${values.month}-${values.day}`
  }
  const firstDay = new Date(`${localDate(startDate)}T00:00:00+06:00`)
  const lastDay = new Date(`${localDate(endDate)}T00:00:00+06:00`)
  const startsAt = []

  for (let day = firstDay; day <= lastDay; day = new Date(day.getTime() + 24 * 60 * 60 * 1000)) {
    const date = localDate(day)
    const weekday = WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]
    if (schedule.closedDays.includes(weekday)) continue
    const opensAt = new Date(`${date}T${schedule.openTime}:00+06:00`).getTime()
    const closesAt = Math.min(
      new Date(`${date}T${schedule.closeTime}:00+06:00`).getTime(),
      endDate.getTime(),
    )
    for (let time = Math.max(startDate.getTime(), opensAt); time + slotDurationMs <= closesAt; time += slotDurationMs) {
      startsAt.push(new Date(time))
    }
  }
  return startsAt
}

export function reportDateRange(period, value) {
  if (period === 'month' && /^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split('-').map(Number)
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return {
        start: new Date(`${value}-01T00:00:00+06:00`),
        end: month === 12
          ? new Date(`${year + 1}-01-01T00:00:00+06:00`)
          : new Date(`${year}-${String(month + 1).padStart(2, '0')}-01T00:00:00+06:00`),
      }
    }
  }

  if (period === 'year' && /^\d{4}$/.test(value)) {
    const year = Number(value)
    if (year < 2000 || year > 2100) return null
    return {
      start: new Date(`${year}-01-01T00:00:00+06:00`),
      end: new Date(`${year + 1}-01-01T00:00:00+06:00`),
    }
  }

  return null
}
