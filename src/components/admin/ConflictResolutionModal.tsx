import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import axios from 'axios'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  LoaderCircle,
  XCircle,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'
import type {
  AdminBooking,
  AdminRescheduleRequest,
  ConflictResolutionAction,
  ConflictResolutionItem,
} from '../../types/adminBooking'
import type { RescheduleAvailabilityData } from '../../types/booking'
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

interface ShiftDraft {
  action: ConflictResolutionAction
  date: string
  startTime: string
  endTime: string
  reason: string
}

interface ConflictResolutionModalProps {
  mode: 'request' | 'direct' | 'assign'
  booking: AdminBooking
  rescheduleRequest?: AdminRescheduleRequest
  onClose: () => void
  onCompleted: (message: string) => void
}

export function ConflictResolutionModal({
  mode,
  booking,
  rescheduleRequest,
  onClose,
  onCompleted,
}: ConflictResolutionModalProps) {
  const [initBounds] = useState(() => {
    const now = Date.now()
    const startIso =
      mode === 'request' && rescheduleRequest
        ? rescheduleRequest.requested_start_time
        : mode === 'assign'
          ? new Date(now + 60 * 60 * 1000).toISOString()
          : booking.start_time
    const endIso =
      mode === 'request' && rescheduleRequest
        ? rescheduleRequest.requested_end_time
        : mode === 'assign'
          ? new Date(
              now +
                60 * 60 * 1000 +
                Math.max(
                  30 * 60 * 1000,
                  Date.parse(booking.end_time) - Date.parse(booking.start_time),
                ),
            ).toISOString()
          : booking.end_time
    return { startIso, endIso }
  })

  const [targetDate, setTargetDate] = useState(() =>
    getDhakaDate(Date.parse(initBounds.startIso)),
  )
  const [targetStartTime, setTargetStartTime] = useState(() =>
    toDhakaTimeInput(initBounds.startIso),
  )
  const [targetEndTime, setTargetEndTime] = useState(() =>
    toDhakaTimeInput(initBounds.endIso),
  )
  const [adminReason, setAdminReason] = useState(() =>
    mode === 'request' && rescheduleRequest ? rescheduleRequest.reason : '',
  )

  const [availability, setAvailability] =
    useState<RescheduleAvailabilityData | null>(null)
  const [isPreviewLoading, setIsPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [staleNotice, setStaleNotice] = useState<string | null>(null)

  const [resolutions, setResolutions] = useState<Record<number, ShiftDraft>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitLock = useRef(false)

  const targetStartIso = `${targetDate}T${targetStartTime}:00+06:00`
  const targetEndIso = `${targetDate}T${targetEndTime}:00+06:00`
  const targetStartMs = Date.parse(targetStartIso)
  const targetEndMs = Date.parse(targetEndIso)

  const syncResolutionDefaults = useCallback(
    (avail: RescheduleAvailabilityData) => {
      setResolutions((prev) => {
        const next: Record<number, ShiftDraft> = {}
        for (const c of avail.conflicts) {
          const existing = prev[c.booking_id]
          if (existing) {
            next[c.booking_id] = existing
          } else {
            const firstAlt = avail.alternatives[0]
            const cDurMs = c.duration_minutes * 60 * 1000
            const defStart = firstAlt
              ? firstAlt.start_time
              : new Date(Date.parse(avail.target_end_time)).toISOString()
            const defEnd = firstAlt
              ? new Date(Date.parse(firstAlt.start_time) + cDurMs).toISOString()
              : new Date(Date.parse(defStart) + cDurMs).toISOString()
            next[c.booking_id] = {
              action: 'SHIFT',
              date: getDhakaDate(Date.parse(defStart)),
              startTime: toDhakaTimeInput(defStart),
              endTime: toDhakaTimeInput(defEnd),
              reason: '',
            }
          }
        }
        return next
      })
    },
    [],
  )

  useEffect(() => {
    if (
      !Number.isFinite(targetStartMs) ||
      !Number.isFinite(targetEndMs) ||
      targetEndMs <= targetStartMs ||
      targetStartMs <= Date.now()
    ) {
      const clearTimer = window.setTimeout(() => {
        setAvailability(null)
        setPreviewError(null)
      }, 0)
      return () => window.clearTimeout(clearTimer)
    }

    const timer = window.setTimeout(async () => {
      setIsPreviewLoading(true)
      setPreviewError(null)
      try {
        const startUtc = new Date(targetStartMs).toISOString()
        const endUtc = new Date(targetEndMs).toISOString()
        const avail =
          mode === 'request' && rescheduleRequest
            ? (
                await adminBookingApi.previewRescheduleRequest(
                  rescheduleRequest.id,
                  { target_start_time: startUtc, target_end_time: endUtc },
                )
              ).availability
            : (
                await adminBookingApi.previewDirectReschedule(booking.id, {
                  start_time: startUtc,
                  end_time: endUtc,
                })
              ).availability
        setAvailability(avail)
        syncResolutionDefaults(avail)
      } catch (err) {
        setPreviewError(
          getAdminBookingErrorMessage(err, 'Unable to load conflict preview.'),
        )
      } finally {
        setIsPreviewLoading(false)
      }
    }, 300)

    return () => window.clearTimeout(timer)
  }, [
    mode,
    booking.id,
    rescheduleRequest,
    targetStartMs,
    targetEndMs,
    syncResolutionDefaults,
  ])

  const applyAlternativeToIncoming = (altStartIso: string, altEndIso: string) => {
    setTargetDate(getDhakaDate(Date.parse(altStartIso)))
    setTargetStartTime(toDhakaTimeInput(altStartIso))
    setTargetEndTime(toDhakaTimeInput(altEndIso))
    setStaleNotice(null)
  }

  const updateConflictDraft = (
    conflictId: number,
    patch: Partial<ShiftDraft>,
  ) => {
    setResolutions((prev) => ({
      ...prev,
      [conflictId]: { ...prev[conflictId], ...patch },
    }))
  }

  const handleConfirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitLock.current || isSubmitting) return
    setPreviewError(null)
    setStaleNotice(null)

    if (!Number.isFinite(targetStartMs) || !Number.isFinite(targetEndMs)) {
      setPreviewError('Please enter valid target start and end times.')
      return
    }
    if (targetEndMs <= targetStartMs) {
      setPreviewError('Target end time must be strictly after start time.')
      return
    }
    if (targetStartMs <= Date.now()) {
      setPreviewError('Target start time must be in the future.')
      return
    }
    if (!adminReason.trim()) {
      setPreviewError('An administrator reason is required.')
      return
    }

    const startUtc = new Date(targetStartMs).toISOString()
    const endUtc = new Date(targetEndMs).toISOString()

    const resolutionPayload: ConflictResolutionItem[] = []
    if (availability && availability.conflicts.length > 0) {
      if (availability.has_protected_conflict) {
        setPreviewError(
          'Active, started, finished, or past conflicting meetings cannot be overridden. Choose another slot.',
        )
        return
      }
      for (const c of availability.conflicts) {
        const draft = resolutions[c.booking_id]
        if (!draft) {
          setPreviewError(`Select a resolution for booking #${c.booking_id}.`)
          return
        }
        if (draft.action === 'SHIFT') {
          const sMs = Date.parse(`${draft.date}T${draft.startTime}:00+06:00`)
          const eMs = Date.parse(`${draft.date}T${draft.endTime}:00+06:00`)
          if (!Number.isFinite(sMs) || !Number.isFinite(eMs) || eMs <= sMs) {
            setPreviewError(
              `Invalid replacement time range for displaced booking #${c.booking_id}.`,
            )
            return
          }
          resolutionPayload.push({
            booking_id: c.booking_id,
            action: 'SHIFT',
            new_start_time: new Date(sMs).toISOString(),
            new_end_time: new Date(eMs).toISOString(),
            reason: draft.reason.trim() || adminReason.trim(),
          })
        } else {
          if (!draft.reason.trim() && !adminReason.trim()) {
            setPreviewError(
              `Provide a reason for ${draft.action} on booking #${c.booking_id}.`,
            )
            return
          }
          resolutionPayload.push({
            booking_id: c.booking_id,
            action: draft.action,
            reason: draft.reason.trim() || adminReason.trim(),
          })
        }
      }
    }

    submitLock.current = true
    setIsSubmitting(true)
    try {
      if (mode === 'assign') {
        await adminBookingApi.assignAwaitingSlot(booking.id, {
          new_start_time: startUtc,
          new_end_time: endUtc,
          reason: adminReason.trim(),
        })
        onCompleted(`Assigned new confirmed slot to booking #${booking.id}.`)
      } else if (mode === 'request' && rescheduleRequest) {
        const res = await adminBookingApi.approveRescheduleRequest(
          rescheduleRequest.id,
          {
            target_start_time: startUtc,
            target_end_time: endUtc,
            reason: adminReason.trim(),
            preview_hash: availability?.preview_hash,
            expected_version: rescheduleRequest.version,
            resolutions: resolutionPayload,
          },
        )
        onCompleted(
          res.displaced_bookings.length > 0
            ? `Reschedule approved for booking #${booking.id} (${res.displaced_bookings.length} conflict(s) resolved).`
            : `Reschedule request approved for booking #${booking.id}.`,
        )
      } else {
        const res = await adminBookingApi.directRescheduleBooking(booking.id, {
          target_start_time: startUtc,
          target_end_time: endUtc,
          reason: adminReason.trim(),
          preview_hash: availability?.preview_hash,
          resolutions: resolutionPayload,
        })
        onCompleted(
          res.displaced_bookings.length > 0
            ? `Booking #${booking.id} rescheduled (${res.displaced_bookings.length} conflict(s) resolved).`
            : `Booking #${booking.id} rescheduled successfully.`,
        )
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        const body = err.response.data as {
          message?: string
          data?: { refreshed_preview?: RescheduleAvailabilityData }
        }
        if (body?.data?.refreshed_preview) {
          setAvailability(body.data.refreshed_preview)
          syncResolutionDefaults(body.data.refreshed_preview)
          setStaleNotice(
            body.message ||
              'Schedule changed while reviewing. Conflict preview has been refreshed — review and confirm again.',
          )
          return
        }
      }
      setPreviewError(
        getAdminBookingErrorMessage(err, 'Unable to complete reschedule.'),
      )
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  const handleRejectRequest = async () => {
    if (!rescheduleRequest || submitLock.current || isSubmitting) return
    if (!adminReason.trim()) {
      setPreviewError('A rejection reason is required.')
      return
    }
    submitLock.current = true
    setIsSubmitting(true)
    setPreviewError(null)
    try {
      await adminBookingApi.rejectRescheduleRequest(
        rescheduleRequest.id,
        adminReason.trim(),
      )
      onCompleted(`Reschedule request #${rescheduleRequest.id} rejected.`)
    } catch (err) {
      setPreviewError(
        getAdminBookingErrorMessage(err, 'Unable to reject reschedule request.'),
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
        background: 'rgba(15, 23, 42, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 85,
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-res-title"
    >
      <div
        style={{
          width: '100%',
          maxWidth: '700px',
          maxHeight: '92vh',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '16px',
          padding: '1.5rem',
          boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.4rem' }}>
          <CalendarClock size={22} color="#b8326a" aria-hidden="true" />
          <h2 id="conflict-res-title" style={{ margin: 0, fontSize: '1.18rem', color: '#0f172a' }}>
            {mode === 'assign'
              ? `Assign New Slot · Booking #${booking.id}`
              : mode === 'request'
                ? `Review Reschedule Request · Booking #${booking.id}`
                : `Reschedule Meeting · Booking #${booking.id}`}
          </h2>
        </div>

        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '0.75rem 0.95rem',
            marginBottom: '1rem',
            fontSize: '0.86rem',
            color: '#334155',
          }}
        >
          <div>
            <strong>{booking.purpose}</strong> · {booking.team_name} (@
            {booking.requester.username})
          </div>
          <div style={{ marginTop: '0.2rem' }}>
            <strong>Current Schedule:</strong> {formatAdminDate(booking.start_time)} ·{' '}
            {formatAdminTime(booking.start_time)} – {formatAdminTime(booking.end_time)}
          </div>
          {mode === 'request' && rescheduleRequest && (
            <div style={{ marginTop: '0.25rem', color: '#1e3a8a' }}>
              <strong>Requested:</strong>{' '}
              {formatAdminDate(rescheduleRequest.requested_start_time)} ·{' '}
              {formatAdminTime(rescheduleRequest.requested_start_time)} –{' '}
              {formatAdminTime(rescheduleRequest.requested_end_time)}
              {rescheduleRequest.priority_requested && ' · [Priority Requested]'}
            </div>
          )}
        </div>

        {staleNotice && (
          <div
            role="alert"
            style={{
              padding: '0.7rem 0.9rem',
              borderRadius: '8px',
              background: '#fef3c7',
              border: '1px solid #f59e0b',
              color: '#92400e',
              fontSize: '0.86rem',
              marginBottom: '0.85rem',
            }}
          >
            <strong>Preview Refreshed:</strong> {staleNotice}
          </div>
        )}

        {previewError && (
          <div
            role="alert"
            style={{
              padding: '0.7rem 0.9rem',
              borderRadius: '8px',
              background: '#fee2e2',
              color: '#991b1b',
              fontSize: '0.86rem',
              marginBottom: '0.85rem',
            }}
          >
            {previewError}
          </div>
        )}

        <form onSubmit={(e) => void handleConfirm(e)}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem',
              marginBottom: '0.85rem',
            }}
          >
            <div>
              <label
                htmlFor="admin-resched-date"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                Target Date (Dhaka)
              </label>
              <input
                id="admin-resched-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label
                htmlFor="admin-resched-start"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                Target Start
              </label>
              <input
                id="admin-resched-start"
                type="time"
                value={targetStartTime}
                onChange={(e) => setTargetStartTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label
                htmlFor="admin-resched-end"
                style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
              >
                Target End
              </label>
              <input
                id="admin-resched-end"
                type="time"
                value={targetEndTime}
                onChange={(e) => setTargetEndTime(e.target.value)}
                required
                style={{ width: '100%', boxSizing: 'border-box', padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          {isPreviewLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', color: '#475569', marginBottom: '0.85rem' }}>
              <LoaderCircle size={15} className="pending-spinner" />
              <span>Checking conflicts & generating alternatives...</span>
            </div>
          )}

          {!isPreviewLoading && availability && availability.is_available && (
            <div
              style={{
                padding: '0.65rem 0.9rem',
                borderRadius: '8px',
                background: '#f0fdf4',
                border: '1px solid #86efac',
                color: '#166534',
                fontSize: '0.85rem',
                fontWeight: 600,
                marginBottom: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <CheckCircle2 size={16} />
              <span>Target slot is free with zero conflicts.</span>
            </div>
          )}

          {!isPreviewLoading && availability && !availability.is_available && (
            <div style={{ marginBottom: '1rem' }}>
              <div
                style={{
                  padding: '0.7rem 0.9rem',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  border: '1px solid #fca5a5',
                  color: '#991b1b',
                  fontSize: '0.86rem',
                  marginBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                  <AlertTriangle size={16} />
                  <span>
                    {availability.conflicts.length} Conflicting Confirmed Meeting(s) Found
                  </span>
                </div>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem' }}>
                  Option A: Pick an available alternative slot below, OR explicitly resolve every conflicting booking below.
                </p>
              </div>

              {availability.alternatives.length > 0 && (
                <div style={{ marginBottom: '0.85rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155', marginBottom: '0.35rem' }}>
                    Option A — Choose Available Alternative Slot:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {availability.alternatives.map((alt) => (
                      <button
                        key={alt.start_time}
                        type="button"
                        onClick={() => applyAlternativeToIncoming(alt.start_time, alt.end_time)}
                        style={{
                          padding: '0.3rem 0.6rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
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

              {mode !== 'assign' && (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {availability.conflicts.map((c) => {
                    const draft = resolutions[c.booking_id]
                    return (
                      <div
                        key={c.booking_id}
                        style={{
                          border: '1px solid #cbd5e1',
                          borderLeft: `4px solid ${c.is_protected ? '#dc2626' : '#f59e0b'}`,
                          borderRadius: '10px',
                          padding: '0.85rem',
                          background: '#ffffff',
                          fontSize: '0.84rem',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          #{c.booking_id} · {c.purpose || 'Confirmed Meeting'} ({c.team_name})
                        </div>
                        <div style={{ color: '#475569', marginTop: '0.2rem' }}>
                          {formatAdminDate(c.start_time)} · {formatAdminTime(c.start_time)} –{' '}
                          {formatAdminTime(c.end_time)} ({c.duration_minutes}m)
                        </div>

                        {c.is_protected ? (
                          <div style={{ marginTop: '0.45rem', color: '#b91c1c', fontWeight: 600 }}>
                            Protected: {c.protection_reason}
                          </div>
                        ) : (
                          draft && (
                            <div style={{ marginTop: '0.6rem', display: 'grid', gap: '0.5rem' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                {(['SHIFT', 'POSTPONE', 'CANCEL'] as ConflictResolutionAction[]).map(
                                  (act) => (
                                    <label
                                      key={act}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '0.3rem',
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <input
                                        type="radio"
                                        name={`res-action-${c.booking_id}`}
                                        checked={draft.action === act}
                                        onChange={() =>
                                          updateConflictDraft(c.booking_id, { action: act })
                                        }
                                      />
                                      <span>
                                        {act === 'SHIFT'
                                          ? 'Option B: Shift Slot'
                                          : act === 'POSTPONE'
                                            ? 'Option D: Postpone (Awaiting Reschedule)'
                                            : 'Option C: Cancel Permanently'}
                                      </span>
                                    </label>
                                  ),
                                )}
                              </div>

                              {draft.action === 'SHIFT' && (
                                <div
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                                    gap: '0.5rem',
                                  }}
                                >
                                  <input
                                    type="date"
                                    aria-label={`Replacement date for booking #${c.booking_id}`}
                                    value={draft.date}
                                    onChange={(e) =>
                                      updateConflictDraft(c.booking_id, { date: e.target.value })
                                    }
                                    style={{ padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                  />
                                  <input
                                    type="time"
                                    aria-label={`Replacement start for booking #${c.booking_id}`}
                                    value={draft.startTime}
                                    onChange={(e) =>
                                      updateConflictDraft(c.booking_id, {
                                        startTime: e.target.value,
                                      })
                                    }
                                    style={{ padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                  />
                                  <input
                                    type="time"
                                    aria-label={`Replacement end for booking #${c.booking_id}`}
                                    value={draft.endTime}
                                    onChange={(e) =>
                                      updateConflictDraft(c.booking_id, {
                                        endTime: e.target.value,
                                      })
                                    }
                                    style={{ padding: '0.4rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                  />
                                </div>
                              )}

                              {draft.action === 'CANCEL' && (
                                <div style={{ color: '#b91c1c', fontSize: '0.8rem', fontWeight: 600 }}>
                                  Warning: Permanent cancellation releases the slot and cannot be undone.
                                </div>
                              )}

                              <input
                                type="text"
                                placeholder={`Reason for #${c.booking_id} (defaults to main reason)`}
                                value={draft.reason}
                                onChange={(e) =>
                                  updateConflictDraft(c.booking_id, { reason: e.target.value })
                                }
                                style={{
                                  width: '100%',
                                  boxSizing: 'border-box',
                                  padding: '0.42rem 0.6rem',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                }}
                              />
                            </div>
                          )
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="admin-resched-reason"
              style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}
            >
              Administrator Decision / Rescheduling Reason (required)
            </label>
            <textarea
              id="admin-resched-reason"
              rows={2}
              maxLength={500}
              value={adminReason}
              onChange={(e) => setAdminReason(e.target.value)}
              placeholder="Provide reason visible to affected teams..."
              required
              style={{ width: '100%', boxSizing: 'border-box', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '0.65rem' }}>
            <button
              type="button"
              className="pending-button is-secondary"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </button>

            {mode === 'request' && rescheduleRequest && (
              <button
                type="button"
                className="pending-button is-reject"
                disabled={isSubmitting}
                onClick={() => void handleRejectRequest()}
              >
                <XCircle size={16} aria-hidden="true" />
                Reject Request
              </button>
            )}

            <button
              type="submit"
              className="pending-button is-approve"
              disabled={
                isSubmitting ||
                isPreviewLoading ||
                Boolean(availability?.has_protected_conflict) ||
                (mode === 'assign' && Boolean(availability && !availability.is_available))
              }
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              {isSubmitting
                ? 'Processing...'
                : availability && !availability.is_available
                  ? 'Confirm Priority Override & Reschedule'
                  : mode === 'assign'
                    ? 'Confirm & Assign Slot'
                    : mode === 'request'
                      ? 'Approve Reschedule'
                      : 'Confirm Reschedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
