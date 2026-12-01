
import type { AdminBooking } from '../types/adminBooking'

export type AdminCalendarView =
  | 'day'
  | 'week'
  | 'month'

export interface CalendarDay {
  date: string
  isOutsideMonth: boolean
}

export interface BookingConflict {
  bookingId: number
  purpose: string
  teamName: string
  status: AdminBooking['status']
}

export type BookingConflictMap =
  Map<number, BookingConflict[]>

const DAY_MS = 24 * 60 * 60 * 1000
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000

const dateFormatter = new Intl.DateTimeFormat(
  'en-GB',
  {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  },
)

const timeFormatter = new Intl.DateTimeFormat(
  'en-US',
  {
    timeZone: 'Asia/Dhaka',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  },
)

export function getDhakaDate(
  timestamp = Date.now(),
): string {
  return new Date(
    timestamp + DHAKA_OFFSET_MS,
  ).toISOString().slice(0, 10)
}

export function formatAdminDate(
  value: string,
): string {
  return dateFormatter.format(new Date(value))
}

export function formatAdminTime(
  value: string,
): string {
  return timeFormatter.format(new Date(value))
}

export function addCalendarDays(
  date: string,
  amount: number,
): string {
  const timestamp = Date.parse(
    `${date}T00:00:00Z`,
  )

  return new Date(
    timestamp + amount * DAY_MS,
  ).toISOString().slice(0, 10)
}

export function addCalendarMonths(
  date: string,
  amount: number,
): string {
  const current = new Date(
    `${date}T00:00:00Z`,
  )

  const day = current.getUTCDate()

  const target = new Date(
    Date.UTC(
      current.getUTCFullYear(),
      current.getUTCMonth() + amount,
      1,
    ),
  )

  const lastDay = new Date(
    Date.UTC(
      target.getUTCFullYear(),
      target.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate()

  target.setUTCDate(
    Math.min(day, lastDay),
  )

  return target.toISOString().slice(0, 10)
}

export function getWeekStart(
  date: string,
): string {
  const weekday = new Date(
    `${date}T00:00:00Z`,
  ).getUTCDay()

  const daysFromMonday =
    (weekday + 6) % 7

  return addCalendarDays(
    date,
    -daysFromMonday,
  )
}

export function getCalendarDays(
  selectedDate: string,
  view: AdminCalendarView,
): CalendarDay[] {
  if (view === 'day') {
    return [
      {
        date: selectedDate,
        isOutsideMonth: false,
      },
    ]
  }

  if (view === 'week') {
    const firstDay = getWeekStart(
      selectedDate,
    )

    return Array.from(
      { length: 7 },
      (_, index) => ({
        date: addCalendarDays(
          firstDay,
          index,
        ),
        isOutsideMonth: false,
      }),
    )
  }

  const monthKey =
    selectedDate.slice(0, 7)

  const firstOfMonth =
    `${monthKey}-01`

  const firstGridDay = getWeekStart(
    firstOfMonth,
  )

  return Array.from(
    { length: 42 },
    (_, index) => {
      const date = addCalendarDays(
        firstGridDay,
        index,
      )

      return {
        date,
        isOutsideMonth:
          date.slice(0, 7) !== monthKey,
      }
    },
  )
}

export function getDhakaDayRange(
  date: string,
) {
  const start = Date.parse(
    `${date}T00:00:00+06:00`,
  )

  return {
    start,
    end: start + DAY_MS,
  }
}

export function bookingOverlapsDay(
  booking: AdminBooking,
  date: string,
): boolean {
  const { start, end } =
    getDhakaDayRange(date)

  return (
    Date.parse(booking.start_time) < end &&
    Date.parse(booking.end_time) > start
  )
}

export function bookingsOverlap(
  first: AdminBooking,
  second: AdminBooking,
): boolean {
  return (
    Date.parse(first.start_time) <
      Date.parse(second.end_time) &&
    Date.parse(first.end_time) >
      Date.parse(second.start_time)
  )
}

export function sortAdminBookings(
  bookings: AdminBooking[],
): AdminBooking[] {
  return [...bookings].sort(
    (first, second) =>
      Date.parse(first.start_time) -
        Date.parse(second.start_time) ||
      first.id - second.id,
  )
}

export function getBookingsForDay(
  bookings: AdminBooking[],
  date: string,
): AdminBooking[] {
  return sortAdminBookings(
    bookings.filter(
      (booking) =>
        bookingOverlapsDay(
          booking,
          date,
        ),
    ),
  )
}

export function getAdminBookingStatusLabel(
  status: AdminBooking['status'],
): string {
  return status === 'APPROVED'
    ? 'CONFIRMED'
    : status
}

export function getRequesterName(
  booking: AdminBooking,
): string {
  const fullName = [
    booking.requester.first_name,
    booking.requester.last_name,
  ]
    .filter(Boolean)
    .join(' ')
    .trim()

  return (
    fullName ||
    booking.requester.username
  )
}

export function getEligibleReassignTargets(
  source: AdminBooking,
  allBookings: AdminBooking[],
): AdminBooking[] {
  if (source.status !== 'APPROVED') {
    return []
  }

  const otherApproved = allBookings.filter(
    (booking) =>
      booking.status === 'APPROVED' &&
      booking.id !== source.id,
  )

  return sortAdminBookings(
    allBookings.filter(
      (candidate) =>
        candidate.id !== source.id &&
        candidate.status === 'PENDING' &&
        bookingsOverlap(source, candidate) &&
        !otherApproved.some((approved) =>
          bookingsOverlap(candidate, approved),
        ),
    ),
  )
}

export function buildBookingConflictMap(
  bookings: AdminBooking[],
): BookingConflictMap {
  const activeBookings =
    sortAdminBookings(
      bookings.filter(
        (booking) =>
          booking.status === 'PENDING' ||
          booking.status === 'APPROVED',
      ),
    )

  const conflicts: BookingConflictMap =
    new Map()

  function addConflict(
    booking: AdminBooking,
    other: AdminBooking,
  ) {
    if (booking.status !== 'PENDING') {
      return
    }

    const existing =
      conflicts.get(booking.id) ?? []

    existing.push({
      bookingId: other.id,
      purpose: other.purpose,
      teamName: other.team_name,
      status: other.status,
    })

    conflicts.set(
      booking.id,
      existing,
    )
  }

  for (
    let firstIndex = 0;
    firstIndex < activeBookings.length;
    firstIndex += 1
  ) {
    const first =
      activeBookings[firstIndex]

    for (
      let secondIndex = firstIndex + 1;
      secondIndex < activeBookings.length;
      secondIndex += 1
    ) {
      const second =
        activeBookings[secondIndex]

      if (
        Date.parse(second.start_time) >=
        Date.parse(first.end_time)
      ) {
        break
      }

      if (
        !bookingsOverlap(first, second)
      ) {
        continue
      }

      addConflict(first, second)
      addConflict(second, first)
    }
  }

  return conflicts
}
