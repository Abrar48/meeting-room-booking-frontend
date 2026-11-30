import { useEffect, useState } from 'react'

import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Info,
  UsersRound,
} from 'lucide-react'

import {
  Link,
  useSearchParams,
} from 'react-router'

import { useAuth } from '../../hooks/useAuth'

import { ROUTES } from '../../routes/routePaths'

import {
  getBookingTimestamp,
  isValidBookingDate,
  isValidBookingTime,
  readQuickBookSelection,
} from '../../utils/quickBookUtils'

import {
  getTodayDate,
} from '../../utils/scheduleUtils'

import type {
  QuickBookSelection,
} from '../../utils/quickBookUtils'

import '../../styles/quick-book.css'

interface BookingDraft {
  date: string
  startTime: string
  endTime: string
  purpose: string
  notes: string
}

interface BookingFormProps {
  selection: QuickBookSelection | null
  hasQuickBookParams: boolean
}

function BookingForm({
  selection,
  hasQuickBookParams,
}: BookingFormProps) {
  const { user } = useAuth()

  const [draft, setDraft] =
    useState<BookingDraft>(() => ({
      date: selection?.date ?? '',
      startTime: selection?.startTime ?? '',
      endTime: '',
      purpose: '',
      notes: '',
    }))

  const [now, setNow] = useState(() => Date.now())

useEffect(() => {
  const timer = window.setInterval(() => {
    setNow(Date.now())
  }, 1000)

  return () => {
    window.clearInterval(timer)
  }
}, [])

const today = getTodayDate()

  const teamName =
    user?.team_name?.trim() ||
    'No team assigned'

  const dateInvalid =
    Boolean(draft.date) &&
    (
      !isValidBookingDate(draft.date) ||
      draft.date < today
    )

  const startInvalid =
  Boolean(draft.date && draft.startTime) &&
  (
    !isValidBookingTime(draft.startTime) ||
    getBookingTimestamp(
      draft.date,
      draft.startTime,
    ) < now
  )

  const endInvalid =
    Boolean(draft.startTime && draft.endTime) &&
    (
      !isValidBookingTime(draft.endTime) ||
      draft.endTime <= draft.startTime
    )

  function updateField(
    field: keyof BookingDraft,
    value: string,
  ) {
    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  return (
    <div className="user-page booking-request-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>New Booking Request</h1>

        <p>
          Prepare a meeting room booking request
          for your team.
        </p>
      </header>

      <Link
        to={ROUTES.ROOM_SCHEDULE}
        className="booking-back-link"
      >
        <ArrowLeft
          size={18}
          aria-hidden="true"
        />

        Back to Room Schedule
      </Link>

      {selection && (
        <div
          className="booking-prefill-banner"
          role="status"
        >
          <CheckCircle2
            size={23}
            aria-hidden="true"
          />

          <div>
            <strong>
              Quick Book selection applied
            </strong>

            <p>
              Your meeting date and start time
              have been pre-filled from the
              Room Schedule.
            </p>
          </div>
        </div>
      )}

      {hasQuickBookParams && !selection && (
        <div
          className="quick-book-error booking-invalid-selection"
          role="alert"
        >
          <AlertCircle
            size={21}
            aria-hidden="true"
          />

          <div>
            <strong>
              Invalid or expired time selection
            </strong>

            <p>
              Please select a new date and start time
              or return to the Room Schedule.
            </p>
          </div>
        </div>
      )}

      <section className="booking-form-card">
        <div className="booking-form-heading">
          <div className="user-card-icon">
            <CalendarPlus
              size={25}
              aria-hidden="true"
            />
          </div>

          <div>
            <h2>Meeting Details</h2>

            <p>
              All times use Bangladesh time · UTC+6
            </p>
          </div>
        </div>

        <div className="booking-team-information">
          <UsersRound
            size={21}
            aria-hidden="true"
          />

          <div>
            <span>Requesting Team</span>

            <strong>{teamName}</strong>
          </div>
        </div>

        <form
          className="booking-request-form"
          onSubmit={(event) => {
            event.preventDefault()
          }}
        >
          <div className="booking-form-field">
            <label htmlFor="booking-date">
              <CalendarDays
                size={17}
                aria-hidden="true"
              />

              Meeting Date
              <span className="booking-required">*</span>
            </label>

            <input
              id="booking-date"
              type="date"
              min={today}
              max="9998-12-31"
              value={draft.date}
              required
              aria-invalid={dateInvalid}
              aria-describedby={
                dateInvalid
                  ? 'booking-date-error'
                  : undefined
              }
              onChange={(event) =>
                updateField(
                  'date',
                  event.target.value,
                )
              }
            />

            {dateInvalid && (
              <p
                id="booking-date-error"
                className="booking-field-error"
                role="alert"
              >
                Select today or a future date.
              </p>
            )}
          </div>

          <div className="booking-time-grid">
            <div className="booking-form-field">
              <label htmlFor="booking-start-time">
                <Clock3
                  size={17}
                  aria-hidden="true"
                />

                Start Time
                <span className="booking-required">*</span>
              </label>

              <input
                id="booking-start-time"
                type="time"
                value={draft.startTime}
                required
                aria-invalid={startInvalid}
                aria-describedby={
                  startInvalid
                    ? 'booking-start-error'
                    : undefined
                }
                onChange={(event) =>
                  updateField(
                    'startTime',
                    event.target.value,
                  )
                }
              />

              {startInvalid && (
                <p
                  id="booking-start-error"
                  className="booking-field-error"
                  role="alert"
                >
                  Select a valid future start time.
                </p>
              )}
            </div>

            <div className="booking-form-field">
              <label htmlFor="booking-end-time">
                <Clock3
                  size={17}
                  aria-hidden="true"
                />

                End Time
                <span className="booking-required">*</span>
              </label>

              <input
                id="booking-end-time"
                type="time"
                value={draft.endTime}
                required
                aria-invalid={endInvalid}
                aria-describedby={
                  endInvalid
                    ? 'booking-end-error'
                    : undefined
                }
                onChange={(event) =>
                  updateField(
                    'endTime',
                    event.target.value,
                  )
                }
              />

              {endInvalid && (
                <p
                  id="booking-end-error"
                  className="booking-field-error"
                  role="alert"
                >
                  End time must be after start time.
                </p>
              )}
            </div>
          </div>

          <div className="booking-form-field">
            <label htmlFor="booking-purpose">
              Meeting Purpose
              <span className="booking-required">*</span>
            </label>

            <input
              id="booking-purpose"
              type="text"
              placeholder="Enter meeting purpose"
              value={draft.purpose}
              required
              onChange={(event) =>
                updateField(
                  'purpose',
                  event.target.value,
                )
              }
            />
          </div>

          <div className="booking-form-field">
            <label htmlFor="booking-notes">
              Private Notes

              <span className="booking-optional">
                Optional
              </span>
            </label>

            <textarea
              id="booking-notes"
              rows={4}
              placeholder="Enter additional meeting notes"
              value={draft.notes}
              onChange={(event) =>
                updateField(
                  'notes',
                  event.target.value,
                )
              }
            />

            <p className="booking-field-hint">
              Private notes must not appear in
              the public room schedule.
            </p>
          </div>

          <div className="booking-form-notice">
            <Info size={21} aria-hidden="true" />

            <p>
              This form currently supports booking
              preparation and Quick Book pre-filling.
              Request submission will be enabled
              in the booking form integration task.
            </p>
          </div>

          <div className="booking-form-actions">
            <Link
              to={ROUTES.ROOM_SCHEDULE}
              className="booking-secondary-button"
            >
              Cancel
            </Link>

            <button
              type="submit"
              className="booking-submit-button"
              disabled
            >
              <CalendarPlus
                size={19}
                aria-hidden="true"
              />

              Submit Request
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function NewRequestPage() {
  const [searchParams] = useSearchParams()

  const selection =
    readQuickBookSelection(searchParams)

  const hasQuickBookParams =
    searchParams.has('date') ||
    searchParams.has('start_time')

  return (
    <BookingForm
      key={searchParams.toString()}
      selection={selection}
      hasQuickBookParams={hasQuickBookParams}
    />
  )
}