
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ListChecks,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UsersRound,
  XCircle,
} from 'lucide-react'

import { Link } from 'react-router'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import type {
  AdminBooking,
  AdminBookingDecision,
} from '../../types/adminBooking'

import { AdminSilkMeshBackground } from '../../components/admin/AdminSilkMeshBackground'
import { RescheduleAndAwaitingSection } from '../../components/admin/RescheduleAndAwaitingSection'
import { ReschedulePendingModal } from '../../components/admin/ReschedulePendingModal'
import '../../styles/pending-queue.css'
import '../../styles/admin-dashboard.css'

const managementModules = [
  {
    title: 'Pending Queue',
    description:
      'Review pending meeting room booking requests.',
    path: ROUTES.ADMIN_PENDING_QUEUE,
    icon: ListChecks,
  },
  {
    title: 'Master Room Schedule',
    description:
      'Monitor meeting room schedules and availability.',
    path: ROUTES.ADMIN_SCHEDULE,
    icon: CalendarDays,
  },
  {
    title: 'All Bookings',
    description:
      'View and manage meeting room booking records.',
    path: ROUTES.ADMIN_BOOKINGS,
    icon: ClipboardList,
  },
  {
    title: 'Teams & Users',
    description:
      'Manage workspace teams and account access.',
    path: ROUTES.ADMIN_TEAMS_USERS,
    icon: UsersRound,
  },
  {
    title: 'Registration Requests',
    description:
      'Review and approve pending employee self-registrations.',
    path: ROUTES.ADMIN_REGISTRATION_REQUESTS,
    icon: UserPlus,
  },
]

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

function getBangladeshDayRange(now: number) {
  const offset = 6 * 60 * 60 * 1000
  const dayDuration = 24 * 60 * 60 * 1000

  const localDate = new Date(now + offset)
    .toISOString()
    .slice(0, 10)

  const start = Date.parse(
    `${localDate}T00:00:00+06:00`,
  )

  return {
    start,
    end: start + dayDuration,
  }
}

interface SelectedDecision {
  booking: AdminBooking
  action: AdminBookingDecision
}

interface DecisionDialogProps {
  selected: SelectedDecision
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (note: string) => Promise<void>
}

function DashboardDecisionDialog({
  selected,
  isSubmitting,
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
      aria-labelledby="dashboard-decision-title"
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

        <h2 id="dashboard-decision-title">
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

        <label htmlFor="dashboard-decision-note">
          Administrator Decision Note
          <small>Optional</small>
        </label>

        <textarea
          id="dashboard-decision-note"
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

interface PriorityRequestProps {
  booking: AdminBooking
  position: number
  now: number
  isBusy: boolean
  onDecision: (
    booking: AdminBooking,
    action: AdminBookingDecision,
  ) => void
  onReschedule: (booking: AdminBooking) => void
}

function PriorityRequest({
  booking,
  position,
  now,
  isBusy,
  onDecision,
  onReschedule,
}: PriorityRequestProps) {
  const isPastRequestedStart = Date.parse(booking.start_time) <= now
  const startDate = formatDate(
    booking.start_time,
  )

  const endDate = formatDate(
    booking.end_time,
  )

  const meetingStarted =
    Date.parse(booking.start_time) <= now

  const requesterName = [
    booking.requester.first_name,
    booking.requester.last_name,
  ].filter(Boolean).join(' ')

  return (
    <article className="dashboard-priority-card">
      <div className="dashboard-priority-header">
        <div className="dashboard-priority-identity">
          <div className="dashboard-priority-number">
            {position}
          </div>

          <div className="dashboard-priority-title">
            <span>
              REQUEST #{booking.id}
            </span>

            <h3>{booking.purpose}</h3>

            <p>
              {booking.team_name}
              {' · '}
              {requesterName ||
                booking.requester.username}
            </p>
          </div>
        </div>

        <span className="pending-booking-status">
          PENDING
        </span>
      </div>

      <div className="dashboard-priority-meta">
        <div>
          <CalendarDays
            size={18}
            aria-hidden="true"
          />

          <span>
            {startDate === endDate
              ? startDate
              : `${startDate} – ${endDate}`}
          </span>
        </div>

        <div>
          <Clock3
            size={18}
            aria-hidden="true"
          />

          <span>
            {formatTime(booking.start_time)}
            {' – '}
            {formatTime(booking.end_time)}
          </span>
        </div>
      </div>

      {meetingStarted && (
        <div className="dashboard-overdue-notice">
          <AlertCircle
            size={17}
            aria-hidden="true"
          />

          <span>
            The scheduled start time has passed.
          </span>
        </div>
      )}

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
            <strong>Requested By</strong>

            <p>
              {booking.requester.username}
            </p>
          </div>

          <div>
            <strong>Submitted On</strong>

            <p>
              {formatDate(booking.created_at)}
              {' · '}
              {formatTime(booking.created_at)}
            </p>
          </div>
        </div>
      </details>

      <div className="dashboard-priority-footer">
        <span>
          {isPastRequestedStart
            ? 'Requested time has passed'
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
              size={17}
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
              <Clock3 size={17} aria-hidden="true" />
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
                size={17}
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

export default function AdminDashboard() {
  const { user, role } = useAuth()

  const [bookings, setBookings] =
    useState<AdminBooking[]>([])

  const [isLoading, setIsLoading] =
    useState(true)

  const [loadError, setLoadError] =
    useState<string | null>(null)

  const [actionError, setActionError] =
    useState<string | null>(null)

  const [successMessage, setSuccessMessage] =
    useState<string | null>(null)

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  const [selected, setSelected] =
    useState<SelectedDecision | null>(null)
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AdminBooking | null>(null)

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [now, setNow] =
    useState(() => Date.now())

  const decisionLock = useRef(false)

  const fullName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const displayName =
    fullName ||
    user?.username ||
    'Administrator'

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 30000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboard() {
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
        setNow(Date.now())
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return
        }

        setBookings([])

        setLoadError(
          getAdminBookingErrorMessage(
            error,
            'Unable to load dashboard booking data.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadDashboard()

    return () => {
      controller.abort()
    }
  }, [refreshVersion])

  const pendingBookings = bookings
    .filter(
      (booking) => booking.status === 'PENDING',
    )
    .sort((first, second) => {
      const startDifference =
        Date.parse(first.start_time) -
        Date.parse(second.start_time)

      if (startDifference !== 0) {
        return startDifference
      }

      return (
        Date.parse(first.created_at) -
        Date.parse(second.created_at)
      )
    })

  const todayRange =
    getBangladeshDayRange(now)

  const todayBookings = bookings.filter(
    (booking) =>
      booking.status === 'APPROVED' &&
      Date.parse(booking.start_time) <
        todayRange.end &&
      Date.parse(booking.end_time) >
        todayRange.start,
  )

  const isBusy =
    isLoading ||
    isSubmitting ||
    selected !== null

  function refreshDashboard() {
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
      isBusy ||
      booking.status !== 'PENDING'
    ) {
      return
    }

    setActionError(null)
    setSuccessMessage(null)

    setSelected({
      booking,
      action,
    })
  }

  function closeDecision() {
    if (
      isSubmitting ||
      decisionLock.current
    ) {
      return
    }

    setSelected(null)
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
        previous.map((booking) =>
          booking.id === updatedBooking.id
            ? updatedBooking
            : booking,
        ),
      )

      setSuccessMessage(
        `Booking request #${updatedBooking.id} ` +
        `was ${updatedBooking.status.toLowerCase()} successfully.`,
      )
    } catch (error: unknown) {
      setActionError(
        getAdminBookingErrorMessage(
          error,
          'Unable to verify the booking decision. ' +
          'Refresh the dashboard before trying again.',
        ),
      )
    } finally {
      setSelected(null)
      setIsSubmitting(false)

      decisionLock.current = false

      refreshDashboard()
    }
  }

  return (
    <div className="user-page admin-page admin-dashboard-page">
      <AdminSilkMeshBackground />
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Dashboard Overview</h1>

        <p>
          Manage your meeting room operations
          and workspace administration.
        </p>
      </header>

      <section className="user-welcome-banner admin-welcome-banner">
        <div className="user-welcome-content">
          <span className="user-welcome-label">
            ADMINISTRATION
          </span>

          <h2>
            Welcome back, {displayName}.
          </h2>

          <p>
            Monitor booking activity, review pending
            requests, and manage your meeting room
            from one central workspace.
          </p>

          <Link
            to={ROUTES.ADMIN_PENDING_QUEUE}
            className="user-primary-action"
          >
            <ListChecks
              size={19}
              aria-hidden="true"
            />

            View Pending Queue

            <ArrowRight
              size={17}
              aria-hidden="true"
            />
          </Link>
        </div>

        <div
          className="user-welcome-art"
          aria-hidden="true"
        >
          <ShieldCheck
            size={100}
            strokeWidth={1}
          />
        </div>
      </section>

      <section
        className="dashboard-quick-stats"
        aria-label="Dashboard booking statistics"
        aria-busy={isLoading}
      >
        <div className="dashboard-stat-card">
          <div className="dashboard-stat-top">
            <div className="dashboard-stat-icon is-pending">
              <ClipboardList
                size={26}
                aria-hidden="true"
              />
            </div>

            <span className="dashboard-stat-tag is-pending">
              Awaiting review
            </span>
          </div>

          <span className="dashboard-stat-label">
            Pending Requests
          </span>

          <strong className="dashboard-stat-value">
            {isLoading || loadError
              ? '—'
              : pendingBookings.length}
          </strong>

          <p>
            Booking requests awaiting your decision.
          </p>

          <Link
            to={ROUTES.ADMIN_PENDING_QUEUE}
            className="dashboard-stat-link"
          >
            View pending requests

            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="dashboard-stat-card">
          <div className="dashboard-stat-top">
            <div className="dashboard-stat-icon is-confirmed">
              <CalendarDays
                size={26}
                aria-hidden="true"
              />
            </div>

            <span className="dashboard-stat-tag is-confirmed">
              Confirmed
            </span>
          </div>

          <span className="dashboard-stat-label">
            Today's Bookings
          </span>

          <strong className="dashboard-stat-value">
            {isLoading || loadError
              ? '—'
              : todayBookings.length}
          </strong>

          <p>
            Confirmed bookings for{' '}
            {formatDate(new Date(now).toISOString())}.
          </p>

          <Link
            to={ROUTES.ADMIN_SCHEDULE}
            className="dashboard-stat-link"
          >
            View room schedule

            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      <section
        className="dashboard-priority-section"
        aria-busy={isLoading}
      >
        <div className="dashboard-section-heading">
          <div>
            <h2>Priority Approval Queue</h2>

            <p>
              Pending requests ordered by earliest
              meeting start time.
            </p>
          </div>

          <button
            type="button"
            className="pending-button is-secondary"
            disabled={isBusy}
            onClick={refreshDashboard}
          >
            <RefreshCw
              size={18}
              className={
                isLoading
                  ? 'pending-spinner'
                  : undefined
              }
              aria-hidden="true"
            />

            Refresh
          </button>
        </div>

        <div className="dashboard-timezone">
          <Clock3
            size={15}
            aria-hidden="true"
          />

          All times use Bangladesh time · UTC+6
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

        {actionError && (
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

            <h3>Loading dashboard...</h3>

            <p>
              Fetching the latest booking information.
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

            <h3>Unable to load dashboard</h3>

            <p>{loadError}</p>

            <button
              type="button"
              className="pending-button is-primary"
              onClick={refreshDashboard}
            >
              Try Again
            </button>
          </div>
        ) : pendingBookings.length === 0 ? (
          <div className="pending-queue-state">
            <CheckCircle2
              size={46}
              aria-hidden="true"
            />

            <h3>You're all caught up!</h3>

            <p>
              No pending booking requests are
              awaiting administrator approval.
            </p>
          </div>
        ) : (
          <div className="dashboard-priority-list">
            {pendingBookings.map(
              (booking, index) => (
                <PriorityRequest
                  key={booking.id}
                  booking={booking}
                  position={index + 1}
                  now={now}
                  isBusy={isBusy}
                  onDecision={openDecision}
                  onReschedule={setRescheduleTarget}
                />
              ),
            )}
          </div>
        )}
      </section>

      <RescheduleAndAwaitingSection onMutated={refreshDashboard} />

      <section className="user-quick-actions">
        <div className="user-section-heading">
          <h2>Management Modules</h2>

          <p>
            Access your administrative tools
            and meeting room management modules.
          </p>
        </div>

        <div className="user-action-grid admin-action-grid">
          {managementModules.map((module) => {
            const Icon = module.icon

            return (
              <Link
                key={module.path}
                to={module.path}
                className="user-action-card"
              >
                <div className="user-card-icon">
                  <Icon
                    size={24}
                    aria-hidden="true"
                  />
                </div>

                <h3>{module.title}</h3>

                <p>{module.description}</p>

                <span className="user-action-link">
                  Open module

                  <ArrowRight
                    size={17}
                    aria-hidden="true"
                  />
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="user-team-card admin-access-card">
        <div className="user-card-icon">
          <ShieldCheck
            size={25}
            aria-hidden="true"
          />
        </div>

        <div className="user-team-card-content">
          <span>Account Access</span>

          <h2>Administrator</h2>

          <p>
            Signed in as {user?.username}
          </p>
        </div>

        <div className="user-role-label">
          <ShieldCheck
            size={17}
            aria-hidden="true"
          />

          {role}
        </div>
      </section>

      <Link
        to={ROUTES.SESSION_CHECK}
        className="user-diagnostics-link"
      >
        <ShieldCheck
          size={17}
          aria-hidden="true"
        />

        Session Details
      </Link>

      {selected && (
        <DashboardDecisionDialog
          key={
            `${selected.booking.id}:${selected.action}`
          }
          selected={selected}
          isSubmitting={isSubmitting}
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
            setSuccessMessage(
              `Booking request #${updated.id} was rescheduled and confirmed successfully.`,
            )
            refreshDashboard()
          }}
        />
      )}
    </div>
  )
}
