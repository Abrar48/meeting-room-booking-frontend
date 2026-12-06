import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  XCircle,
} from 'lucide-react'

import { bookingApi, getTeamRequestsErrorMessage } from '../../api/bookings'
import type {
  Booking,
  MeetingRescheduleRequest,
  RescheduleAvailabilityData,
} from '../../types/booking'
import {
  formatAdminDate,
  formatAdminTime,
  getDhakaDate,
} from '../../utils/adminScheduleUtils'

function toDhakaTimeInput(iso: string): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return '10:00'
  return new Date(ms + 6 * 60 * 60 * 1000).toISOString().slice(11, 16)
}

function getDurationLabel(startMs: number, endMs: number): string {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return 'Invalid range'
  }
  const mins = Math.round((endMs - startMs) / 60000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

interface RequestRescheduleModalProps {
  booking: Booking
  existingPending?: MeetingRescheduleRequest | null
  onClose: () => void
  onSuccess: (updatedBooking: Booking) => void
}

export function RequestRescheduleModal({
  booking,
  existingPending,
  onClose,
  onSuccess,
}: RequestRescheduleModalProps) {
  const initialStartIso = existingPending
    ? existingPending.requested_start_time
    : booking.start_time
  const initialEndIso = existingPending
    ? existingPending.requested_end_time
    : booking.end_time

  const [date, setDate] = useState(() => getDhakaDate(Date.parse(initialStartIso)))
  const [startTime, setStartTime] = useState(() => toDhakaTimeInput(initialStartIso))
  const [endTime, setEndTime] = useState(() => toDhakaTimeInput(initialEndIso))
  const [reason, setReason] = useState(() => existingPending?.reason ?? '')
  const [priorityRequested, setPriorityRequested] = useState(
    () => existingPending?.priority_requested ?? false,
  )

  const [availability, setAvailability] =
    useState<RescheduleAvailabilityData | null>(null)
  const [checkingAvail, setCheckingAvail] = useState(false)
  const [availError, setAvailError] = useState<string | null>(null)

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitLock = useRef(false)

  const targetStartIso = `${date}T${startTime}:00+06:00`
  const targetEndIso = `${date}T${endTime}:00+06:00`
  const targetStartMs = Date.parse(targetStartIso)
  const targetEndMs = Date.parse(targetEndIso)

  useEffect(() => {
    if (
      !Number.isFinite(targetStartMs) ||
      !Number.isFinite(targetEndMs) ||
      targetEndMs <= targetStartMs ||
      targetStartMs <= Date.now()
    ) {
      const clearTimer = window.setTimeout(() => {
        setAvailability(null)
        setAvailError(null)
      }, 0)
      return () => window.clearTimeout(clearTimer)
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setCheckingAvail(true)
      setAvailError(null)
      try {
        const res = await bookingApi.checkRescheduleAvailability(
          booking.id,
          {
            start_time: new Date(targetStartMs).toISOString(),
            end_time: new Date(targetEndMs).toISOString(),
          },
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setAvailability(res)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setAvailError(
            getTeamRequestsErrorMessage(err, 'Unable to check slot availability.'),
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setCheckingAvail(false)
        }
      }
    }, 350)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [booking.id, targetStartMs, targetEndMs])

  const applyAlternative = (altStartIso: string, altEndIso: string) => {
    setDate(getDhakaDate(Date.parse(altStartIso)))
    setStartTime(toDhakaTimeInput(altStartIso))
    setEndTime(toDhakaTimeInput(altEndIso))
    setPriorityRequested(false)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitLock.current || isSubmitting) return
    setSubmitError(null)

    if (!Number.isFinite(targetStartMs) || !Number.isFinite(targetEndMs)) {
      setSubmitError('Please enter a valid date, start time, and end time.')
      return
    }
    if (targetEndMs <= targetStartMs) {
      setSubmitError('End time must be strictly after start time.')
      return
    }
    if (targetStartMs <= Date.now()) {
      setSubmitError('Requested start time must be in the future.')
      return
    }
    if (
      targetStartMs === Date.parse(booking.start_time) &&
      targetEndMs === Date.parse(booking.end_time)
    ) {
      setSubmitError('Requested schedule must differ from the current confirmed schedule.')
      return
    }
    if (!reason.trim()) {
      setSubmitError('Please provide a rescheduling reason.')
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    try {
      const payload = {
        requested_start_time: new Date(targetStartMs).toISOString(),
        requested_end_time: new Date(targetEndMs).toISOString(),
        reason: reason.trim(),
        priority_requested: priorityRequested,
      }
      const res = existingPending
        ? await bookingApi.modifyRescheduleRequest(
            booking.id,
            existingPending.id,
            payload,
          )
        : await bookingApi.createRescheduleRequest(booking.id, payload)
      onSuccess(res.booking)
    } catch (err) {
      setSubmitError(
        getTeamRequestsErrorMessage(err, 'Unable to submit reschedule request.'),
      )
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 80,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="req-resched-title"
    >
      <div
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '1.5rem',
          boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.4rem' }}>
          <CalendarClock size={22} color="#b8326a" aria-hidden="true" />
          <h2 id="req-resched-title" style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a' }}>
            {existingPending ? 'Modify Reschedule Request' : 'Request Reschedule'}
          </h2>
        </div>

        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '0.75rem 0.9rem',
            marginBottom: '1rem',
            fontSize: '0.86rem',
            color: '#334155',
          }}
        >
          <div>
            <strong>Booking #{booking.id}:</strong> {booking.purpose}
          </div>
          <div style={{ marginTop: '0.25rem' }}>
            <strong>Current Schedule:</strong> {formatAdminDate(booking.start_time)} ·{' '}
            {formatAdminTime(booking.start_time)} – {formatAdminTime(booking.end_time)}
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              background: '#fee2e2',
              color: '#991b1b',
              fontSize: '0.86rem',
              marginBottom: '0.85rem',
            }}
          >
            {submitError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
              gap: '0.75rem',
              marginBottom: '0.75rem',
            }}
          >
            <div>
              <label
                htmlFor="req-resched-date"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                New Date (Dhaka)
              </label>
              <input
                id="req-resched-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label
                htmlFor="req-resched-start"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                Start Time
              </label>
              <input
                id="req-resched-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label
                htmlFor="req-resched-end"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                End Time
              </label>
              <input
                id="req-resched-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          <div style={{ fontSize: '0.82rem', color: '#475569', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Clock3 size={14} aria-hidden="true" />
            <span>Requested duration: {getDurationLabel(targetStartMs, targetEndMs)}</span>
          </div>

          {checkingAvail && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', color: '#475569', marginBottom: '0.85rem' }}>
              <LoaderCircle size={15} className="pending-spinner" />
              <span>Checking room availability...</span>
            </div>
          )}

          {availError && (
            <div style={{ padding: '0.55rem 0.8rem', borderRadius: '8px', background: '#fee2e2', color: '#991b1b', fontSize: '0.84rem', marginBottom: '0.85rem' }}>
              {availError}
            </div>
          )}

          {!checkingAvail && availability && (
            <div
              style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '10px',
                background: availability.is_available ? '#f0fdf4' : '#fffbeb',
                border: `1px solid ${availability.is_available ? '#86efac' : '#fcd34d'}`,
                marginBottom: '0.9rem',
                fontSize: '0.85rem',
              }}
            >
              {availability.is_available ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#166534', fontWeight: 600 }}>
                  <CheckCircle2 size={16} />
                  <span>This time slot is currently available (pending Admin approval).</span>
                </div>
              ) : (
                <div style={{ color: '#92400e' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                    <AlertTriangle size={16} />
                    <span>
                      Slot occupied ({availability.conflicts.length} confirmed reservation
                      {availability.conflicts.length !== 1 ? 's' : ''}) — Admin conflict resolution required.
                    </span>
                  </div>
                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem', fontSize: '0.82rem' }}>
                    {availability.conflicts.map((c) => (
                      <li key={c.booking_id}>
                        {c.team_name} · {formatAdminTime(c.start_time)} – {formatAdminTime(c.end_time)}
                        {c.is_protected ? ' (Protected / Active)' : ''}
                      </li>
                    ))}
                  </ul>
                  {!availability.has_protected_conflict && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginTop: '0.55rem', fontWeight: 600, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={priorityRequested}
                        onChange={(e) => setPriorityRequested(e.target.checked)}
                      />
                      <span>Request priority consideration from Admin</span>
                    </label>
                  )}
                </div>
              )}

              {!availability.is_available && availability.alternatives.length > 0 && (
                <div style={{ marginTop: '0.65rem' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.8rem', color: '#334155', marginBottom: '0.35rem' }}>
                    Suggested Available Alternatives (click to select):
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {availability.alternatives.map((alt) => (
                      <button
                        key={alt.start_time}
                        type="button"
                        onClick={() => applyAlternative(alt.start_time, alt.end_time)}
                        style={{
                          padding: '0.3rem 0.6rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#0f172a',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {formatAdminDate(alt.start_time)} · {formatAdminTime(alt.start_time)} –{' '}
                        {formatAdminTime(alt.end_time)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="req-resched-reason"
              style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Reason for Rescheduling (required)
            </label>
            <textarea
              id="req-resched-reason"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why your team needs to move this meeting..."
              required
              style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button
              type="button"
              className="pending-button is-secondary"
              disabled={isSubmitting}
              onClick={onClose}
            >
              <XCircle size={16} aria-hidden="true" />
              Cancel
            </button>
            <button
              type="submit"
              className="pending-button is-approve"
              disabled={isSubmitting}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              {isSubmitting
                ? 'Submitting...'
                : existingPending
                  ? 'Update Reschedule Request'
                  : 'Submit Reschedule Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
