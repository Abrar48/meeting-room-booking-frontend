import { useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'
import type { AdminBooking } from '../../types/adminBooking'
import {
  formatAdminDate,
  formatAdminTime,
  getDhakaDate,
} from '../../utils/adminScheduleUtils'

function toDhakaTimeInput(timestampMs: number): string {
  const dhakaMs = timestampMs + 6 * 60 * 60 * 1000
  return new Date(dhakaMs).toISOString().slice(11, 16)
}

function getDefaultStartMs(booking: AdminBooking): number {
  const durationMs = Math.max(
    15 * 60 * 1000,
    Date.parse(booking.end_time) - Date.parse(booking.start_time),
  )
  const now = Date.now()
  const roundedMs = Math.ceil((now + 5 * 60 * 1000) / (15 * 60 * 1000)) * (15 * 60 * 1000)
  // Keep within scheduled Dhaka day
  const scheduledDate = getDhakaDate(Date.parse(booking.start_time))
  const dayEndMs = Date.parse(`${scheduledDate}T23:59:00+06:00`)
  if (roundedMs + durationMs <= dayEndMs) {
    return roundedMs
  }
  return Math.max(now + 60 * 1000, dayEndMs - durationMs)
}

interface ReschedulePendingModalProps {
  booking: AdminBooking
  onClose: () => void
  onSuccess: (updated: AdminBooking) => void
}

export function ReschedulePendingModal({
  booking,
  onClose,
  onSuccess,
}: ReschedulePendingModalProps) {
  const scheduledDate = getDhakaDate(Date.parse(booking.start_time))
  const durationMs = Math.max(
    15 * 60 * 1000,
    Date.parse(booking.end_time) - Date.parse(booking.start_time),
  )
  const defaultStartMs = getDefaultStartMs(booking)

  const [startTime, setStartTime] = useState(() =>
    toDhakaTimeInput(defaultStartMs),
  )
  const [endTime, setEndTime] = useState(() =>
    toDhakaTimeInput(defaultStartMs + durationMs),
  )
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    const startIso = `${scheduledDate}T${startTime}:00+06:00`
    const endIso = `${scheduledDate}T${endTime}:00+06:00`
    const startMs = Date.parse(startIso)
    const endMs = Date.parse(endIso)

    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      setError('Please enter valid start and end times.')
      return
    }
    if (endMs <= startMs) {
      setError('End time must be strictly after start time.')
      return
    }
    if (startMs <= Date.now()) {
      setError('Replacement start time must be in the future.')
      return
    }
    if (!reason.trim()) {
      setError('Please provide a rescheduling reason.')
      return
    }

    setIsSubmitting(true)
    try {
      const updated = await adminBookingApi.rescheduleApproveBooking(
        booking.id,
        {
          new_start_time: new Date(startMs).toISOString(),
          new_end_time: new Date(endMs).toISOString(),
          reason: reason.trim(),
        },
      )
      onSuccess(updated)
    } catch (err) {
      setError(
        getAdminBookingErrorMessage(
          err,
          'Unable to reschedule and approve this booking.',
        ),
      )
    } finally {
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
        zIndex: 75,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-pending-title"
    >
      <div
        style={{
          width: '100%',
          maxWidth: '500px',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '1.5rem',
          boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.4rem' }}>
          <CalendarClock size={22} color="#2563eb" aria-hidden="true" />
          <h2 id="reschedule-pending-title" style={{ margin: 0, fontSize: '1.15rem', color: '#0f172a' }}>
            Reschedule & Approve Booking
          </h2>
        </div>

        <p style={{ margin: '0 0 0.85rem', fontSize: '0.88rem', color: '#475569' }}>
          <strong>{booking.purpose}</strong> ({booking.team_name})
          <br />
          Original requested slot: {formatAdminDate(booking.start_time)} ·{' '}
          {formatAdminTime(booking.start_time)} – {formatAdminTime(booking.end_time)}
        </p>

        {error && (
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
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.75rem',
              marginBottom: '0.85rem',
            }}
          >
            <div>
              <label
                htmlFor="resched-start"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                New Start ({scheduledDate}, Dhaka)
              </label>
              <input
                id="resched-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label
                htmlFor="resched-end"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                New End ({scheduledDate}, Dhaka)
              </label>
              <input
                id="resched-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="resched-reason"
              style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Rescheduling Reason (required)
            </label>
            <textarea
              id="resched-reason"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the replacement time slot..."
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
              {isSubmitting ? 'Confirming...' : 'Confirm Reschedule & Approve'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
