import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'
import type {
  AdminBooking,
  AdminRescheduleRequest,
} from '../../types/adminBooking'
import {
  formatAdminDate,
  formatAdminTime,
} from '../../utils/adminScheduleUtils'
import { ConflictResolutionModal } from './ConflictResolutionModal'

interface RescheduleAndAwaitingSectionProps {
  onMutated?: () => void
}

export function RescheduleAndAwaitingSection({
  onMutated,
}: RescheduleAndAwaitingSectionProps) {
  const [rescheduleRequests, setRescheduleRequests] = useState<
    AdminRescheduleRequest[]
  >([])
  const [awaitingBookings, setAwaitingBookings] = useState<AdminBooking[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [modalState, setModalState] = useState<{
    mode: 'request' | 'assign'
    booking: AdminBooking
    rescheduleRequest?: AdminRescheduleRequest
  } | null>(null)

  const [cancelTarget, setCancelTarget] = useState<AdminBooking | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setError(null)
    try {
      const [reqs, awaiting] = await Promise.all([
        adminBookingApi.getRescheduleRequests('PENDING', signal),
        adminBookingApi.getBookings('AWAITING_RESCHEDULE', signal),
      ])
      if (!signal?.aborted) {
        setRescheduleRequests(reqs)
        setAwaitingBookings(awaiting.bookings)
      }
    } catch (err) {
      if (!signal?.aborted) {
        setError(
          getAdminBookingErrorMessage(
            err,
            'Unable to load reschedule queues.',
          ),
        )
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void loadData(controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [loadData])

  const handleCancelAwaiting = async () => {
    if (!cancelTarget || !cancelReason.trim() || isCancelling) return
    setIsCancelling(true)
    setError(null)
    try {
      await adminBookingApi.cancelAwaitingBooking(
        cancelTarget.id,
        cancelReason.trim(),
      )
      setFeedback(`Postponed booking #${cancelTarget.id} permanently cancelled.`)
      setCancelTarget(null)
      setCancelReason('')
      await loadData()
      onMutated?.()
    } catch (err) {
      setError(
        getAdminBookingErrorMessage(err, 'Unable to cancel postponed booking.'),
      )
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: '1.5rem', marginBottom: '1.75rem' }}>
      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '1.25rem 1.5rem',
        }}
        aria-label="Reschedule Requests Queue"
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '0.85rem',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
              Reschedule Requests ({rescheduleRequests.length})
            </h2>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
              Member-submitted requests to move confirmed meetings to a new date or time.
            </p>
          </div>

          <button
            type="button"
            className="pending-button is-secondary"
            disabled={isLoading}
            onClick={() => void loadData()}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh Queues
          </button>
        </div>

        {feedback && (
          <div
            style={{
              padding: '0.65rem 0.9rem',
              borderRadius: '8px',
              background: '#dcfce7',
              color: '#166534',
              fontSize: '0.875rem',
              marginBottom: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div
            style={{
              padding: '0.65rem 0.9rem',
              borderRadius: '8px',
              background: '#fee2e2',
              color: '#991b1b',
              fontSize: '0.875rem',
              marginBottom: '0.85rem',
            }}
          >
            {error}
          </div>
        )}

        {!isLoading && rescheduleRequests.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748b' }}>
            No pending reschedule requests right now.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {rescheduleRequests.map((req) => (
              <article
                key={req.id}
                style={{
                  border: '1px solid #cbd5e1',
                  borderLeft: `4px solid ${req.priority_requested ? '#dc2626' : '#2563eb'}`,
                  borderRadius: '12px',
                  padding: '1rem 1.15rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#0f172a' }}>
                      #{req.booking_id} · {req.booking.purpose}
                    </strong>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8' }}>
                      v{req.version} · {req.status}
                    </span>
                    {req.priority_requested && (
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '999px', background: '#fee2e2', color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <AlertTriangle size={12} />
                        Priority Requested
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: '0.3rem' }}>
                    {req.booking.team_name} · @{req.requested_by.username}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#334155', marginTop: '0.25rem' }}>
                    <strong>Current:</strong> {formatAdminDate(req.original_start_time)}{' '}
                    {formatAdminTime(req.original_start_time)} – {formatAdminTime(req.original_end_time)}
                    {' → '}
                    <strong>Requested:</strong> {formatAdminDate(req.requested_start_time)}{' '}
                    {formatAdminTime(req.requested_start_time)} – {formatAdminTime(req.requested_end_time)}
                  </div>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.84rem', color: '#334155' }}>
                    Reason: &ldquo;{req.reason}&rdquo;
                  </p>
                </div>

                <button
                  type="button"
                  className="pending-button is-approve"
                  onClick={() =>
                    setModalState({
                      mode: 'request',
                      booking: req.booking,
                      rescheduleRequest: req,
                    })
                  }
                >
                  <CalendarClock size={16} aria-hidden="true" />
                  Review &amp; Decide
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '16px',
          padding: '1.25rem 1.5rem',
        }}
        aria-label="Awaiting Reschedule Queue"
      >
        <div style={{ marginBottom: '0.85rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
            Awaiting Reschedule ({awaitingBookings.length})
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
            Confirmed meetings postponed due to priority conflicts that need a replacement slot assigned.
          </p>
        </div>

        {!isLoading && awaitingBookings.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748b' }}>
            No bookings awaiting reschedule.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {awaitingBookings.map((b) => (
              <article
                key={b.id}
                style={{
                  border: '1px solid #fcd34d',
                  borderLeft: '4px solid #d97706',
                  borderRadius: '12px',
                  padding: '1rem 1.15rem',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                }}
              >
                <div>
                  <strong style={{ color: '#0f172a' }}>
                    #{b.id} · {b.purpose} ({b.team_name})
                  </strong>
                  <div style={{ fontSize: '0.84rem', color: '#475569', marginTop: '0.25rem' }}>
                    Previous Slot: {formatAdminDate(b.start_time)}{' '}
                    {formatAdminTime(b.start_time)} – {formatAdminTime(b.end_time)}
                  </div>
                  {b.decision_note && (
                    <div style={{ fontSize: '0.84rem', color: '#92400e', marginTop: '0.2rem' }}>
                      Postponed Reason: {b.decision_note}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="pending-button is-approve"
                    onClick={() => setModalState({ mode: 'assign', booking: b })}
                  >
                    <CalendarClock size={16} aria-hidden="true" />
                    Assign New Slot
                  </button>
                  <button
                    type="button"
                    className="pending-button is-reject"
                    onClick={() => {
                      setCancelTarget(b)
                      setCancelReason('')
                    }}
                  >
                    <XCircle size={16} aria-hidden="true" />
                    Cancel Permanently
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {modalState && (
        <ConflictResolutionModal
          mode={modalState.mode}
          booking={modalState.booking}
          rescheduleRequest={modalState.rescheduleRequest}
          onClose={() => setModalState(null)}
          onCompleted={(msg) => {
            setModalState(null)
            setFeedback(msg)
            void loadData()
            onMutated?.()
          }}
        />
      )}

      {cancelTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 85,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div style={{ width: '100%', maxWidth: '460px', background: '#fff', borderRadius: '16px', padding: '1.5rem' }}>
            <h3 style={{ margin: '0 0 0.4rem', color: '#0f172a' }}>
              Permanently Cancel Booking #{cancelTarget.id}?
            </h3>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.86rem', color: '#475569' }}>
              This will permanently cancel <strong>{cancelTarget.purpose}</strong> ({cancelTarget.team_name}).
            </p>
            <textarea
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Cancellation reason (required)..."
              style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="pending-button is-secondary"
                disabled={isCancelling}
                onClick={() => setCancelTarget(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="pending-button is-reject"
                disabled={isCancelling || !cancelReason.trim()}
                onClick={() => void handleCancelAwaiting()}
              >
                {isCancelling ? 'Cancelling...' : 'Confirm Permanent Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
