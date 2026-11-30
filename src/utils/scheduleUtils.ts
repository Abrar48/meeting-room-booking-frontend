import type {
  ScheduleBooking,
  ScheduleDateRange,
  ScheduleSlot,
  ScheduleView,
} from '../types/schedule'

export const SCHEDULE_TIMEZONE = 'Asia/Dhaka'

const DAY_MS = 24 * 60 * 60 * 1000

const dateFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    timeZone: SCHEDULE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  },
)

const timeFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    timeZone: SCHEDULE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  },
)

export function getTodayDate(): string {
  const parts = dateFormatter.formatToParts(new Date())

  const year = parts.find(
    (part) => part.type === 'year',
  )?.value

  const month = parts.find(
    (part) => part.type === 'month',
  )?.value

  const day = parts.find(
    (part) => part.type === 'day',
  )?.value

  return `${year}-${month}-${day}`
}

export function addDays(
  date: string,
  amount: number,
): string {
  const current = new Date(`${date}T00:00:00Z`)

  current.setUTCDate(
    current.getUTCDate() + amount,
  )

  return current.toISOString().slice(0, 10)
}

export function getWeekStart(
  date: string,
): string {
  const current = new Date(`${date}T00:00:00Z`)

  const dayOfWeek = current.getUTCDay()

  const daysFromMonday =
    (dayOfWeek + 6) % 7

  return addDays(date, -daysFromMonday)
}

export function getVisibleDates(
  selectedDate: string,
  view: ScheduleView,
): string[] {
  if (view === 'day') {
    return [selectedDate]
  }

  const weekStart = getWeekStart(selectedDate)

  return Array.from(
    { length: 7 },
    (_, index) => addDays(weekStart, index),
  )
}

export function getDayBounds(
  date: string,
): {
  start: number
  end: number
} {
  // Bangladesh currently uses UTC+06:00.
  const start = Date.parse(
    `${date}T00:00:00+06:00`,
  )

  return {
    start,
    end: start + DAY_MS,
  }
}

export function getApiDateRange(
  firstDate: string,
  lastDate: string,
): ScheduleDateRange {
  const firstDay = getDayBounds(firstDate)
  const lastDay = getDayBounds(lastDate)

  return {
    startDate: new Date(firstDay.start)
      .toISOString()
      .slice(0, 10),

    endDate: new Date(lastDay.end - 1)
      .toISOString()
      .slice(0, 10),
  }
}

export function formatDateLabel(
  date: string,
): string {
  return new Intl.DateTimeFormat(
    'en-GB',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    },
  ).format(new Date(`${date}T00:00:00Z`))
}

export function formatShortDate(
  date: string,
): string {
  return new Intl.DateTimeFormat(
    'en-GB',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    },
  ).format(new Date(`${date}T00:00:00Z`))
}

export function formatSlotTime(
  timestamp: number,
  date: string,
): string {
  const { end } = getDayBounds(date)

  if (timestamp === end) {
    return '24:00'
  }

  return timeFormatter.format(
    new Date(timestamp),
  )
}

export function formatDuration(
  start: number,
  end: number,
): string {
  const totalMinutes = Math.floor(
    (end - start) / 60000,
  )

  if (totalMinutes === 0) {
    return 'Less than 1 min'
  }

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) {
    return `${minutes} min`
  }

  if (minutes === 0) {
    return `${hours}h`
  }

  return `${hours}h ${minutes}m`
}

export function getDailySlots(
  date: string,
  bookings: ScheduleBooking[],
): ScheduleSlot[] {
  const { start, end } = getDayBounds(date)

  const dayBookings = bookings
    .filter(
      (booking) =>
        booking.status === 'APPROVED' &&
        Date.parse(booking.start_time) < end &&
        Date.parse(booking.end_time) > start,
    )
    .map((booking) => ({
      booking,

      start: Math.max(
        start,
        Date.parse(booking.start_time),
      ),

      end: Math.min(
        end,
        Date.parse(booking.end_time),
      ),
    }))
    .sort(
      (first, second) =>
        first.start - second.start ||
        first.end - second.end,
    )

  const slots: ScheduleSlot[] = []

  let cursor = start

  for (const item of dayBookings) {
    if (item.start > cursor) {
      slots.push({
        type: 'available',
        start: cursor,
        end: item.start,
      })
    }

    slots.push({
      type: 'booked',
      start: item.start,
      end: item.end,
      booking: item.booking,
    })

    cursor = Math.max(cursor, item.end)
  }

  if (cursor < end) {
    slots.push({
      type: 'available',
      start: cursor,
      end,
    })
  }

  return slots
}

export function getBookedMinutes(
  slots: ScheduleSlot[],
): number {
  const availableMilliseconds = slots
    .filter((slot) => slot.type === 'available')
    .reduce(
      (total, slot) =>
        total + slot.end - slot.start,
      0,
    )

  return Math.round(
    (DAY_MS - availableMilliseconds) / 60000,
  )
}