
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LoaderCircle,
  RefreshCw,
  UsersRound,
  UserRound,
  XCircle,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'

import type {
  AdminBooking,
  AdminBookingDecision,
} from '../../types/adminBooking'

import { ExtensionRequestsSection } from '../../components/admin/ExtensionRequestsSection'
import { RescheduleAndAwaitingSection } from '../../components/admin/RescheduleAndAwaitingSection'
import { ReschedulePendingModal } from '../../components/admin/ReschedulePendingModal'
import '../../styles/pending-queue.css'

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

function formatDate(value: string): string {
  return dateFormatter.format(new Date(value))
}

function formatTime(value: string): string {
  return timeFormatter.format(new Date(value))
}

interface SelectedDecision {
  booking: AdminBooking
  action: AdminBookingDecision
}

interface PendingBookingCardProps {
  booking: AdminBooking
  now: number
  isBusy: boolean
  onDecision: (
    booking: AdminBooking,
    action: AdminBookingDecision,
  ) => void
  onReschedule: (booking: AdminBooking) => void
}

function PendingBookingCard({
  booking,
  now,
  isBusy,
  onDecision,
  onReschedule,
}: PendingBookingCardProps) {
  const isPastRequestedStart = Date.parse(booking.start_time) <= now
  const requesterName = [
    booking.requester.first_name,
    booking.requester.last_name,
  ].filter(Boolean).join(' ')

  const startDate = formatDate(
    booking.start_time,
  )

  const endDate = formatDate(
    booking.end_time,
  )

  return (
    <article className="pending-booking-card">
      <div className="pending-booking-header">
        <div className="pending-booking-heading">
          <span className="pending-booking-reference">
            REQUEST #{booking.id}
          </span>

          <h2>{booking.purpose}</h2>

          <p>
            Submitted {formatDate(booking.created_at)}
            {' · '}
            {formatTime(booking.created_at)}
          </p>
        </div>

        <span className="pending-booking-status">
          PENDING
        </span>
      </div>

      <div className="pending-booking-meta">
        <div className="pending-meta-item">
          <UsersRound
            size={20}
            aria-hidden="true"
          />

          <div>
            <span>Requesting Team</span>
            <strong>{booking.team_name}</strong>
          </div>
        </div>

        <div className="pending-meta-item">
          <UserRound
            size={20}
            aria-hidden="true"
          />

          <div>
            <span>Requested By</span>

            <strong>
              {requesterName ||
                booking.requester.username}
            </strong>

            <small>
              @{booking.requester.username}
            </small>
          </div>
        </div>

        <div className="pending-meta-item">
          <CalendarDays
            size={20}
            aria-hidden="true"
          />

          <div>
            <span>Meeting Date</span>

            <strong>
              {startDate === endDate
                ? startDate
                : `${startDate} – ${endDate}`}
            </strong>
          </div>
        </div>

        <div className="pending-meta-item">
          <Clock3
            size={20}
            aria-hidden="true"
          />

          <div>
            <span>Meeting Time</span>

            <strong>
              {formatTime(booking.start_time)}
              {' – '}
              {formatTime(booking.end_time)}
            </strong>
          </div>
        </div>
      </div>

      <details className="pending-booking-details">
        <summary>View request details</summary>

        <div className="pending-details-body">
          <div>
            <strong>Private Notes</strong>

            <p>
              {booking.notes ||
                'No private notes provided.'}
            </p>
          </div>

          <div>
            <strong>Requester Email</strong>

            <p>
              {booking.requester.email ||
                'No email available.'}
            </p>
          </div>
        </div>
      </details>

      <div className="pending-booking-footer">
        <span>
          {isPastRequestedStart
            ? 'Requested time has passed (same-day reschedule required)'
            : 'Awaiting administrator decision'}
        </span>

        <div className="pending-booking-actions">
          <button
            type="button"
            className="pending-button is-reject"
            disabled={isBusy}
            onClick={() =>
              onDecision(booking, 'reject')
            }
          >
            <XCircle
              size={18}
              aria-hidden="true"
            />

            Reject
          </button>

          {isPastRequestedStart ? (
            <button
              type="button"
              className="pending-button is-approve"
              disabled={isBusy}
              onClick={() => onReschedule(booking)}
            >
              <Clock3 size={18} aria-hidden="true" />
              Reschedule & Approve
            </button>
          ) : (
            <button
              type="button"
              className="pending-button is-approve"
              disabled={isBusy}
              onClick={() =>
                onDecision(booking, 'approve')
              }
            >
              <CheckCircle2
                size={18}
                aria-hidden="true"
              />

              Approve
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

interface DecisionDialogProps {
  selected: SelectedDecision
  isSubmitting: boolean
  error: string | null
  onClose: () => void
  onSubmit: (note: string) => Promise<void>
}

function DecisionDialog({
  selected,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: DecisionDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)

  const [note, setNote] = useState('')

  const isApprove =
    selected.action === 'approve'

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

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!isSubmitting) {
      void onSubmit(note.trim())
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="pending-decision-dialog"
      aria-labelledby="pending-decision-title"
      onCancel={(event) => {
        event.preventDefault()

        if (!isSubmitting) {
          onClose()
        }
      }}
    >
      <form onSubmit={handleSubmit}>
        <div
          className={
            'pending-dialog-icon ' +
            (isApprove
              ? 'is-approve'
              : 'is-reject')
          }
        >
          {isApprove ? (
            <CheckCircle2
              size={30}
              aria-hidden="true"
            />
          ) : (
            <XCircle
              size={30}
              aria-hidden="true"
            />
          )}
        </div>

        <h2 id="pending-decision-title">
          {isApprove
            ? 'Approve Booking Request'
            : 'Reject Booking Request'}
        </h2>

        <p className="pending-dialog-description">
          Request #{selected.booking.id}
          {' · '}
          {selected.booking.purpose}
        </p>

        <div className="pending-dialog-summary">
          <strong>
            {selected.booking.team_name}
          </strong>

          <span>
            {formatDate(
              selected.booking.start_time,
            )}
            {' · '}
            {formatTime(
              selected.booking.start_time,
            )}
            {' – '}
            {formatDate(
              selected.booking.end_time,
            )}
            {' · '}
            {formatTime(
              selected.booking.end_time,
            )}
          </span>
        </div>

        <label htmlFor="admin-decision-note">
          Administrator Decision Note
          <small>Optional</small>
        </label>

        <textarea
          id="admin-decision-note"
          rows={4}
          value={note}
          disabled={isSubmitting}
          placeholder={
            isApprove
              ? 'Enter an approval note...'
              : 'Enter the reason for rejection...'
          }
          onChange={(event) =>
            setNote(event.target.value)
          }
        />

        <p className="pending-dialog-notice">
          {isApprove
            ? 'Approval will reserve the room if the time slot is available.'
            : 'Rejection will decline this booking request.'}
          {' The decision note will be visible to the requesting team.'}
        </p>

        {error && (
          <div
            className="pending-feedback is-error"
            role="alert"
          >
            <AlertCircle
              size={20}
              aria-hidden="true"
            />

            <span>{error}</span>
          </div>
        )}

        <div className="pending-dialog-actions">
          <button
            type="button"
            className="pending-button is-secondary"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="submit"
            className={
              'pending-button ' +
              (isApprove
                ? 'is-approve'
                : 'is-reject-solid')
            }
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <LoaderCircle
                size={18}
                className="pending-spinner"
                aria-hidden="true"
              />
            )}

            {isSubmitting
              ? 'Processing...'
              : isApprove
                ? 'Confirm Approval'
                : 'Confirm Rejection'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function PendingQueuePage() {
  const [bookings, setBookings] =
    useState<AdminBooking[]>([])

  const [isLoading, setIsLoading] =
    useState(true)

  const [loadError, setLoadError] =
    useState<string | null>(null)

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  const [selected, setSelected] =
    useState<SelectedDecision | null>(null)
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AdminBooking | null>(null)
  const [now] = useState(() => Date.now())

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [actionError, setActionError] =
    useState<string | null>(null)

  const [successMessage, setSuccessMessage] =
    useState<string | null>(null)

  const decisionLock = useRef(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadPendingBookings() {
      try {
        const result =
          await adminBookingApi.getBookings(
            'PENDING',
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        setBookings(result.bookings)
        setLoadError(null)
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return
        }

        setBookings([])

        setLoadError(
          getAdminBookingErrorMessage(
            error,
            'Unable to load pending booking requests.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadPendingBookings()

    return () => {
      controller.abort()
    }
  }, [refreshVersion])

  function refreshQueue() {
    setIsLoading(true)
    setLoadError(null)

    setRefreshVersion(
      (previous) => previous + 1,
    )
  }

  function openDecision(
    booking: AdminBooking,
    action: AdminBookingDecision,
  ) {
    if (
      isLoading ||
      isSubmitting ||
      booking.status !== 'PENDING'
    ) {
      return
    }

    setActionError(null)
    setSuccessMessage(null)
    setSelected({ booking, action })
  }

  function closeDecision() {
    if (
      isSubmitting ||
      decisionLock.current
    ) {
      return
    }

    setSelected(null)
    setActionError(null)

    refreshQueue()
  }

  async function submitDecision(note: string) {
    if (
      !selected ||
      decisionLock.current
    ) {
      return
    }

    decisionLock.current = true

    setIsSubmitting(true)
    setActionError(null)
    setSuccessMessage(null)

    try {
      const updatedBooking =
        await adminBookingApi.decideBooking(
          selected.booking.id,
          selected.action,
          {
            decision_note: note,
          },
        )

      setBookings((previous) =>
        previous.filter(
          (booking) =>
            booking.id !== updatedBooking.id,
        ),
      )

      setSuccessMessage(
        `Booking request #${updatedBooking.id} ` +
        `was ${updatedBooking.status.toLowerCase()} successfully.`,
      )

      setSelected(null)

      refreshQueue()
    } catch (error: unknown) {
      setActionError(
        getAdminBookingErrorMessage(
          error,
          'Unable to verify the decision. Close this dialog ' +
          'and refresh the queue before attempting again.',
        ),
      )

      setSelected(null)
      refreshQueue()
    } finally {
      decisionLock.current = false
      setIsSubmitting(false)
    }
  }

  const isBusy =
    isLoading ||
    isSubmitting ||
    selected !== null

  const teamCount = new Set(
    bookings.map((booking) => booking.team_id),
  ).size

  return (
    <div className="user-page admin-page pending-queue-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Pending Queue</h1>

        <p>
          Review, approve or reject meeting room
          booking requests from all teams.
        </p>
      </header>

      <section
        className="pending-queue-overview"
        aria-label="Pending request summary"
      >
        <div className="pending-stat-card">
          <div className="pending-stat-icon">
            <ClipboardList
              size={25}
              aria-hidden="true"
            />
          </div>

          <div>
            <span>Pending Requests</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : bookings.length}
            </strong>
          </div>
        </div>

        <div className="pending-stat-card">
          <div className="pending-stat-icon">
            <UsersRound
              size={25}
              aria-hidden="true"
            />
          </div>

          <div>
            <span>Requesting Teams</span>

            <strong>
              {isLoading || loadError
                ? '—'
                : teamCount}
            </strong>
          </div>
        </div>
      </section>

      <ExtensionRequestsSection onMutated={refreshQueue} />

      <RescheduleAndAwaitingSection onMutated={refreshQueue} />

      <div className="pending-queue-toolbar">
        <div>
          <h2>Booking Approval Queue</h2>

          <p>
            All times use Bangladesh time · UTC+6
          </p>
        </div>

        <button
          type="button"
          className="pending-button is-secondary"
          disabled={isBusy}
          onClick={refreshQueue}
        >
          <RefreshCw
            size={18}
            aria-hidden="true"
            className={
              isLoading
                ? 'pending-spinner'
                : undefined
            }
          />

          Refresh
        </button>
      </div>

      {successMessage && (
        <div
          className="pending-feedback is-success"
          role="status"
        >
          <CheckCircle2
            size={22}
            aria-hidden="true"
          />

          <span>{successMessage}</span>
        </div>
      )}

      {actionError && !selected && (
        <div
          className="pending-feedback is-error"
          role="alert"
        >
          <AlertCircle
            size={22}
            aria-hidden="true"
          />

          <span>{actionError}</span>
        </div>
      )}

      <section
        className="pending-bookings-section"
        aria-busy={isLoading}
      >
        {isLoading ? (
          <div
            className="pending-queue-state"
            role="status"
          >
            <LoaderCircle
              size={38}
              className="pending-spinner"
              aria-hidden="true"
            />

            <h3>Loading pending requests...</h3>

            <p>
              Fetching the latest booking queue.
            </p>
          </div>
        ) : loadError ? (
          <div
            className="pending-queue-state"
            role="alert"
          >
            <AlertCircle
              size={38}
              aria-hidden="true"
            />

            <h3>Unable to load pending requests</h3>

            <p>{loadError}</p>

            <button
              type="button"
              className="pending-button is-primary"
              onClick={refreshQueue}
            >
              Try Again
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="pending-queue-state">
            <CheckCircle2
              size={46}
              aria-hidden="true"
            />

            <h3>You're all caught up!</h3>

            <p>
              There are no pending booking requests
              awaiting administrator approval.
            </p>
          </div>
        ) : (
          <div className="pending-bookings-list">
            {bookings.map((booking) => (
              <PendingBookingCard
                key={booking.id}
                booking={booking}
                now={now}
                isBusy={isBusy}
                onDecision={openDecision}
                onReschedule={setRescheduleTarget}
              />
            ))}
          </div>
        )}
      </section>

      {selected && (
        <DecisionDialog
          key={
            `${selected.booking.id}:${selected.action}`
          }
          selected={selected}
          isSubmitting={isSubmitting}
          error={actionError}
          onClose={closeDecision}
          onSubmit={submitDecision}
        />
      )}

      {rescheduleTarget && (
        <ReschedulePendingModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={(updated) => {
            setRescheduleTarget(null)
            setBookings((prev) => prev.filter((b) => b.id !== updated.id))
            setSuccessMessage(
              `Booking request #${updated.id} was rescheduled and confirmed successfully.`,
            )
            refreshQueue()
          }}
        />
      )}
    </div>
  )
}
