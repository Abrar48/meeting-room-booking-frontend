import {
  useEffect,
  useState,
} from 'react'

import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UsersRound,
} from 'lucide-react'

import { useNavigate } from 'react-router'

import { scheduleApi } from '../../api/schedule'

import type {
  AvailableSlot,
  ScheduleBooking,
  ScheduleView,
} from '../../types/schedule'

import {
  addDays,
  formatDateLabel,
  formatDuration,
  formatShortDate,
  formatSlotTime,
  getApiDateRange,
  getBookedMinutes,
  getDailySlots,
  getTodayDate,
  getVisibleDates,
} from '../../utils/scheduleUtils'

import {
  buildQuickBookUrl,
  getQuickBookSelection,
  isValidBookingDate,
} from '../../utils/quickBookUtils'

import '../../styles/room-schedule.css'
import '../../styles/quick-book.css'

type ScheduleRequestState =
  | {
      key: string
      status: 'success'
      bookings: ScheduleBooking[]
    }
  | {
      key: string
      status: 'error'
    }

interface DailyScheduleProps {
  date: string
  bookings: ScheduleBooking[]
  now: number
}

function DailySchedule({
  date,
  bookings,
  now,
}: DailyScheduleProps) {
  const navigate = useNavigate()

  const slots = getDailySlots(date, bookings)

  const bookedSlots = slots.filter(
    (slot) => slot.type === 'booked',
  )

  const bookedMinutes = getBookedMinutes(slots)

  const today = getTodayDate()

  const [quickBookError, setQuickBookError] =
    useState('')

  function handleQuickBook(
    slot: AvailableSlot,
  ) {
    const selection = getQuickBookSelection(
      date,
      slot,
    )

    if (!selection) {
      setQuickBookError(
        'This time slot has already passed. Please select another slot.',
      )

      return
    }

    setQuickBookError('')

    navigate(
      buildQuickBookUrl(selection),
    )
  }

  return (
    <section className="schedule-day-card">
      <header className="schedule-day-header">
        <div>
          <div className="schedule-day-title">
            <CalendarDays
              size={19}
              aria-hidden="true"
            />

            <h2>{formatDateLabel(date)}</h2>

            {date === today && (
              <span className="schedule-today-badge">
                Today
              </span>
            )}
          </div>

          <p>
            {bookedSlots.length}{' '}
            confirmed{' '}
            {bookedSlots.length === 1
              ? 'booking'
              : 'bookings'}
          </p>
        </div>

        <div className="schedule-booked-duration">
          <Clock3 size={17} aria-hidden="true" />

          {bookedMinutes === 0
            ? '0 min'
            : formatDuration(
                0,
                bookedMinutes * 60000,
              )}{' '}
          booked
        </div>
      </header>

      {bookedSlots.length === 0 && (
        <div className="schedule-empty-message">
          <CheckCircle2
            size={20}
            aria-hidden="true"
          />

          <span>
            No confirmed bookings for this date.
          </span>
        </div>
      )}

      {quickBookError && (
        <div
          className="quick-book-error"
          role="alert"
        >
          <AlertCircle
            size={18}
            aria-hidden="true"
          />

          {quickBookError}
        </div>
      )}

      <div className="schedule-timeline">
        {slots.map((slot, index) => {
          const selection =
            slot.type === 'available'
              ? getQuickBookSelection(
                  date,
                  slot,
                  now,
                )
              : null

          return (
            <article
              key={
                slot.type === 'booked'
                  ? `${date}-booking-${slot.booking.id}-${index}`
                  : `${date}-free-${slot.start}`
              }
              className={
                slot.type === 'booked'
                  ? 'schedule-slot schedule-slot-booked'
                  : 'schedule-slot schedule-slot-available'
              }
            >
              <div className="schedule-slot-time">
                <Clock3
                  size={16}
                  aria-hidden="true"
                />

                <strong>
                  {formatSlotTime(slot.start, date)}
                  {' – '}
                  {formatSlotTime(slot.end, date)}
                </strong>

                <span>
                  {formatDuration(
                    slot.start,
                    slot.end,
                  )}
                </span>
              </div>

              {slot.type === 'booked' ? (
                <div className="schedule-slot-details">
                  <span className="schedule-status-badge booked">
                    Confirmed
                  </span>

                  <h3>
                    {slot.booking.purpose ||
                      'Meeting'}
                  </h3>

                  <p className="schedule-booking-team">
                    <UsersRound
                      size={17}
                      aria-hidden="true"
                    />

                    {slot.booking.team_name ||
                      'Team not specified'}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  className="schedule-slot-details quick-book-slot"
                  disabled={!selection}
                  onClick={() =>
                    handleQuickBook(slot)
                  }
                  aria-label={
                    selection
                      ? `Book ${formatDateLabel(date)} from ${selection.startTime}`
                      : 'This time slot is no longer bookable'
                  }
                >
                  <span className="quick-book-slot-main">
                    <span
                      className={
                        selection
                          ? 'schedule-status-badge available'
                          : 'quick-book-past-badge'
                      }
                    >
                      {selection
                        ? 'Available'
                        : 'Past / Unavailable'}
                    </span>

                    <span className="quick-book-slot-title">
                      Open time slot
                    </span>

                    <span className="quick-book-slot-description">
                      No confirmed booking during
                      this interval.
                    </span>

                    {selection && (
                      <span className="quick-book-action">
                        <CalendarPlus
                          size={16}
                          aria-hidden="true"
                        />

                        Book this slot
                      </span>
                    )}
                  </span>

                  {selection && (
                    <span
                      className="quick-book-slot-icon"
                      aria-hidden="true"
                    >
                      <CalendarPlus size={24} />
                    </span>
                  )}
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default function RoomSchedulePage() {
  const [selectedDate, setSelectedDate] =
    useState(getTodayDate)

  const [view, setView] =
    useState<ScheduleView>('day')

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  const [requestState, setRequestState] =
    useState<ScheduleRequestState | null>(null)

  const [now, setNow] =
    useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(Date.now()),
      30000,
    )

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  const visibleDates = getVisibleDates(
    selectedDate,
    view,
  )

  const firstDate = visibleDates[0]!

  const lastDate =
    visibleDates[visibleDates.length - 1]!

  const apiRange = getApiDateRange(
    firstDate,
    lastDate,
  )

  const apiStartDate = apiRange.startDate
  const apiEndDate = apiRange.endDate

  const requestKey =
    `${apiStartDate}:${apiEndDate}:${refreshVersion}`

  const currentRequest =
    requestState?.key === requestKey
      ? requestState
      : null

  const isLoading = currentRequest === null

  const hasError =
    currentRequest?.status === 'error'

  useEffect(() => {
    const controller = new AbortController()

    async function loadSchedule() {
      try {
        const result =
          await scheduleApi.getSchedule(
            {
              startDate: apiStartDate,
              endDate: apiEndDate,
            },
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setRequestState({
          key: requestKey,
          status: 'success',
          bookings: result.bookings,
        })
      } catch {
        if (controller.signal.aborted) {
          return
        }

        setRequestState({
          key: requestKey,
          status: 'error',
        })
      }
    }

    void loadSchedule()

    return () => {
      controller.abort()
    }
  }, [
    apiStartDate,
    apiEndDate,
    requestKey,
  ])

  function refreshSchedule() {
    setNow(Date.now())

    setRefreshVersion(
      (previous) => previous + 1,
    )
  }

  function moveDate(direction: number) {
    const amount =
      view === 'day' ? 1 : 7

    const nextDate = addDays(
      selectedDate,
      direction * amount,
    )

    if (
      isValidBookingDate(nextDate) &&
      nextDate >= '1900-01-01' &&
      nextDate <= '9998-12-31'
    ) {
      setSelectedDate(nextDate)
    }
  }

  const rangeLabel =
    view === 'day'
      ? formatDateLabel(selectedDate)
      : `${formatShortDate(firstDate)} – ${formatShortDate(lastDate)}`

  return (
    <div className="user-page room-schedule-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>Room Schedule</h1>

        <p>
          View confirmed meeting room bookings
          and explore available time slots.
        </p>
      </header>

      <section className="schedule-toolbar">
        <div className="schedule-toolbar-top">
          <div className="schedule-toolbar-heading">
            <div className="user-card-icon">
              <CalendarRange
                size={24}
                aria-hidden="true"
              />
            </div>

            <div>
              <h2>Room Availability</h2>

              <p>Bangladesh time · UTC+6</p>
            </div>
          </div>

          <button
            type="button"
            className="schedule-control-button"
            onClick={refreshSchedule}
            disabled={isLoading}
          >
            <RefreshCw
              size={17}
              className={
                isLoading
                  ? 'schedule-spinner'
                  : undefined
              }
              aria-hidden="true"
            />

            Refresh
          </button>
        </div>

        <div className="schedule-toolbar-controls">
          <div className="schedule-date-navigation">
            <button
              type="button"
              className="schedule-control-button"
              onClick={() => moveDate(-1)}
              aria-label={
                view === 'day'
                  ? 'Previous day'
                  : 'Previous week'
              }
            >
              <ChevronLeft
                size={20}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              className="schedule-control-button"
              onClick={() =>
                setSelectedDate(getTodayDate())
              }
            >
              Today
            </button>

            <button
              type="button"
              className="schedule-control-button"
              onClick={() => moveDate(1)}
              aria-label={
                view === 'day'
                  ? 'Next day'
                  : 'Next week'
              }
            >
              <ChevronRight
                size={20}
                aria-hidden="true"
              />
            </button>

            <input
              type="date"
              className="schedule-date-input"
              aria-label="Select schedule date"
              value={selectedDate}
              min="1900-01-01"
              max="9998-12-31"
              onChange={(event) => {
                if (
                  event.target.value &&
                  event.target.validity.valid &&
                  isValidBookingDate(
                    event.target.value,
                  )
                ) {
                  setSelectedDate(
                    event.target.value,
                  )
                }
              }}
            />
          </div>

          <div
            className="schedule-view-switch"
            role="group"
            aria-label="Schedule view"
          >
            <button
              type="button"
              className={
                view === 'day'
                  ? 'is-selected'
                  : ''
              }
              aria-pressed={view === 'day'}
              onClick={() => setView('day')}
            >
              Day
            </button>

            <button
              type="button"
              className={
                view === 'week'
                  ? 'is-selected'
                  : ''
              }
              aria-pressed={view === 'week'}
              onClick={() => setView('week')}
            >
              Week
            </button>
          </div>
        </div>

        <div className="schedule-range">
          {rangeLabel}
        </div>

        <div className="schedule-legend">
          <span>
            <i className="schedule-legend-dot booked" />
            Confirmed booking
          </span>

          <span>
            <i className="schedule-legend-dot available" />
            Available slot
          </span>
        </div>
      </section>

      <div
        className="quick-book-instruction"
        role="note"
      >
        <CalendarPlus
          size={22}
          aria-hidden="true"
        />

        <div>
          <strong>Quick Book</strong>

          <p>
            Click an available time slot to open
            a new booking request with the date
            and start time already filled in.
          </p>
        </div>
      </div>

      <div
        className="schedule-privacy-note"
        role="note"
      >
        <ShieldCheck
          size={20}
          aria-hidden="true"
        />

        <p>
          Only confirmed booking times, team names,
          and meeting purposes are displayed.
          Private notes and requester information
          are not shown.
        </p>
      </div>

      <div aria-busy={isLoading}>
        {isLoading && (
          <div
            className="schedule-state-card"
            role="status"
          >
            <Loader2
              size={34}
              className="schedule-spinner"
              aria-hidden="true"
            />

            <h2>Loading room schedule</h2>

            <p>
              Retrieving confirmed bookings and
              calculating available time slots.
            </p>
          </div>
        )}

        {hasError && (
          <div
            className="schedule-state-card schedule-error-state"
            role="alert"
          >
            <AlertCircle
              size={34}
              aria-hidden="true"
            />

            <h2>Unable to load schedule</h2>

            <p>
              The schedule could not be retrieved.
              Please check your connection and
              try again.
            </p>

            <button
              type="button"
              className="schedule-primary-button"
              onClick={refreshSchedule}
            >
              <RefreshCw
                size={17}
                aria-hidden="true"
              />

              Retry
            </button>
          </div>
        )}

        {currentRequest?.status === 'success' && (
          <div
            className={
              view === 'week'
                ? 'schedule-day-list schedule-week-view'
                : 'schedule-day-list'
            }
          >
            {visibleDates.map((date) => (
              <DailySchedule
                key={`${date}-${requestKey}`}
                date={date}
                bookings={currentRequest.bookings}
                now={now}
              />
            ))}
          </div>
        )}
      </div>

      <p className="schedule-bottom-note">
        Availability is based on confirmed bookings
        at the time of the latest successful request.
        An available slot does not guarantee booking
        approval. Past times are shown for reference.
      </p>
    </div>
  )
}