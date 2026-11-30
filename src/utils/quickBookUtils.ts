import { ROUTES } from '../routes/routePaths'

import type { AvailableSlot } from '../types/schedule'

import {
  getDayBounds,
  getTodayDate,
  SCHEDULE_TIMEZONE,
} from './scheduleUtils'

const MINUTE_MS = 60 * 1000

const timeFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    timeZone: SCHEDULE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  },
)

export interface QuickBookSelection {
  date: string
  startTime: string
}

export function isValidBookingDate(
  date: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false
  }

  const timestamp = Date.parse(
    `${date}T00:00:00Z`,
  )

  if (!Number.isFinite(timestamp)) {
    return false
  }

  return (
    new Date(timestamp)
      .toISOString()
      .slice(0, 10) === date
  )
}

export function isValidBookingTime(
  time: string,
): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(
    time,
  )
}

export function getBookingTimestamp(
  date: string,
  time: string,
): number {
  if (
    !isValidBookingDate(date) ||
    !isValidBookingTime(time)
  ) {
    return Number.NaN
  }

  return Date.parse(
    `${date}T${time}:00+06:00`,
  )
}

export function getQuickBookSelection(
  date: string,
  slot: AvailableSlot,
  now: number = Date.now(),
): QuickBookSelection | null {
  if (!isValidBookingDate(date)) {
    return null
  }

  const day = getDayBounds(date)

  const earliestStart = Math.max(
    slot.start,
    day.start,
    now,
  )

  const start =
    Math.ceil(earliestStart / MINUTE_MS) *
    MINUTE_MS

  const end = Math.min(
    slot.end,
    day.end,
  )

  if (start + MINUTE_MS > end) {
    return null
  }

  return {
    date,
    startTime: timeFormatter.format(
      new Date(start),
    ),
  }
}

export function buildQuickBookUrl(
  selection: QuickBookSelection,
): string {
  const params = new URLSearchParams({
    date: selection.date,
    start_time: selection.startTime,
  })

  return `${ROUTES.NEW_REQUEST}?${params.toString()}`
}

export function readQuickBookSelection(
  params: URLSearchParams,
  now: number = Date.now(),
): QuickBookSelection | null {
  const date = params.get('date') ?? ''

  const startTime =
    params.get('start_time') ?? ''

  if (
    !isValidBookingDate(date) ||
    !isValidBookingTime(startTime)
  ) {
    return null
  }

  if (date < getTodayDate()) {
    return null
  }

  const timestamp = getBookingTimestamp(
    date,
    startTime,
  )

  if (
    !Number.isFinite(timestamp) ||
    timestamp < now
  ) {
    return null
  }

  return {
    date,
    startTime,
  }
}