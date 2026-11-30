
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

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

import { Link, useSearchParams } from 'react-router'

import {
  bookingApi,
  getBookingErrorMessage,
} from '../../api/bookings'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import {
  getBookingTimestamp,
  isValidBookingDate,
  isValidBookingTime,
  readQuickBookSelection,
} from '../../utils/quickBookUtils'

import type {
  QuickBookSelection,
} from '../../utils/quickBookUtils'

import type { Booking } from '../../types/booking'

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

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [submitError, setSubmitError] =
    useState<string | null>(null)

  const [createdBooking, setCreatedBooking] =
    useState<Booking | null>(null)

  const [submissionUncertain, setSubmissionUncertain] =
    useState(false)

  const submissionLock = useRef(false)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  const today = new Date(now + 6 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)

  const teamName =
    user?.team_name?.trim() ||
    'No team assigned'

  const hasTeam =
    user?.team_id != null &&
    user.role === 'TEAM_MEMBER'

  const formLocked =
    isSubmitting ||
    createdBooking !== null ||
    submissionUncertain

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
      ) <= now
    )

  const endInvalid =
    Boolean(draft.startTime && draft.endTime) &&
    (
      !isValidBookingTime(draft.endTime) ||
      draft.endTime <= draft.startTime
    )

  const purposeInvalid =
    draft.purpose.length > 255 ||
    (
      draft.purpose.length > 0 &&
      !draft.purpose.trim()
    )

  function updateField(
    field: keyof BookingDraft,
    value: string,
  ) {
    setSubmitError(null)

    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submissionLock.current || formLocked) {
      return
    }

    setSubmitError(null)

    if (!hasTeam) {
      setSubmitError(
        'You must be assigned to a team to submit a request.',
      )
      return
    }

    if (
      !isValidBookingDate(draft.date) ||
      draft.date < today
    ) {
      setSubmitError(
        'Please select today or a future date.',
      )
      return
    }

    if (
      !isValidBookingTime(draft.startTime) ||
      !isValidBookingTime(draft.endTime)
    ) {
      setSubmitError(
        'Please enter valid start and end times.',
      )
      return
    }

    const startTimestamp = getBookingTimestamp(
      draft.date,
      draft.startTime,
    )

    const endTimestamp = getBookingTimestamp(
      draft.date,
      draft.endTime,
    )

    if (
      !Number.isFinite(startTimestamp) ||
      startTimestamp <= Date.now()
    ) {
      setSubmitError(
        'The meeting start time must be in the future.',
      )
      return
    }

    if (
      !Number.isFinite(endTimestamp) ||
      endTimestamp <= startTimestamp
    ) {
      setSubmitError(
        'End time must be after start time.',
      )
      return
    }

    const purpose = draft.purpose.trim()

    if (!purpose || purpose.length > 255) {
      setSubmitError(
        'Meeting purpose must contain between 1 and 255 characters.',
      )
      return
    }

    submissionLock.current = true
    setIsSubmitting(true)

    try {
      const booking = await bookingApi.createBooking({
        purpose,
        start_time: new Date(
          startTimestamp,
        ).toISOString(),
        end_time: new Date(
          endTimestamp,
        ).toISOString(),
        notes: draft.notes.trim(),
      })

      setCreatedBooking(booking)
    } catch (error: unknown) {
      const message = getBookingErrorMessage(error)

      setSubmitError(message)

      if (message.includes('before submitting again')) {
        setSubmissionUncertain(true)
      }
    } finally {
      setIsSubmitting(false)
      submissionLock.current = false
    }
  }

  function resetForm() {
    setDraft({
      date: '',
      startTime: '',
      endTime: '',
      purpose: '',
      notes: '',
    })

    setCreatedBooking(null)
    setSubmitError(null)
  }

  return (
    <div className="user-page booking-request-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>New Booking Request</h1>

        <p>
          Submit a meeting room booking request
          for your team.
        </p>
      </header>

      <Link
        to={ROUTES.ROOM_SCHEDULE}
        className="booking-back-link"
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back to Room Schedule
      </Link>

      {selection && !createdBooking &&
        draft.date === selection.date &&
        draft.startTime === selection.startTime && (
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

      {hasQuickBookParams && !selection &&
        !createdBooking && (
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
                Please select a new date and start
                time or return to the Room Schedule.
              </p>
            </div>
          </div>
        )}

      {createdBooking && (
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
              Booking request submitted successfully
            </strong>

            <p>
              Booking reference: #{createdBooking.id}
              {' · '}
              Status: {createdBooking.status}
            </p>

            {createdBooking.status === 'PENDING' && (
              <p>
                Your request is awaiting administrator
                approval. The room is not yet reserved.
              </p>
            )}
          </div>
        </div>
      )}

      {submitError && (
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
              {submissionUncertain
                ? 'Submission could not be verified'
                : 'Unable to submit request'}
            </strong>

            <p>{submitError}</p>
          </div>
        </div>
      )}

      {!hasTeam && (
        <div
          className="quick-book-error booking-invalid-selection"
          role="alert"
        >
          <AlertCircle
            size={21}
            aria-hidden="true"
          />

          <div>
            <strong>No eligible team assigned</strong>

            <p>
              Please contact your administrator
              before submitting a booking request.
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
          onSubmit={handleSubmit}
          aria-busy={isSubmitting}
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
              disabled={formLocked}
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
                disabled={formLocked}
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
                disabled={formLocked}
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
              maxLength={255}
              required
              disabled={formLocked}
              aria-invalid={purposeInvalid}
              onChange={(event) =>
                updateField(
                  'purpose',
                  event.target.value,
                )
              }
            />

            <p className="booking-field-hint">
              {draft.purpose.length}/255 characters
            </p>

            {purposeInvalid && (
              <p
                className="booking-field-error"
                role="alert"
              >
                Enter a valid meeting purpose.
              </p>
            )}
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
              disabled={formLocked}
              onChange={(event) =>
                updateField(
                  'notes',
                  event.target.value,
                )
              }
            />

            <p className="booking-field-hint">
              Private notes will not appear in
              the public room schedule.
            </p>
          </div>

          <div className="booking-form-notice">
            <Info size={21} aria-hidden="true" />

            <p>
              Requests require administrator approval.
              Availability will be checked when you
              submit your request. Submitting a request
              does not guarantee a confirmed booking.
            </p>
          </div>

          <div className="booking-form-actions">
            {!isSubmitting && (
              <Link
                to={ROUTES.ROOM_SCHEDULE}
                className="booking-secondary-button"
              >
                {createdBooking
                  ? 'Back to Schedule'
                  : 'Cancel'}
              </Link>
            )}

            {createdBooking ? (
              <button
                type="button"
                className="booking-submit-button"
                onClick={resetForm}
              >
                <CalendarPlus
                  size={19}
                  aria-hidden="true"
                />

                Create Another Request
              </button>
            ) : (
              <button
                type="submit"
                className="booking-submit-button"
                disabled={
                  formLocked ||
                  !hasTeam ||
                  dateInvalid ||
                  startInvalid ||
                  endInvalid ||
                  purposeInvalid ||
                  !draft.date ||
                  !draft.startTime ||
                  !draft.endTime ||
                  !draft.purpose.trim()
                }
              >
                <CalendarPlus
                  size={19}
                  aria-hidden="true"
                />

                {isSubmitting
                  ? 'Submitting Request...'
                  : 'Submit Request'}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  )
}

function BookingRequestContent({
  query,
}: {
  query: string
}) {
  const [selection] = useState(() =>
    readQuickBookSelection(
      new URLSearchParams(query),
    ),
  )

  const params = new URLSearchParams(query)

  const hasQuickBookParams =
    params.has('date') ||
    params.has('start_time')

  return (
    <BookingForm
      selection={selection}
      hasQuickBookParams={hasQuickBookParams}
    />
  )
}

export default function NewRequestPage() {
  const [searchParams] = useSearchParams()

  const query = searchParams.toString()

  return (
    <BookingRequestContent
      key={query}
      query={query}
    />
  )
}
