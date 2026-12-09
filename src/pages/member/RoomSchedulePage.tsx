import {
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LoaderCircle,
  RefreshCw,
  UsersRound,
} from 'lucide-react'

import { useNavigate } from 'react-router'

import { scheduleApi } from '../../api/schedule'
import type { Booking, BookingStatusFilter } from '../../types/booking'
import type { ScheduleBooking } from '../../types/schedule'

import {
  addCalendarDays,
  addCalendarMonths,
  formatAdminDate,
  formatAdminTime,
  getCalendarDays,
  getDhakaDate,
  getDhakaDayRange,
  type AdminCalendarView,
} from '../../utils/adminScheduleUtils'

import {
  formatDuration,
  formatSlotTime,
  getDailySlots,
} from '../../utils/scheduleUtils'

import {
  formatLifecycleTimeSummary,
  getBookingDisplayStatus,
  getLifecycleCalendarClass,
  getLifecycleStatusLabel,
  matchesLifecycleFilter,
} from '../../utils/bookingLifecycle'

import {
  buildQuickBookUrl,
  getQuickBookSelection,
  isValidBookingDate,
} from '../../utils/quickBookUtils'

import '../../styles/room-schedule.css'
import '../../styles/quick-book.css'
import '../../styles/admin-schedule.css'

type MemberCalendarItem =
  | {
      kind: 'public_confirmed'
      id: number
      team_id: number
      team_name: string
      purpose: string
      start_time: string
      end_time: string
      status: 'APPROVED'
      cumulative_extension_minutes: number
      rescheduled_count: number
      released_early: boolean
      lifecycle_state: ScheduleBooking['lifecycle_state']
      has_pending_extension: boolean
      lifecycle_status?: ScheduleBooking['lifecycle_status']
      actual_start_time?: string | null
      actual_finish_time?: string | null
      effective_completion_time?: string | null
      completion_time_source?: ScheduleBooking['completion_time_source']
      actual_duration_minutes?: number | null
      time_saved_minutes?: number | null
    }
  | {
      kind: 'own_team'
      booking: Booking
      id: number
      team_id: number
      team_name: string
      purpose: string
      start_time: string
      end_time: string
      status: Booking['status']
      cumulative_extension_minutes: number
      rescheduled_count: number
      released_early: boolean
      lifecycle_state: Booking['lifecycle_state']
      has_pending_extension: boolean
      lifecycle_status?: Booking['lifecycle_status']
      actual_start_time?: string | null
      actual_finish_time?: string | null
      effective_completion_time?: string | null
      completion_time_source?: Booking['completion_time_source']
      actual_duration_minutes?: number | null
      time_saved_minutes?: number | null
    }

const viewOptions: { value: AdminCalendarView; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

const statusOptions: { value: BookingStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'CONFIRMED', label: 'Confirmed (Upcoming)' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'EARLY_FINISHED', label: 'Early Finished' },
  { value: 'NOT_ATTENDED', label: 'Not Attended' },
  { value: 'PENDING', label: 'Pending (My Team)' },
  { value: 'REJECTED', label: 'Rejected (My Team)' },
  { value: 'CANCELLED', label: 'Cancelled (My Team)' },
  { value: 'EXPIRED', label: 'Expired (My Team)' },
  { value: 'AWAITING_RESCHEDULE', label: 'Awaiting Reschedule (My Team)' },
]

const weekdayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  weekday: 'short',
})

const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
})

function formatPeriodHeading(
  selectedDate: string,
  view: AdminCalendarView,
  days: { date: string }[],
): string {
  if (view === 'day') {
    return formatAdminDate(`${selectedDate}T00:00:00+06:00`)
  }
  if (view === 'week' && days.length > 0) {
    const first = shortDateFormatter.format(new Date(`${days[0].date}T00:00:00Z`))
    const last = shortDateFormatter.format(
      new Date(`${days[days.length - 1].date}T00:00:00Z`),
    )
    return `${first} – ${last}`
  }
  return monthFormatter.format(new Date(`${selectedDate.slice(0, 7)}-01T00:00:00Z`))
}

function getItemsForDate(
  items: MemberCalendarItem[],
  date: string,
): MemberCalendarItem[] {
  const { start, end } = getDhakaDayRange(date)
  return items
    .filter((item) => {
      const itemStart = Date.parse(item.start_time)
      const itemEnd = Date.parse(item.end_time)
      return itemStart < end && itemEnd > start
    })
    .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))
}

export default function RoomSchedulePage() {
  const navigate = useNavigate()
  const [view, setView] = useState<AdminCalendarView>('day')
  const [selectedDate, setSelectedDate] = useState<string>(() => getDhakaDate())
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>('ALL')
  const [refreshKey, setRefreshKey] = useState(0)

  const [confirmedBookings, setConfirmedBookings] = useState<ScheduleBooking[]>([])
  const [ownTeamRequests, setOwnTeamRequests] = useState<Booking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedDayDetails, setSelectedDayDetails] = useState<string | null>(null)

  const calendarDays = useMemo(
    () => getCalendarDays(selectedDate, view),
    [selectedDate, view],
  )

  const rangeStart = calendarDays[0]?.date ?? selectedDate
  const rangeEnd = calendarDays[calendarDays.length - 1]?.date ?? selectedDate

  useEffect(() => {
    const controller = new AbortController()
    const timerId = window.setTimeout(async () => {
      if (refreshKey === 0) {
        setIsLoading(true)
      }
      setErrorMessage(null)
      try {
        const data = await scheduleApi.getSchedule(
          { startDate: rangeStart, endDate: rangeEnd },
          controller.signal,
          { includeOwnTeam: true, tz: 'Asia/Dhaka' },
        )
        if (!controller.signal.aborted) {
          setConfirmedBookings(data.bookings)
          setOwnTeamRequests(data.own_team_requests ?? [])
        }
      } catch {
        if (!controller.signal.aborted) {
          setErrorMessage(
            'Unable to load the room schedule right now. Please try again.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 0)

    return () => {
      window.clearTimeout(timerId)
      controller.abort()
    }
  }, [rangeStart, rangeEnd, refreshKey])

  useEffect(() => {
    const triggerRefresh = () => {
      if (document.visibilityState === 'visible') {
        setRefreshKey((current) => current + 1)
      }
    }
    const intervalId = window.setInterval(triggerRefresh, 15000)
    window.addEventListener('focus', triggerRefresh)
    document.addEventListener('visibilitychange', triggerRefresh)
    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', triggerRefresh)
      document.removeEventListener('visibilitychange', triggerRefresh)
    }
  }, [])

  const allCalendarItems = useMemo<MemberCalendarItem[]>(() => {
    const pub: MemberCalendarItem[] = confirmedBookings.map((b) => ({
      kind: 'public_confirmed',
      id: b.id,
      team_id: b.team_id,
      team_name: b.team_name,
      purpose: b.purpose,
      start_time: b.start_time,
      end_time: b.end_time,
      status: 'APPROVED',
      cumulative_extension_minutes: b.cumulative_extension_minutes,
      rescheduled_count: b.rescheduled_count,
      released_early: b.released_early,
      lifecycle_state: b.lifecycle_state,
      has_pending_extension: b.has_pending_extension,
      lifecycle_status: b.lifecycle_status,
      actual_start_time: b.actual_start_time,
      actual_finish_time: b.actual_finish_time,
      effective_completion_time: b.effective_completion_time,
      completion_time_source: b.completion_time_source,
      actual_duration_minutes: b.actual_duration_minutes,
      time_saved_minutes: b.time_saved_minutes,
    }))
    const own: MemberCalendarItem[] = ownTeamRequests.map((b) => ({
      kind: 'own_team',
      booking: b,
      id: b.id,
      team_id: b.team_id,
      team_name: b.team_name,
      purpose: b.purpose,
      start_time: b.start_time,
      end_time: b.end_time,
      status: b.status,
      cumulative_extension_minutes: b.cumulative_extension_minutes,
      rescheduled_count: b.rescheduled_count,
      released_early: b.released_early,
      lifecycle_state: b.lifecycle_state,
      has_pending_extension: Boolean(b.pending_extension),
      lifecycle_status: b.lifecycle_status,
      actual_start_time: b.actual_start_time,
      actual_finish_time: b.actual_finish_time,
      effective_completion_time: b.effective_completion_time,
      completion_time_source: b.completion_time_source,
      actual_duration_minutes: b.actual_duration_minutes,
      time_saved_minutes: b.time_saved_minutes,
    }))
    return [...pub, ...own].filter((item) =>
      matchesLifecycleFilter(item, statusFilter),
    )
  }, [confirmedBookings, ownTeamRequests, statusFilter])

  const ownPendingConflictIds = useMemo(() => {
    const conflicts = new Set<number>()
    for (const req of ownTeamRequests) {
      if (req.status !== 'PENDING') continue
      const rStart = Date.parse(req.start_time)
      const rEnd = Date.parse(req.end_time)
      const overlaps = confirmedBookings.some((c) => {
        const cStart = Date.parse(c.start_time)
        const cEnd = Date.parse(c.end_time)
        return rStart < cEnd && rEnd > cStart
      })
      if (overlaps) conflicts.add(req.id)
    }
    return conflicts
  }, [confirmedBookings, ownTeamRequests])

  const dayAvailableFutureSlots = useMemo(() => {
    if (view !== 'day') return []
    if (statusFilter !== 'ALL' && statusFilter !== 'APPROVED') return []
    const slots = getDailySlots(selectedDate, confirmedBookings)
    return slots
      .filter((slot) => slot.type === 'available')
      .map((slot) => ({
        slot,
        selection: getQuickBookSelection(selectedDate, slot),
      }))
      .filter(
        (entry): entry is { slot: (typeof slots)[number] & { type: 'available' }; selection: NonNullable<ReturnType<typeof getQuickBookSelection>> } =>
          entry.selection !== null,
      )
  }, [view, statusFilter, selectedDate, confirmedBookings])

  const today = getDhakaDate()
  const periodHeading = formatPeriodHeading(selectedDate, view, calendarDays)
  const hasActiveFilters = statusFilter !== 'ALL'
  const ownPendingCount = ownTeamRequests.filter((r) => r.status === 'PENDING').length

  function handleNavigate(direction: -1 | 1) {
    if (view === 'day') {
      setSelectedDate((cur) => addCalendarDays(cur, direction))
    } else if (view === 'week') {
      setSelectedDate((cur) => addCalendarDays(cur, direction * 7))
    } else {
      setSelectedDate((cur) => addCalendarMonths(cur, direction))
    }
  }

  return (
    <div className="user-page master-schedule-page">
      <header className="user-page-header">
        <h1>Room Schedule</h1>
        <p>
          View confirmed room reservations and your team&apos;s meeting requests across Day, Week, and Month views.
        </p>
      </header>

      <section className="master-schedule-stats" aria-label="Schedule period summary">
        <div className="master-stat-card">
          <div className="master-stat-icon is-total">
            <CalendarDays size={22} aria-hidden="true" />
          </div>
          <div>
            <span>Visible Bookings</span>
            <strong>{confirmedBookings.length + ownTeamRequests.length}</strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-confirmed">
            <CheckCircle2 size={22} aria-hidden="true" />
          </div>
          <div>
            <span>Confirmed Meetings</span>
            <strong>{confirmedBookings.length}</strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-pending">
            <Clock3 size={22} aria-hidden="true" />
          </div>
          <div>
            <span>My Team Pending</span>
            <strong>{ownPendingCount}</strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-conflict">
            <AlertTriangle size={22} aria-hidden="true" />
          </div>
          <div>
            <span>My Team Overlaps</span>
            <strong>{ownPendingConflictIds.size}</strong>
          </div>
        </div>
      </section>

      <section className="master-calendar-panel" aria-label="Meeting Room Calendar">
        <div className="master-calendar-toolbar">
          <div>
            <span className="master-eyebrow">MEETING ROOM CALENDAR</span>
            <h2>{periodHeading}</h2>
            <p>Bangladesh time · UTC+6</p>
          </div>

          <div className="master-view-switch" role="tablist" aria-label="Calendar view">
            {viewOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                role="tab"
                className={view === option.value ? 'is-active' : ''}
                aria-selected={view === option.value}
                aria-pressed={view === option.value}
                onClick={() => setView(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="master-calendar-controls">
          <div className="master-date-navigation">
            <button
              type="button"
              className="master-icon-button"
              aria-label={`Previous ${view}`}
              onClick={() => handleNavigate(-1)}
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              className="master-button is-secondary"
              onClick={() => setSelectedDate(today)}
            >
              Today
            </button>

            <button
              type="button"
              className="master-icon-button"
              aria-label={`Next ${view}`}
              onClick={() => handleNavigate(1)}
            >
              <ChevronRight size={20} />
            </button>

            <input
              type="date"
              aria-label="Select date"
              min="1900-01-01"
              max="9998-12-31"
              value={selectedDate}
              onChange={(event) => {
                if (isValidBookingDate(event.target.value)) {
                  setSelectedDate(event.target.value)
                }
              }}
            />
          </div>

          <div className="master-filter-controls">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as BookingStatusFilter)
              }
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="master-button is-secondary"
              disabled={isLoading}
              onClick={() => setRefreshKey((k) => k + 1)}
            >
              <RefreshCw
                size={17}
                className={isLoading ? 'master-spinner' : undefined}
              />
              Refresh
            </button>
          </div>
        </div>

        <div className="master-calendar-legend">
          <span>
            <i className="legend-confirmed" />
            Confirmed
          </span>
          <span>
            <i className="legend-in-progress" />
            In Progress
          </span>
          <span>
            <i className="legend-finished" />
            Finished
          </span>
          <span>
            <i className="legend-early-finished" />
            Early Finished
          </span>
          <span>
            <i className="legend-not-attended" />
            Not Attended
          </span>
          <span>
            <i className="legend-pending" />
            Pending (My Team)
          </span>
          <span>
            <i className="legend-rejected" />
            Rejected
          </span>
          <span>
            <i className="legend-cancelled" />
            Cancelled
          </span>
          <span>
            <i className="legend-cancelled" />
            Expired
          </span>
          <span>
            <AlertTriangle size={15} />
            Overlap (My Team)
          </span>
        </div>

        {hasActiveFilters && (
          <div className="master-filter-summary">
            <span>Calendar filters are active.</span>
            <button type="button" onClick={() => setStatusFilter('ALL')}>
              Clear filters
            </button>
          </div>
        )}

        <div aria-busy={isLoading}>
          {isLoading ? (
            <div className="master-calendar-state" role="status">
              <LoaderCircle size={38} className="master-spinner" />
              <h3>Loading room schedule...</h3>
              <p>Fetching confirmed schedule for {periodHeading}.</p>
            </div>
          ) : errorMessage ? (
            <div className="master-calendar-state" role="alert">
              <AlertCircle size={38} />
              <h3>Unable to load room schedule</h3>
              <p>{errorMessage}</p>
              <button
                type="button"
                className="master-button is-primary"
                onClick={() => setRefreshKey((k) => k + 1)}
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              <div className="master-calendar-scroll">
                <div className={`master-calendar-grid view-${view}`}>
                  {calendarDays.map((day) => {
                    const dayItems = getItemsForDate(allCalendarItems, day.date)
                    const isToday = day.date === today
                    const dayNumber = Number(day.date.slice(8, 10))
                    const weekday = weekdayFormatter.format(
                      new Date(`${day.date}T00:00:00Z`),
                    )

                    return (
                      <section
                        key={day.date}
                        className={
                          'master-calendar-day' +
                          (isToday ? ' is-today' : '') +
                          (day.isOutsideMonth ? ' is-outside-month' : '')
                        }
                      >
                        <button
                          type="button"
                          className="master-day-heading"
                          onClick={() => {
                            if (view === 'month') {
                              setSelectedDayDetails(day.date)
                            } else {
                              setSelectedDate(day.date)
                              setView('day')
                            }
                          }}
                          aria-label={
                            view === 'month'
                              ? `Inspect ${day.date}`
                              : `Open ${day.date} in day view`
                          }
                        >
                          <div>
                            <span>{weekday}</span>
                            <strong>
                              {view === 'day'
                                ? formatAdminDate(`${day.date}T00:00:00+06:00`)
                                : dayNumber}
                            </strong>
                          </div>
                          {isToday && <small>Today</small>}
                        </button>

                        <div className="master-day-events">
                          {dayItems.length === 0 ? (
                            <p className="master-day-empty">
                              {hasActiveFilters ? 'No matching bookings' : 'No bookings'}
                            </p>
                          ) : (
                            dayItems.map((item) => {
                              const hasConflict =
                                item.kind === 'own_team' &&
                                ownPendingConflictIds.has(item.id)
                              const displayStatus = getBookingDisplayStatus(item)
                              return (
                                <button
                                  key={`${item.kind}-${item.id}`}
                                  type="button"
                                  className={
                                    'master-calendar-booking ' +
                                    getLifecycleCalendarClass(displayStatus) +
                                    (hasConflict ? ' has-conflict' : '') +
                                    (view === 'month' ? ' is-compact' : '')
                                  }
                                  onClick={() => {
                                    if (view === 'month') {
                                      setSelectedDayDetails(day.date)
                                    } else if (view === 'week') {
                                      setSelectedDate(day.date)
                                      setView('day')
                                    }
                                  }}
                                >
                                  <div className="master-event-top">
                                    <span className="master-event-id">#{item.id}</span>
                                    <span className="master-event-status">
                                      {getLifecycleStatusLabel(displayStatus)}
                                    </span>
                                  </div>

                                  <strong className="master-event-purpose">
                                    {item.purpose}
                                  </strong>

                                  <span className="master-event-time">
                                    <Clock3 size={14} aria-hidden="true" />
                                    {formatAdminTime(item.start_time)} –{' '}
                                    {formatAdminTime(item.end_time)}
                                  </span>

                                  <span className="master-event-team">
                                    <UsersRound size={14} aria-hidden="true" />
                                    {item.team_name}
                                  </span>

                                  {(item.cumulative_extension_minutes > 0 ||
                                    item.rescheduled_count > 0 ||
                                    item.released_early ||
                                    hasConflict) && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                                      {item.cumulative_extension_minutes > 0 && (
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#1d4ed8' }}>
                                          +{item.cumulative_extension_minutes}m Ext
                                        </span>
                                      )}
                                      {item.rescheduled_count > 0 && (
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#92400e' }}>
                                          Rescheduled
                                        </span>
                                      )}
                                      {item.released_early && (
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1' }}>
                                          Early Finish
                                        </span>
                                      )}
                                      {hasConflict && (
                                        <span className="master-event-conflict-flag is-confirmed">
                                          <AlertTriangle size={12} />
                                          Overlap
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </button>
                              )
                            })
                          )}
                        </div>

                        {view === 'day' && dayAvailableFutureSlots.length > 0 && (
                          <>
                            <div className="master-available-divider">
                              Available Future Slots · Quick Book
                            </div>
                            <div className="master-day-events">
                              {dayAvailableFutureSlots.map(({ slot, selection }) => (
                                <button
                                  key={`avail-${slot.start}-${slot.end}`}
                                  type="button"
                                  className="master-calendar-booking is-available-slot"
                                  onClick={() => navigate(buildQuickBookUrl(selection))}
                                >
                                  <div className="master-event-top">
                                    <span className="master-event-id">OPEN SLOT</span>
                                    <span className="master-event-status">AVAILABLE</span>
                                  </div>
                                  <strong className="master-event-purpose">
                                    Available · Click to Quick Book
                                  </strong>
                                  <span className="master-event-time">
                                    <Clock3 size={14} aria-hidden="true" />
                                    {formatSlotTime(slot.start, day.date)} –{' '}
                                    {formatSlotTime(slot.end, day.date)} (
                                    {formatDuration(slot.start, slot.end)})
                                  </span>
                                  <span className="master-event-team">
                                    <CalendarPlus size={14} aria-hidden="true" />
                                    Book Slot
                                  </span>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </section>
                    )
                  })}
                </div>
              </div>

              {view === 'month' && selectedDayDetails && (
                <div className="schedule-day-card" style={{ marginTop: '20px' }}>
                  <div className="schedule-day-header">
                    <div>
                      <h2>{formatAdminDate(`${selectedDayDetails}T00:00:00+06:00`)}</h2>
                      <p>
                        {getItemsForDate(allCalendarItems, selectedDayDetails).length}{' '}
                        matching booking(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      className="master-button is-secondary"
                      onClick={() => {
                        setSelectedDate(selectedDayDetails)
                        setView('day')
                      }}
                    >
                      Open Day View & Quick Book
                    </button>
                  </div>

                  <div className="schedule-slots-list">
                    {getItemsForDate(allCalendarItems, selectedDayDetails).length === 0 ? (
                      <p className="master-day-empty">
                        No bookings on this date. Open Day View to Quick Book.
                      </p>
                    ) : (
                      getItemsForDate(allCalendarItems, selectedDayDetails).map((item) => (
                        <div key={`${item.kind}-${item.id}`} className="schedule-slot-row booked">
                          <div className="schedule-slot-time">
                            <strong>
                              {formatAdminTime(item.start_time)} –{' '}
                              {formatAdminTime(item.end_time)}
                            </strong>
                          </div>
                          <div className="schedule-slot-details">
                            {(() => {
                              const displayStatus = getBookingDisplayStatus(item)
                              const lifecycleNote = formatLifecycleTimeSummary(item)
                              return (
                                <>
                                  <span className={`master-status-badge ${getLifecycleCalendarClass(displayStatus)}`}>
                                    {getLifecycleStatusLabel(displayStatus)}
                                  </span>
                                  <h3>{item.purpose}</h3>
                                  <p className="schedule-booking-team">
                                    <UsersRound size={16} aria-hidden="true" />
                                    {item.team_name}
                                  </p>
                                  {lifecycleNote && (
                                    <p className="lifecycle-meta-note">
                                      {lifecycleNote}
                                    </p>
                                  )}
                                </>
                              )
                            })()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <footer className="master-calendar-footer">
          Confirmed bookings show all teams&apos; public reservations; pending, rejected, cancelled, and expired entries reflect your own team&apos;s requests only.
        </footer>
      </section>
    </div>
  )
}
