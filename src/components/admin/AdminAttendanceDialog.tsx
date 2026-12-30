import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Users,
  X,
} from 'lucide-react'

import {
  getAdminBookingAttendance,
  getAdminBookingErrorMessage,
  updateAdminBookingAttendance,
} from '../../api/adminBookings'
import type { AdminBooking } from '../../types/adminBooking'
import type { AttendanceRecord, AttendanceStatus } from '../../types/booking'
import '../../styles/attendance.css'

const DHAKA_TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

function formatDhakaTimestamp(iso: string | null): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return DHAKA_TIMESTAMP_FORMATTER.format(new Date(ms))
}

interface AdminAttendanceDialogProps {
  booking: AdminBooking
  onClose: () => void
}

export function AdminAttendanceDialog({
  booking,
  onClose,
}: AdminAttendanceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [records, setRecords] = useState<AttendanceRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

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

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setIsLoading(true)
      setLoadError(null)
      try {
        const result = await getAdminBookingAttendance(
          booking.id,
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setRecords(result.attendances)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setLoadError(
            getAdminBookingErrorMessage(
              err,
              'Unable to load attendance records.',
            ),
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [booking.id])

  async function handleToggle(record: AttendanceRecord) {
    if (record.user_id === null || updatingUserId !== null) return
    const nextStatus: AttendanceStatus =
      record.status === 'PRESENT' ? 'ABSENT' : 'PRESENT'
    setUpdatingUserId(record.user_id)
    setFeedback(null)

    try {
      const updated = await updateAdminBookingAttendance(
        booking.id,
        record.user_id,
        nextStatus,
      )
      setRecords((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
      setFeedback({
        type: 'success',
        text: `${updated.full_name} marked as ${updated.status === 'PRESENT' ? 'Present' : 'Absent'}.`,
      })
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getAdminBookingErrorMessage(
          err,
          'Unable to update attendance status.',
        ),
      })
    } finally {
      setUpdatingUserId(null)
    }
  }

  const presentCount = records.filter((r) => r.status === 'PRESENT').length

  return (
    <dialog
      ref={dialogRef}
      className="attendance-dialog"
      aria-labelledby="attendance-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        if (updatingUserId === null) onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && updatingUserId === null) {
          onClose()
        }
      }}
    >
      <div className="bookings-dialog-header">
        <div>
          <span className="bookings-dialog-eyebrow">
            BOOKING #{booking.id} · ATTENDANCE
          </span>
          <h2 id="attendance-dialog-title">Meeting Attendance</h2>
        </div>

        <button
          type="button"
          className="bookings-icon-button"
          aria-label="Close attendance modal"
          disabled={updatingUserId !== null}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <div className="attendance-summary-bar">
        <div>
          <strong>{booking.purpose}</strong>
          <span>{booking.team_name}</span>
        </div>
        {!isLoading && !loadError && (
          <span className="attendance-count-pill">
            <Users size={14} aria-hidden="true" />
            {presentCount} / {records.length} Present
          </span>
        )}
      </div>

      {feedback && (
        <div
          className={`attendance-feedback is-${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 size={16} aria-hidden="true" />
          ) : (
            <AlertCircle size={16} aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {isLoading ? (
        <div className="attendance-state-box" role="status">
          <LoaderCircle size={26} className="bookings-spin" aria-hidden="true" />
          <span>Loading attendees...</span>
        </div>
      ) : loadError ? (
        <div className="attendance-state-box" role="alert">
          <AlertCircle size={26} aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      ) : records.length === 0 ? (
        <div className="attendance-state-box">
          <Users size={26} aria-hidden="true" />
          <span>No attendance records found for this booking.</span>
        </div>
      ) : (
        <div className="attendance-table-wrap">
          <table className="attendance-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Status</th>
                <th>Checked In</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const isUpdating =
                  record.user_id !== null && updatingUserId === record.user_id
                const isDeleted = record.user_id === null
                const isPresent = record.status === 'PRESENT'

                return (
                  <tr key={record.id}>
                    <td>
                      <span className="attendance-member-name">
                        {isDeleted ? 'Deleted User' : record.full_name}
                      </span>
                      {!isDeleted && (
                        <span className="attendance-member-handle">
                          @{record.username}
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`attendance-status-badge ${
                          isPresent ? 'is-present' : 'is-absent'
                        }`}
                      >
                        {isPresent ? 'Present' : 'Absent'}
                      </span>
                    </td>
                    <td>{formatDhakaTimestamp(record.checked_in_at)}</td>
                    <td>
                      <button
                        type="button"
                        className={`attendance-toggle-btn ${
                          isPresent ? 'is-mark-absent' : 'is-mark-present'
                        }`}
                        disabled={isDeleted || updatingUserId !== null}
                        title={
                          isDeleted
                            ? 'Deleted user attendance cannot be modified'
                            : undefined
                        }
                        onClick={() => void handleToggle(record)}
                      >
                        {isUpdating && (
                          <LoaderCircle
                            size={13}
                            className="bookings-spin"
                            aria-hidden="true"
                          />
                        )}
                        {isUpdating
                          ? 'Saving...'
                          : isPresent
                            ? 'Mark Absent'
                            : 'Mark Present'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="bookings-dialog-actions" style={{ marginTop: 18 }}>
        <button
          type="button"
          className="bookings-secondary-button"
          disabled={updatingUserId !== null}
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </dialog>
  )
}
