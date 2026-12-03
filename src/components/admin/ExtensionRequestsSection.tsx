import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'
import type { AdminExtensionRequest } from '../../types/adminBooking'
import type { ExtensionImpactPreview } from '../../types/booking'

const DHAKA_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

const DHAKA_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

function fmtTime(iso: string): string {
  return DHAKA_TIME_FORMATTER.format(new Date(iso))
}

function fmtDate(iso: string): string {
  return DHAKA_DATE_FORMATTER.format(new Date(iso))
}

interface ExtensionRequestsSectionProps {
  onMutated?: () => void
}

export function ExtensionRequestsSection({
  onMutated,
}: ExtensionRequestsSectionProps) {
  const [requests, setRequests] = useState<AdminExtensionRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const [selectedExt, setSelectedExt] =
    useState<AdminExtensionRequest | null>(null)
  const [preview, setPreview] = useState<ExtensionImpactPreview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [staleNotice, setStaleNotice] = useState<string | null>(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadRequests = useCallback(async (signal?: AbortSignal) => {
    try {
      const items = await adminBookingApi.getExtensionRequests(
        'PENDING',
        signal,
      )
      setRequests(items)
      setError(null)
    } catch (err) {
      if (!signal?.aborted) {
        setError(
          getAdminBookingErrorMessage(
            err,
            'Unable to load pending extension requests.',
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
    const timerId = window.setTimeout(() => {
      void loadRequests(controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(timerId)
      controller.abort()
    }
  }, [loadRequests])

  const openPreview = async (ext: AdminExtensionRequest) => {
    setSelectedExt(ext)
    setPreview(null)
    setPreviewError(null)
    setStaleNotice(null)
    setDecisionNote('')
    setPreviewLoading(true)
    try {
      const res = await adminBookingApi.previewExtensionRequest(ext.id)
      setSelectedExt(res.extension_request)
      setPreview(res.impact_preview)
    } catch (err) {
      setPreviewError(
        getAdminBookingErrorMessage(
          err,
          'Unable to calculate extension impact preview.',
        ),
      )
    } finally {
      setPreviewLoading(false)
    }
  }

  const closeModal = () => {
    setSelectedExt(null)
    setPreview(null)
    setPreviewError(null)
    setStaleNotice(null)
  }

  const handleApprove = async () => {
    if (!selectedExt || !preview) return
    setIsSubmitting(true)
    setPreviewError(null)
    setStaleNotice(null)
    try {
      const res = await adminBookingApi.approveExtensionRequest(selectedExt.id, {
        decision_note: decisionNote.trim(),
        preview_hash: preview.preview_hash,
      })
      closeModal()
      setFeedback(
        res.rescheduled_bookings.length > 0
          ? `Extension approved and ${res.rescheduled_bookings.length} downstream meeting(s) rescheduled.`
          : 'Extension approved.',
      )
      await loadRequests()
      onMutated?.()
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        const body = err.response.data as {
          message?: string
          data?: { refreshed_preview?: ExtensionImpactPreview }
        }
        if (body?.data?.refreshed_preview) {
          setPreview(body.data.refreshed_preview)
          setStaleNotice(
            body.message ||
              'Schedule changed while reviewing. Impact preview has been refreshed — review and confirm.',
          )
          setIsSubmitting(false)
          return
        }
      }
      setPreviewError(
        getAdminBookingErrorMessage(err, 'Unable to approve extension request.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!selectedExt) return
    if (!decisionNote.trim()) {
      setPreviewError('Please provide a reason before rejecting.')
      return
    }
    setIsSubmitting(true)
    setPreviewError(null)
    try {
      await adminBookingApi.rejectExtensionRequest(
        selectedExt.id,
        decisionNote.trim(),
      )
      closeModal()
      setFeedback('Extension request rejected.')
      await loadRequests()
      onMutated?.()
    } catch (err) {
      setPreviewError(
        getAdminBookingErrorMessage(err, 'Unable to reject extension request.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        padding: '1.25rem 1.5rem',
        marginBottom: '1.75rem',
      }}
      aria-label="Pending Extension Requests"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
            Extension Requests ({requests.length})
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem', color: '#64748b' }}>
            Requests that conflict with downstream meetings require admin review
            and automatic cascading rescheduling.
          </p>
        </div>

        <button
          type="button"
          className="pending-button is-secondary"
          disabled={isLoading}
          onClick={() => void loadRequests()}
        >
          <RefreshCw size={16} aria-hidden="true" />
          Refresh Extensions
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
          }}
        >
          {feedback}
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

      {!isLoading && requests.length === 0 && (
        <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748b' }}>
          No pending extension requests right now.
        </p>
      )}

      {requests.length > 0 && (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          {requests.map((ext) => (
            <article
              key={ext.id}
              style={{
                border: '1px solid #cbd5e1',
                borderLeft: '4px solid #7c3aed',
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
                    {ext.booking.purpose}
                  </strong>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      background: '#ede9fe',
                      color: '#6d28d9',
                    }}
                  >
                    +{ext.requested_minutes}m requested
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: '0.3rem' }}>
                  <span>{ext.booking.team_name}</span>
                  {' · '}
                  <span>Requested by @{ext.requested_by.username}</span>
                  {' · '}
                  <span>
                    {fmtDate(ext.previous_end_time)},{' '}
                    {fmtTime(ext.previous_end_time)} →{' '}
                    {fmtTime(ext.proposed_end_time)}
                  </span>
                </div>
                {ext.note && (
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem', color: '#334155' }}>
                    Note: "{ext.note}"
                  </p>
                )}
              </div>

              <button
                type="button"
                className="pending-button is-approve"
                onClick={() => void openPreview(ext)}
              >
                <Clock size={16} aria-hidden="true" />
                Preview Impact & Decide
              </button>
            </article>
          ))}
        </div>
      )}

      {selectedExt && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 70,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            style={{
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '16px',
              padding: '1.5rem',
              boxShadow: '0 20px 25px -5px rgba(15, 23, 42, 0.25)',
            }}
          >
            <h3 style={{ margin: '0 0 0.35rem', color: '#0f172a' }}>
              Extension Impact Preview (+{selectedExt.requested_minutes}m)
            </h3>
            <p style={{ margin: '0 0 1rem', fontSize: '0.875rem', color: '#475569' }}>
              {selectedExt.booking.purpose} ({selectedExt.booking.team_name})
            </p>

            {previewLoading && <p>Calculating schedule impact...</p>}

            {staleNotice && (
              <div
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '8px',
                  background: '#fef3c7',
                  color: '#92400e',
                  fontSize: '0.875rem',
                  marginBottom: '0.85rem',
                  display: 'flex',
                  gap: '0.5rem',
                  alignItems: 'center',
                }}
              >
                <AlertTriangle size={16} />
                <span>{staleNotice}</span>
              </div>
            )}

            {previewError && (
              <div
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '8px',
                  background: '#fee2e2',
                  color: '#991b1b',
                  fontSize: '0.875rem',
                  marginBottom: '0.85rem',
                }}
              >
                {previewError}
              </div>
            )}

            {!preview && !previewLoading && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="pending-button is-secondary"
                  onClick={closeModal}
                >
                  Close
                </button>
              </div>
            )}

            {preview && (
              <>
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '0.85rem 1rem',
                    marginBottom: '1rem',
                    fontSize: '0.875rem',
                  }}
                >
                  <div>
                    <strong>New End Time:</strong>{' '}
                    {fmtTime(preview.previous_end_time)} →{' '}
                    <strong>{fmtTime(preview.proposed_end_time)}</strong>
                  </div>
                  <div style={{ marginTop: '0.35rem' }}>
                    <strong>Downstream Meetings Affected:</strong>{' '}
                    {preview.affected_count} ·{' '}
                    <strong>Max Delay:</strong> {preview.max_delay_minutes}m
                  </div>
                </div>

                {!preview.is_feasible && (
                  <div
                    style={{
                      padding: '0.75rem 0.9rem',
                      borderRadius: '8px',
                      background: '#fee2e2',
                      border: '1px solid #ef4444',
                      color: '#991b1b',
                      fontSize: '0.875rem',
                      marginBottom: '1rem',
                    }}
                  >
                    <strong>Cannot Approve:</strong> {preview.block_reason}
                  </div>
                )}

                {preview.affected_bookings.length > 0 && (
                  <div style={{ marginBottom: '1rem' }}>
                    <strong style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.875rem' }}>
                      Automatic Reschedule Plan:
                    </strong>
                    <div style={{ display: 'grid', gap: '0.5rem' }}>
                      {preview.affected_bookings.map((shift) => (
                        <div
                          key={shift.booking_id}
                          style={{
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            padding: '0.6rem 0.8rem',
                            fontSize: '0.84rem',
                          }}
                        >
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            {shift.purpose} ({shift.team_name}) · +{shift.delay_minutes}m shift
                          </div>
                          <div style={{ color: '#475569', marginTop: '0.2rem' }}>
                            {fmtTime(shift.old_start_time)} – {fmtTime(shift.old_end_time)} →{' '}
                            <strong>
                              {fmtTime(shift.new_start_time)} – {fmtTime(shift.new_end_time)}
                            </strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: '1rem' }}>
                  <label
                    htmlFor="ext-admin-note"
                    style={{
                      display: 'block',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      marginBottom: '0.35rem',
                    }}
                  >
                    Decision Note (required to reject)
                  </label>
                  <textarea
                    id="ext-admin-note"
                    rows={2}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                    }}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Add context for affected teams..."
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'flex-end',
                    gap: '0.65rem',
                  }}
                >
                  <button
                    type="button"
                    className="pending-button is-secondary"
                    disabled={isSubmitting}
                    onClick={closeModal}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="pending-button is-reject"
                    disabled={isSubmitting}
                    onClick={() => void handleReject()}
                  >
                    <XCircle size={16} aria-hidden="true" />
                    Reject
                  </button>
                  <button
                    type="button"
                    className="pending-button is-approve"
                    disabled={isSubmitting || !preview.is_feasible}
                    onClick={() => void handleApprove()}
                  >
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {preview.affected_count > 0
                      ? 'Approve & Reschedule'
                      : 'Approve Extension'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
