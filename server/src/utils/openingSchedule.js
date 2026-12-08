const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function hasConfiguredOpeningSchedule(schedule) {
  return Boolean(
    schedule
    && TIME_PATTERN.test(schedule.openTime)
    && TIME_PATTERN.test(schedule.closeTime)
    && schedule.openTime < schedule.closeTime
    && Array.isArray(schedule.closedDays)
    && schedule.closedDays.length < WEEKDAYS.length,
  )
}

export function openingHoursLabel(schedule) {
  if (!hasConfiguredOpeningSchedule(schedule)) return ''
  const closedDays = WEEKDAYS.filter((day) => schedule.closedDays.includes(day))
  return `${schedule.openTime}–${schedule.closeTime}${closedDays.length ? ` · Closed ${closedDays.join(', ')}` : ' daily'}`
}
