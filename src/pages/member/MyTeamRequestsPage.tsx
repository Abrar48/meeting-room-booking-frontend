
import { useEffect, useRef, useState } from 'react'

import {
  AlertCircle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LoaderCircle,
  RefreshCw,
  UserRound,
  XCircle,
} from 'lucide-react'

import { Link } from 'react-router'

import {
  bookingApi,
  getTeamRequestsErrorMessage,
} from '../../api/bookings'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import type {
  Booking,
  BookingStatusFilter,
  TeamRequestsData,
} from '../../types/booking'

import {
  formatLifecycleTimeSummary,
  getBookingDisplayStatus,
  getLifecycleCalendarClass,
  getLifecycleStatusLabel,
  matchesLifecycleFilter,
} from '../../utils/bookingLifecycle'

import { RequestRescheduleModal } from '../../components/member/RequestRescheduleModal'
import '../../styles/team-requests.css'
import '../../styles/attendance.css'

const filters: {
  value: BookingStatusFilter
  label: string
}[] = [
  { value: 'ALL', label: 'All Requests' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'EARLY_FINISHED', label: 'Early Finished' },
  { value: 'NOT_ATTENDED', label: 'Not Attended' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'AWAITING_RESCHEDULE', label: 'Awaiting Reschedule' },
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

function getBookingStatusLabel(
  status: Booking['status'],
): string {
  return status === 'APPROVED'
    ? 'CONFIRMED'
    : status
}

interface RequestCardProps {
  booking: Booking
  currentUserId: number
  nowMs: number
  isBusy: boolean
  isCancelling: boolean
  onCancel: (booking: Booking) => void
  onRequestReschedule: (booking: Booking) => void
  onWithdrawReschedule: (booking: Booking) => void
}

function RequestCard({
  booking,
  currentUserId,
  nowMs,
  isBusy,
  isCancelling,
  onCancel,
  onRequestReschedule,
  onWithdrawReschedule,
}: RequestCardProps) {
  const canReschedule =
    booking.status === 'APPROVED' &&
    !booking.actual_start_time &&
    !booking.actual_finish_time &&
    !booking.released_early &&
    Date.parse(booking.start_time) > nowMs
  const pendingResched = booking.pending_reschedule ?? null
  const latestResched = booking.latest_reschedule ?? null
  const isOwnRequest =
    booking.requester_id === currentUserId

  const canCancel =
    isOwnRequest &&
    booking.status === 'PENDING'

  const startDate = formatDate(booking.start_time)
  const endDate = formatDate(booking.end_time)

  const meetingDate =
    startDate === endDate
      ? startDate
      : `${startDate} – ${endDate}`

  return (
    <article className="team-request-card">
      <div className="team-request-card-header">
        <div className="team-request-heading">
          <span className="team-request-reference">
            REQUEST #{booking.id}

            {isOwnRequest && ' · YOUR REQUEST'}
          </span>

          <h2>{booking.purpose}</h2>

          <span className="team-request-team">
            {booking.team_name}
          </span>
        </div>

        {(() => {
          const displayStatus = getBookingDisplayStatus(booking, nowMs)
          return (
            <span
              className={
                `team-request-status ` +
                getLifecycleCalendarClass(displayStatus)
              }
            >
              {getLifecycleStatusLabel(displayStatus)}
            </span>
          )
        })()}
      </div>

      <div className="team-request-meta">
        <div className="team-request-meta-item">
          <CalendarDays
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Meeting Date</span>
            <strong>{meetingDate}</strong>
          </div>
        </div>

        <div className="team-request-meta-item">
          <Clock3
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Meeting Time</span>

            <strong>
              {formatTime(booking.start_time)}
              {' – '}
              {formatTime(booking.end_time)}
            </strong>
            {(() => {
              const lifecycleNote = formatLifecycleTimeSummary(booking)
              return lifecycleNote ? (
                <small className="lifecycle-meta-note" style={{ display: 'block', marginTop: 4 }}>
                  {lifecycleNote}
                </small>
              ) : null
            })()}
            {(booking.original_start_time &&
              booking.original_end_time &&
              (booking.original_start_time !== booking.start_time ||
                booking.original_end_time !== booking.end_time)) && (
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
                Original: {formatTime(booking.original_start_time)} – {formatTime(booking.original_end_time)}
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.3rem' }}>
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
                  Extension Pending (+{booking.pending_extension.requested_minutes}m)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="team-request-meta-item">
          <UserRound
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Requested By</span>

            <strong>
              {booking.requester_username}
            </strong>
          </div>
        </div>

        <div className="team-request-meta-item">
          <CheckCircle2
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>My Attendance</span>
            {booking.my_attendance_status === 'PRESENT' ? (
              <span className="team-attendance-badge is-present">
                Present
              </span>
            ) : booking.my_attendance_status === 'ABSENT' ? (
              <span className="team-attendance-badge is-absent">
                Not Attended
              </span>
            ) : (
              <span className="team-attendance-badge is-none">—</span>
            )}
          </div>
        </div>
      </div>

      <details className="team-request-details">
        <summary>View request details</summary>

        <div className="team-request-details-body">
          <div>
            <strong>Private Notes</strong>

            <p>
              {booking.notes || 'No private notes.'}
            </p>
          </div>

          <div>
            <strong>
              {booking.status === 'CANCELLED'
                ? 'Cancellation Note'
                : booking.status === 'EXPIRED'
                  ? 'Expiration Reason'
                  : 'Administrator Decision'}
            </strong>

            <p>
              {booking.decision_note ||
                (
                  booking.status === 'CANCELLED'
                    ? 'No cancellation note provided.'
                    : booking.status === 'EXPIRED'
                      ? 'Expired automatically at midnight Asia/Dhaka because the scheduled date ended without approval.'
                      : 'No decision note available.'
                )}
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

          <div>
            <strong>Last Updated</strong>

            <p>
              {formatDate(booking.updated_at)}
              {' · '}
              {formatTime(booking.updated_at)}
            </p>
          </div>

          {booking.actual_start_time && (
            <div>
              <strong>Started by</strong>
              <p>
                {booking.started_by
                  ? booking.started_by.full_name || booking.started_by.username
                  : '—'}
              </p>
            </div>
          )}

          {(booking.latest_extension_requested_by || booking.latest_extension) && (
            <div>
              <strong>Extension requested by</strong>
              <p>
                {booking.latest_extension_requested_by
                  ? booking.latest_extension_requested_by.full_name ||
                    booking.latest_extension_requested_by.username
                  : booking.latest_extension?.requested_by_username || 'Deleted User'}
              </p>
            </div>
          )}

          {(() => {
            const ds = getBookingDisplayStatus(booking, nowMs)
            if (ds === 'FINISHED' || ds === 'EARLY_FINISHED') {
              return (
                <div>
                  <strong>Finished by</strong>
                  <p>
                    {booking.finished_by
                      ? booking.finished_by.full_name || booking.finished_by.username
                      : '—'}
                  </p>
                </div>
              )
            }
            return null
          })()}
        </div>
      </details>

      {booking.status === 'AWAITING_RESCHEDULE' && (
        <div
          style={{
            marginTop: '0.6rem',
            padding: '0.6rem 0.8rem',
            borderRadius: '8px',
            background: '#fffbeb',
            border: '1px solid #fcd34d',
            color: '#92400e',
            fontSize: '0.84rem',
          }}
        >
          <strong>Postponed (Awaiting Reschedule):</strong> This meeting was postponed due to a priority scheduling conflict. An administrator will assign a replacement slot.
        </div>
      )}

      {latestResched && (
        <div
          style={{
            marginTop: '0.6rem',
            padding: '0.6rem 0.8rem',
            borderRadius: '8px',
            background:
              latestResched.status === 'APPROVED'
                ? '#dcfce7'
                : latestResched.status === 'REJECTED'
                  ? '#fee2e2'
                  : latestResched.status === 'PENDING'
                    ? '#eff6ff'
                    : '#f1f5f9',
            border: '1px solid #cbd5e1',
            color: '#0f172a',
            fontSize: '0.83rem',
          }}
        >
          <strong>Reschedule {latestResched.status}:</strong>{' '}
          {formatDate(latestResched.requested_start_time)}{' '}
          {formatTime(latestResched.requested_start_time)} –{' '}
          {formatTime(latestResched.requested_end_time)}
          {latestResched.decision_note && (
            <span> · Note: &ldquo;{latestResched.decision_note}&rdquo;</span>
          )}
        </div>
      )}

      <div className="team-request-card-footer">
        <span>
          {booking.status === 'PENDING'
            ? 'Awaiting administrator approval'
            : `Request ${getBookingStatusLabel(
                booking.status,
              ).toLowerCase()}`}
        </span>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {booking.status === 'APPROVED' && booking.actual_start_time && (
            <Link
              to={`/app/bookings/${booking.id}/notes`}
              className="team-requests-secondary-button"
              style={{ textDecoration: 'none' }}
            >
              My Notes
            </Link>
          )}
          {canReschedule && !pendingResched && (
            <button
              type="button"
              className="team-requests-secondary-button"
              disabled={isBusy}
              onClick={() => onRequestReschedule(booking)}
            >
              Request Reschedule
            </button>
          )}

          {canReschedule && pendingResched && (
            <>
              <button
                type="button"
                className="team-requests-secondary-button"
                disabled={isBusy}
                onClick={() => onRequestReschedule(booking)}
              >
                Modify Reschedule
              </button>
              <button
                type="button"
                className="team-request-cancel-button"
                disabled={isBusy}
                onClick={() => onWithdrawReschedule(booking)}
              >
                Withdraw Reschedule
              </button>
            </>
          )}

          {canCancel && (
          <button
            type="button"
            className="team-request-cancel-button"
            disabled={isBusy}
            onClick={() => onCancel(booking)}
          >
            {isCancelling ? (
              <LoaderCircle
                size={17}
                className="team-request-spinner"
                aria-hidden="true"
              />
            ) : (
              <XCircle
                size={17}
                aria-hidden="true"
              />
            )}

            {isCancelling
              ? 'Cancelling...'
              : 'Cancel Request'}
          </button>
        )}
        </div>
      </div>
    </article>
  )
}

function TeamRequestsContent({
  userId,
  teamId,
}: {
  userId: number
  teamId: number
}) {
  const [data, setData] =
    useState<TeamRequestsData | null>(null)

  const [filter, setFilter] =
    useState<BookingStatusFilter>('ALL')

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

  const [cancellingId, setCancellingId] =
    useState<number | null>(null)
  const [rescheduleTarget, setRescheduleTarget] =
    useState<Booking | null>(null)
  const [nowMs] = useState(() => Date.now())

  const cancellationLock = useRef(false)

  const hasPendingReschedule = Boolean(
    data?.requests.some((r) => Boolean(r.pending_reschedule)),
  )

  useEffect(() => {
    if (!hasPendingReschedule) return
    const id = window.setInterval(() => {
      setRefreshVersion((v) => v + 1)
    }, 15000)
    return () => window.clearInterval(id)
  }, [hasPendingReschedule])

  useEffect(() => {
    const controller = new AbortController()

    async function loadRequests() {
      try {
        const result =
          await bookingApi.getTeamRequests(
            undefined,
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        if (
          result.team_id !== teamId ||
          result.requests.some(
            (booking) => booking.team_id !== teamId,
          )
        ) {
          throw new Error(
            'Team ownership could not be verified.',
          )
        }

        setData(result)
        setLoadError(null)
      } catch (error: unknown) {
        if (controller.signal.aborted) {
          return
        }

        setData(null)

        setLoadError(
          getTeamRequestsErrorMessage(
            error,
            'Unable to load your team requests.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadRequests()

    return () => {
      controller.abort()
    }
  }, [refreshVersion, teamId])

  const requests = data?.requests ?? []

  const visibleRequests =
    filter === 'ALL'
      ? requests
      : requests.filter((booking) =>
          matchesLifecycleFilter(booking, filter),
        )

  const isBusy =
    isLoading || cancellingId !== null

  function refreshRequests() {
    setIsLoading(true)
    setLoadError(null)
    setRefreshVersion((previous) => previous + 1)
  }

  async function handleCancel(booking: Booking) {
    if (
      cancellationLock.current ||
      isBusy ||
      booking.team_id !== teamId ||
      booking.requester_id !== userId ||
      booking.status !== 'PENDING'
    ) {
      return
    }

    const confirmed = window.confirm(
      `Cancel booking request #${booking.id}?\n\n` +
      `${booking.purpose}\n\n` +
      'This action cannot be undone.',
    )

    if (!confirmed) {
      return
    }

    cancellationLock.current = true

    setCancellingId(booking.id)
    setActionError(null)
    setSuccessMessage(null)

    try {
      const cancelledBooking =
        await bookingApi.cancelBooking(
          booking.id,
        )

      if (
        cancelledBooking.team_id !== teamId ||
        cancelledBooking.requester_id !== userId
      ) {
        throw new Error(
          'Cancellation ownership could not be verified.',
        )
      }

      setData((previous) => {
        if (!previous) {
          return previous
        }

        return {
          ...previous,
          requests: previous.requests.map(
            (request) =>
              request.id === cancelledBooking.id
                ? cancelledBooking
                : request,
          ),
        }
      })

      setSuccessMessage(
        `Booking request #${booking.id} ` +
        'was cancelled successfully.',
      )
    } catch (error: unknown) {
      setActionError(
        getTeamRequestsErrorMessage(
          error,
          'Cancellation could not be verified. ' +
          'Check the refreshed booking status before retrying.',
        ),
      )
    } finally {
      refreshRequests()
      setCancellingId(null)
      cancellationLock.current = false
    }
  }

  return (
    <div className="user-page team-requests-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>My Team Requests</h1>

        <p>
          View and manage your team's meeting room
          booking requests.
        </p>
      </header>

      <section className="team-requests-toolbar">
        <div>
          <h2>
            {data?.team_name || 'Team Bookings'}
          </h2>

          <p>All times use Bangladesh time · UTC+6</p>
        </div>

        <div className="team-requests-actions">
          <button
            type="button"
            className="team-requests-secondary-button"
            disabled={isBusy}
            onClick={refreshRequests}
          >
            <RefreshCw
              size={17}
              className={
                isLoading
                  ? 'team-request-spinner'
                  : undefined
              }
              aria-hidden="true"
            />

            Refresh
          </button>

          <Link
            to={ROUTES.NEW_REQUEST}
            className="team-requests-primary-button"
          >
            <CalendarPlus
              size={18}
              aria-hidden="true"
            />

            New Request
          </Link>
        </div>
      </section>

      {data && !loadError && !isLoading && (
        <section
          className="team-requests-stats"
          aria-label="Booking request summary"
        >
          {filters.map((item) => {
            const count =
              item.value === 'ALL'
                ? requests.length
                : requests.filter((booking) =>
                    matchesLifecycleFilter(booking, item.value),
                  ).length

            return (
              <button
                type="button"
                key={item.value}
                className={
                  'team-requests-stat' +
                  (filter === item.value
                    ? ' is-active'
                    : '')
                }
                aria-pressed={
                  filter === item.value
                }
                disabled={isBusy}
                onClick={() => setFilter(item.value)}
              >
                <span>{item.label}</span>
                <strong>{count}</strong>
              </button>
            )
          })}
        </section>
      )}

      {successMessage && (
        <div
          className="team-requests-feedback is-success"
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
          className="team-requests-feedback is-error"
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
        className="team-requests-list-section"
        aria-busy={isLoading}
      >
        <div className="team-requests-list-heading">
          <h2>Booking Requests</h2>

          {!isLoading && !loadError && (
            <span>
              Showing {visibleRequests.length}
              {' of '}
              {requests.length} requests
            </span>
          )}
        </div>

        {isLoading ? (
          <div
            className="team-requests-state"
            role="status"
          >
            <LoaderCircle
              size={36}
              className="team-request-spinner"
              aria-hidden="true"
            />

            <h3>Loading requests...</h3>

            <p>
              Fetching the latest booking information.
            </p>
          </div>
        ) : loadError ? (
          <div
            className="team-requests-state"
            role="alert"
          >
            <AlertCircle
              size={36}
              aria-hidden="true"
            />

            <h3>Unable to load requests</h3>

            <p>{loadError}</p>

            <button
              type="button"
              className="team-requests-primary-button"
              onClick={refreshRequests}
            >
              Try Again
            </button>
          </div>
        ) : visibleRequests.length === 0 ? (
          <div className="team-requests-state">
            <ClipboardList
              size={42}
              aria-hidden="true"
            />

            <h3>No booking requests found</h3>

            <p>
              {filter === 'ALL'
                ? 'Your team has no booking requests yet.'
                : 'No requests match the selected status.'}
            </p>

            {filter !== 'ALL' ? (
              <button
                type="button"
                className="team-requests-secondary-button"
                onClick={() => setFilter('ALL')}
              >
                Show All Requests
              </button>
            ) : (
              <Link
                to={ROUTES.NEW_REQUEST}
                className="team-requests-primary-button"
              >
                Create New Request
              </Link>
            )}
          </div>
        ) : (
          <div className="team-requests-list">
            {visibleRequests.map((booking) => (
              <RequestCard
                key={booking.id}
                booking={booking}
                currentUserId={userId}
                nowMs={nowMs}
                isBusy={isBusy}
                isCancelling={
                  cancellingId === booking.id
                }
                onCancel={handleCancel}
                onRequestReschedule={(b) => setRescheduleTarget(b)}
                onWithdrawReschedule={(b) => {
                  const req = b.pending_reschedule
                  if (!req || cancellationLock.current) return
                  cancellationLock.current = true
                  setActionError(null)
                  setSuccessMessage(null)
                  void bookingApi
                    .withdrawRescheduleRequest(b.id, req.id)
                    .then(() => {
                      setSuccessMessage(
                        `Reschedule request for "${b.purpose}" was withdrawn.`,
                      )
                      setRefreshVersion((v) => v + 1)
                    })
                    .catch((err) => {
                      setActionError(
                        getTeamRequestsErrorMessage(
                          err,
                          'Unable to withdraw reschedule request.',
                        ),
                      )
                    })
                    .finally(() => {
                      cancellationLock.current = false
                    })
                }}
              />
            ))}
          </div>
        )}
      </section>

      {rescheduleTarget && (
        <RequestRescheduleModal
          booking={rescheduleTarget}
          existingPending={rescheduleTarget.pending_reschedule}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={(updated) => {
            setRescheduleTarget(null)
            setSuccessMessage(
              `Reschedule request for "${updated.purpose}" submitted for administrator review.`,
            )
            setRefreshVersion((v) => v + 1)
          }}
        />
      )}
    </div>
  )
}

export default function MyTeamRequestsPage() {
  const { user } = useAuth()

  if (
    !user ||
    user.role !== 'TEAM_MEMBER' ||
    user.team_id == null
  ) {
    return (
      <div className="user-page team-requests-page">
        <header className="user-page-heading">
          <h1>My Team Requests</h1>
        </header>

        <div
          className="team-requests-feedback is-error"
          role="alert"
        >
          <AlertCircle
            size={22}
            aria-hidden="true"
          />

          <span>
            You must be assigned to a team to view
            team booking requests.
          </span>
        </div>
      </div>
    )
  }

  return (
    <TeamRequestsContent
      key={`${user.id}:${user.team_id}`}
      userId={user.id}
      teamId={user.team_id}
    />
  )
}
