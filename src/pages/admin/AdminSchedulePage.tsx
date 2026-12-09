
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ClipboardList,
  FileText,
  LoaderCircle,
  RefreshCw,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'

import type {
  AdminBooking,
} from '../../types/adminBooking'

import type {
  BookingStatusFilter,
} from '../../types/booking'

import {
  addCalendarDays,
  addCalendarMonths,
  buildBookingConflictMap,
  formatAdminDate,
  formatAdminTime,
  getBookingsForDay,
  getCalendarDays,
  getDhakaDate,
  getRequesterName,
} from '../../utils/adminScheduleUtils'
import {
  formatLifecycleTimeSummary,
  getBookingDisplayStatus,
  getLifecycleCalendarClass,
  getLifecycleStatusLabel,
  matchesLifecycleFilter,
} from '../../utils/bookingLifecycle'

import type {
  AdminCalendarView,
  BookingConflict,
} from '../../utils/adminScheduleUtils'

import { ConflictResolutionModal } from '../../components/admin/ConflictResolutionModal'
import '../../styles/admin-schedule.css'

const viewOptions: {
  value: AdminCalendarView
  label: string
}[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

const statusOptions: {
  value: BookingStatusFilter
  label: string
}[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'EARLY_FINISHED', label: 'Early Finished' },
  { value: 'NOT_ATTENDED', label: 'Not Attended' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'AWAITING_RESCHEDULE', label: 'Awaiting Reschedule' },
]

const weekdayFormatter =
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
  })

const monthFormatter =
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  })

function getCalendarTitle(
  date: string,
  view: AdminCalendarView,
): string {
  if (view === 'month') {
    return monthFormatter.format(
      new Date(`${date}T00:00:00Z`),
    )
  }

  if (view === 'week') {
    const days = getCalendarDays(
      date,
      view,
    )

    return (
      formatAdminDate(
        `${days[0].date}T00:00:00+06:00`,
      ) +
      ' – ' +
      formatAdminDate(
        `${days[6].date}T00:00:00+06:00`,
      )
    )
  }

  return formatAdminDate(
    `${date}T00:00:00+06:00`,
  )
}

interface BookingDetailsProps {
  booking: AdminBooking
  conflicts: BookingConflict[]
  onClose: () => void
  onReschedule: (booking: AdminBooking) => void
}

function BookingDetailsDialog({
  booking,
  conflicts,
  onClose,
  onReschedule,
}: BookingDetailsProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="master-booking-dialog"
      aria-labelledby="master-booking-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="master-dialog-header">
        <div>
          <span className="master-eyebrow">
            BOOKING #{booking.id}
          </span>

          <h2 id="master-booking-title">
            {booking.purpose}
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.35rem' }}>
            {booking.cumulative_extension_minutes > 0 && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8' }}>
                +{booking.cumulative_extension_minutes}m Extended
              </span>
            )}
            {booking.rescheduled_count > 0 && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#fef3c7', color: '#92400e' }}>
                Rescheduled ({booking.rescheduled_count}x)
              </span>
            )}
            {booking.released_early && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1' }}>
                Released Early
              </span>
            )}
            {booking.pending_extension && (
              <span style={{ fontSize: '0.72rem', fontWeight: 600, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#ede9fe', color: '#6d28d9' }}>
                Pending +{booking.pending_extension.requested_minutes}m
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="master-icon-button"
          aria-label="Close booking details"
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>

      {(() => {
        const displayStatus = getBookingDisplayStatus(booking)
        const lifecycleNote = formatLifecycleTimeSummary(booking)
        return (
          <>
            <span
              className={
                'master-status-badge ' +
                getLifecycleCalendarClass(displayStatus)
              }
            >
              {getLifecycleStatusLabel(displayStatus)}
            </span>
            {lifecycleNote && (
              <p className="lifecycle-meta-note">{lifecycleNote}</p>
            )}
          </>
        )
      })()}

      <div className="master-detail-grid">
        <div className="master-detail-item">
          <UserRound size={19} />

          <div>
            <span>Requester</span>

            <strong>
              {getRequesterName(booking)}
            </strong>

            <small>
              @{booking.requester.username}
            </small>
          </div>
        </div>

        <div className="master-detail-item">
          <UsersRound size={19} />

          <div>
            <span>Requesting Team</span>

            <strong>
              {booking.team_name}
            </strong>
          </div>
        </div>

        <div className="master-detail-item">
          <CalendarDays size={19} />

          <div>
            <span>Start Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.start_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.start_time,
              )}
            </small>
          </div>
        </div>

        <div className="master-detail-item">
          <Clock3 size={19} />

          <div>
            <span>End Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.end_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.end_time,
              )}
            </small>
          </div>
        </div>

        <div className="master-detail-item">
          <FileText size={19} />

          <div>
            <span>Submitted On</span>

            <strong>
              {formatAdminDate(
                booking.created_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.created_at,
              )}
            </small>
          </div>
        </div>

        <div className="master-detail-item">
          <RefreshCw size={19} />

          <div>
            <span>Last Updated</span>

            <strong>
              {formatAdminDate(
                booking.updated_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.updated_at,
              )}
            </small>
          </div>
        </div>
      </div>

      <section className="master-notes-card">
        <h3>Internal Notes</h3>

        <p>
          {booking.notes ||
            'No internal notes provided.'}
        </p>
      </section>

      <section className="master-notes-card">
        <h3>
          {booking.status === 'CANCELLED'
            ? 'Cancellation Note'
            : 'Administrator Decision'}
        </h3>

        <p>
          {booking.decision_note ||
            'No decision note available.'}
        </p>
      </section>

      {conflicts.length > 0 && (
        <section className="master-conflict-details">
          <div className="master-conflict-heading">
            <AlertTriangle size={21} />

            <h3>
              {conflicts.length}
              {' '}
              overlapping request
              {conflicts.length !== 1 ? 's' : ''}
            </h3>
          </div>

          <p>
            This pending request overlaps with
            another active booking.
          </p>

          <ul>
            {conflicts.map((conflict) => (
              <li key={conflict.bookingId}>
                <strong>
                  #{conflict.bookingId}
                  {' · '}
                  {conflict.purpose}
                </strong>

                <span>
                  {conflict.teamName}
                  {' · '}
                  {getLifecycleStatusLabel(
                    conflict.status,
                  )}
                </span>
              </li>
            ))}
          </ul>

          <p>
            Pending overlaps are potential conflicts.
            The backend checks confirmed availability
            when approving a request.
          </p>
        </section>
      )}

      <div className="master-dialog-footer">
        <small>
          Bangladesh time · UTC+6
        </small>

        <div style={{ display: 'flex', gap: '8px' }}>
          {booking.status === 'APPROVED' &&
            !booking.actual_start_time &&
            !booking.actual_finish_time &&
            !booking.released_early && (
              <button
                type="button"
                className="master-button is-secondary"
                onClick={() => onReschedule(booking)}
              >
                Reschedule Meeting
              </button>
            )}

          <button
            type="button"
            className="master-button is-primary"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  )
}

interface CalendarBookingProps {
  booking: AdminBooking
  conflicts: BookingConflict[]
  compact: boolean
  onOpen: (bookingId: number) => void
}

function CalendarBooking({
  booking,
  conflicts,
  compact,
  onOpen,
}: CalendarBookingProps) {
  const hasConflict =
    conflicts.length > 0

  const hasConfirmedConflict =
    conflicts.some(
      (conflict) =>
        conflict.status === 'APPROVED',
    )

  const displayStatus = getBookingDisplayStatus(booking)

  return (
    <button
      type="button"
      className={
        'master-calendar-booking ' +
        getLifecycleCalendarClass(displayStatus) +
        (hasConflict ? ' has-conflict' : '') +
        (compact ? ' is-compact' : '')
      }
      onClick={() => onOpen(booking.id)}
    >
      <div className="master-event-top">
        <span className="master-event-id">
          #{booking.id}
        </span>

        <span className="master-event-status">
          {getLifecycleStatusLabel(displayStatus)}
        </span>
      </div>

      <strong className="master-event-purpose">
        {booking.purpose}
      </strong>

      <span className="master-event-time">
        <Clock3
          size={14}
          aria-hidden="true"
        />

        {formatAdminTime(
          booking.start_time,
        )}
        {' – '}
        {formatAdminTime(
          booking.end_time,
        )}
      </span>

      <span className="master-event-team">
        <UsersRound
          size={14}
          aria-hidden="true"
        />

        {booking.team_name}
      </span>

      {!compact && (
        <>
          <span className="master-event-requester">
            <UserRound
              size={14}
              aria-hidden="true"
            />

            {getRequesterName(booking)}
          </span>

          <span className="master-event-notes">
            Internal notes:
            {' '}
            {booking.notes ||
              'No notes provided.'}
          </span>
        </>
      )}

      {hasConflict && (
        <span className="master-conflict-indicator">
          <AlertTriangle
            size={15}
            aria-hidden="true"
          />

          {hasConfirmedConflict
            ? 'Confirmed booking conflict'
            : 'Pending overlap'}
          {' '}
          ({conflicts.length})
        </span>
      )}

      {!compact && (
        <span className="master-event-details">
          View full details
        </span>
      )}
    </button>
  )
}

export default function AdminSchedulePage() {
  const [bookings, setBookings] =
    useState<AdminBooking[]>([])

  const [selectedDate, setSelectedDate] =
    useState(() => getDhakaDate())

  const [today, setToday] =
    useState(() => getDhakaDate())

  const [view, setView] =
    useState<AdminCalendarView>('week')

  const [statusFilter, setStatusFilter] =
    useState<BookingStatusFilter>('ALL')

  const [conflictsOnly, setConflictsOnly] =
    useState(false)

  const [selectedBookingId, setSelectedBookingId] =
    useState<number | null>(null)
  const [directRescheduleTarget, setDirectRescheduleTarget] =
    useState<AdminBooking | null>(null)

  const [isLoading, setIsLoading] =
    useState(true)

  const [loadError, setLoadError] =
    useState<string | null>(null)

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setToday(getDhakaDate())
    }, 30000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const triggerRefresh = () => {
      if (document.visibilityState === 'visible') {
        setRefreshVersion((current) => current + 1)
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

  useEffect(() => {
    const controller = new AbortController()

    async function loadBookings() {
      try {
        const result =
          await adminBookingApi.getBookings(
            undefined,
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setBookings(result.bookings)
        setLoadError(null)
        setToday(getDhakaDate())
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return
        }

        setBookings([])

        setLoadError(
          getAdminBookingErrorMessage(
            error,
            'Unable to load the master room schedule.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadBookings()

    return () => {
      controller.abort()
    }
  }, [refreshVersion])

  const conflictMap = useMemo(
    () => buildBookingConflictMap(bookings),
    [bookings],
  )

  const calendarDays = useMemo(
    () =>
      getCalendarDays(
        selectedDate,
        view,
      ),
    [selectedDate, view],
  )

  const calendarEntries = useMemo(
    () =>
      calendarDays.map((day) => ({
        ...day,
        bookings: getBookingsForDay(
          bookings,
          day.date,
        ),
      })),
    [bookings, calendarDays],
  )

  const rangeBookings = useMemo(() => {
    const uniqueBookings =
      new Map<number, AdminBooking>()

    for (const day of calendarEntries) {
      if (day.isOutsideMonth) {
        continue
      }

      for (const booking of day.bookings) {
        uniqueBookings.set(
          booking.id,
          booking,
        )
      }
    }

    return [...uniqueBookings.values()]
  }, [calendarEntries])

  const confirmedCount =
    rangeBookings.filter(
      (booking) =>
        booking.status === 'APPROVED',
    ).length

  const pendingCount =
    rangeBookings.filter(
      (booking) =>
        booking.status === 'PENDING',
    ).length

  const conflictCount =
    rangeBookings.filter(
      (booking) =>
        conflictMap.has(booking.id),
    ).length

  const selectedBooking =
    bookings.find(
      (booking) =>
        booking.id === selectedBookingId,
    ) ?? null

  const compactView = view !== 'day'

  function refreshSchedule() {
    setIsLoading(true)
    setLoadError(null)
    setSelectedBookingId(null)

    setRefreshVersion(
      (previous) => previous + 1,
    )
  }

  function moveCalendar(
    direction: -1 | 1,
  ) {
    setSelectedDate((previous) => {
      if (view === 'month') {
        return addCalendarMonths(
          previous,
          direction,
        )
      }

      return addCalendarDays(
        previous,
        view === 'week'
          ? direction * 7
          : direction,
      )
    })
  }

  function goToToday() {
    const currentDate = getDhakaDate()

    setToday(currentDate)
    setSelectedDate(currentDate)
  }

  function showDay(date: string) {
    setSelectedDate(date)
    setView('day')
  }

  function isVisibleBooking(
    booking: AdminBooking,
  ): boolean {
    if (
      statusFilter !== 'ALL' &&
      !matchesLifecycleFilter(booking, statusFilter)
    ) {
      return false
    }

    if (
      conflictsOnly &&
      !conflictMap.has(booking.id)
    ) {
      return false
    }

    return true
  }

  const hasActiveFilters =
    statusFilter !== 'ALL' ||
    conflictsOnly

  return (
    <div className="user-page admin-page master-schedule-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Master Room Schedule</h1>

        <p>
          Monitor all meeting room bookings,
          internal request details and scheduling
          conflicts in one calendar.
        </p>
      </header>

      <section
        className="master-schedule-stats"
        aria-label="Selected calendar range statistics"
      >
        <div className="master-stat-card">
          <div className="master-stat-icon is-total">
            <ClipboardList size={24} />
          </div>

          <div>
            <span>Total Bookings</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : rangeBookings.length}
            </strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-confirmed">
            <CheckCircle2 size={24} />
          </div>

          <div>
            <span>Confirmed</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : confirmedCount}
            </strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-pending">
            <Clock3 size={24} />
          </div>

          <div>
            <span>Pending Requests</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : pendingCount}
            </strong>
          </div>
        </div>

        <div className="master-stat-card">
          <div className="master-stat-icon is-conflict">
            <AlertTriangle size={24} />
          </div>

          <div>
            <span>Conflicting Requests</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : conflictCount}
            </strong>
          </div>
        </div>
      </section>

      <section className="master-calendar-panel">
        <div className="master-calendar-toolbar">
          <div>
            <span className="master-eyebrow">
              MEETING ROOM CALENDAR
            </span>

            <h2>
              {getCalendarTitle(
                selectedDate,
                view,
              )}
            </h2>

            <p>
              Bangladesh time · UTC+6
            </p>
          </div>

          <div className="master-view-switch">
            {viewOptions.map((option) => (
              <button
                type="button"
                key={option.value}
                className={
                  view === option.value
                    ? 'is-active'
                    : ''
                }
                aria-pressed={
                  view === option.value
                }
                onClick={() =>
                  setView(option.value)
                }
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
              aria-label="Previous calendar period"
              onClick={() =>
                moveCalendar(-1)
              }
            >
              <ChevronLeft size={20} />
            </button>

            <button
              type="button"
              className="master-button is-secondary"
              onClick={goToToday}
            >
              Today
            </button>

            <button
              type="button"
              className="master-icon-button"
              aria-label="Next calendar period"
              onClick={() =>
                moveCalendar(1)
              }
            >
              <ChevronRight size={20} />
            </button>

            <input
              type="date"
              aria-label="Select calendar date"
              min="1900-01-01"
              max="9998-12-31"
              value={selectedDate}
              onChange={(event) => {
                if (
                  /^\d{4}-\d{2}-\d{2}$/.test(
                    event.target.value,
                  ) &&
                  event.target.validity.valid
                ) {
                  setSelectedDate(
                    event.target.value,
                  )
                }
              }}
            />
          </div>

          <div className="master-filter-controls">
            <select
              aria-label="Filter booking status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as BookingStatusFilter,
                )
              }
            >
              {statusOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={
                'master-button is-secondary ' +
                (conflictsOnly
                  ? 'is-conflict-active'
                  : '')
              }
              aria-pressed={conflictsOnly}
              onClick={() => {
                setConflictsOnly(
                  (previous) => !previous,
                )
              }}
            >
              <AlertTriangle size={17} />

              Conflicts Only
            </button>

            <button
              type="button"
              className="master-button is-secondary"
              disabled={isLoading}
              onClick={refreshSchedule}
            >
              <RefreshCw
                size={17}
                className={
                  isLoading
                    ? 'master-spinner'
                    : undefined
                }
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
            <i style={{ background: '#db2777', borderColor: '#f9a8d4' }} />
            In Progress
          </span>

          <span>
            <i style={{ background: '#0f766e', borderColor: '#5eead4' }} />
            Finished
          </span>

          <span>
            <i style={{ background: '#1d4ed8', borderColor: '#93c5fd' }} />
            Early Finished
          </span>

          <span>
            <i style={{ background: '#475569', borderColor: '#cbd5e1' }} />
            Not Attended
          </span>

          <span>
            <i className="legend-pending" />
            Pending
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
            Conflict
          </span>
        </div>

        {!isLoading &&
          !loadError &&
          conflictCount > 0 && (
            <div
              className="master-conflict-banner"
              role="status"
            >
              <AlertTriangle size={22} />

              <div>
                <strong>
                  Scheduling conflicts detected
                </strong>

                <p>
                  {conflictCount} pending request
                  {conflictCount !== 1 ? 's' : ''}
                  {' '}
                  in this calendar period
                  have overlapping bookings.
                  Review their details before approval.
                </p>
              </div>
            </div>
          )}

        {hasActiveFilters && (
          <div className="master-filter-summary">
            <span>
              Calendar filters are active.
            </span>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL')
                setConflictsOnly(false)
              }}
            >
              Clear filters
            </button>
          </div>
        )}

        <div aria-busy={isLoading}>
          {isLoading ? (
            <div
              className="master-calendar-state"
              role="status"
            >
              <LoaderCircle
                size={38}
                className="master-spinner"
              />

              <h3>Loading room schedule...</h3>

              <p>
                Fetching the latest booking records.
              </p>
            </div>
          ) : loadError ? (
            <div
              className="master-calendar-state"
              role="alert"
            >
              <AlertCircle size={38} />

              <h3>
                Unable to load room schedule
              </h3>

              <p>{loadError}</p>

              <button
                type="button"
                className="master-button is-primary"
                onClick={refreshSchedule}
              >
                Try Again
              </button>
            </div>
          ) : (
            <div className="master-calendar-scroll">
              <div
                className={
                  'master-calendar-grid ' +
                  `view-${view}`
                }
              >
                {calendarEntries.map((day) => {
                  const dayBookings =
                    day.bookings.filter(
                      isVisibleBooking,
                    )

                  const isToday =
                    day.date === today

                  const dayNumber =
                    Number(day.date.slice(8, 10))

                  const weekday =
                    weekdayFormatter.format(
                      new Date(
                        `${day.date}T00:00:00Z`,
                      ),
                    )

                  return (
                    <section
                      key={day.date}
                      className={
                        'master-calendar-day' +
                        (isToday
                          ? ' is-today'
                          : '') +
                        (day.isOutsideMonth
                          ? ' is-outside-month'
                          : '')
                      }
                    >
                      <button
                        type="button"
                        className="master-day-heading"
                        onClick={() =>
                          showDay(day.date)
                        }
                        aria-label={
                          `Open ${day.date} in day view`
                        }
                      >
                        <div>
                          <span>{weekday}</span>

                          <strong>
                            {view === 'day'
                              ? formatAdminDate(
                                  `${day.date}T00:00:00+06:00`,
                                )
                              : dayNumber}
                          </strong>
                        </div>

                        {isToday && (
                          <small>Today</small>
                        )}
                      </button>

                      <div className="master-day-events">
                        {dayBookings.length === 0 ? (
                          <p className="master-day-empty">
                            {hasActiveFilters
                              ? 'No matching bookings'
                              : 'No bookings'}
                          </p>
                        ) : (
                          dayBookings.map(
                            (booking) => (
                              <CalendarBooking
                                key={booking.id}
                                booking={booking}
                                conflicts={
                                  conflictMap.get(
                                    booking.id,
                                  ) ?? []
                                }
                                compact={compactView}
                                onOpen={
                                  setSelectedBookingId
                                }
                              />
                            ),
                          )
                        )}
                      </div>
                    </section>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <footer className="master-calendar-footer">
          Statistics include all booking statuses
          in the selected period, regardless of
          active filters. Click any booking to view
          complete internal details.
        </footer>
      </section>

      {selectedBooking && (
        <BookingDetailsDialog
          key={selectedBooking.id}
          booking={selectedBooking}
          conflicts={
            conflictMap.get(
              selectedBooking.id,
            ) ?? []
          }
          onClose={() =>
            setSelectedBookingId(null)
          }
          onReschedule={(b) => {
            setSelectedBookingId(null)
            setDirectRescheduleTarget(b)
          }}
        />
      )}

      {directRescheduleTarget && (
        <ConflictResolutionModal
          mode="direct"
          booking={directRescheduleTarget}
          onClose={() => setDirectRescheduleTarget(null)}
          onCompleted={() => {
            setDirectRescheduleTarget(null)
            refreshSchedule()
          }}
        />
      )}
    </div>
  )
}
