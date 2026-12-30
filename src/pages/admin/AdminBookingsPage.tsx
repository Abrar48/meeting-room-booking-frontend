import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { FormEvent } from 'react'

import {
  AlertCircle,
  ArrowLeftRight,
  Ban,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  FileText,
  FilterX,
  LoaderCircle,
  RefreshCw,
  Search,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'
import { AdminAttendanceDialog } from '../../components/admin/AdminAttendanceDialog'

import type {
  AdminBooking,
} from '../../types/adminBooking'

import type {
  BookingStatusFilter,
} from '../../types/booking'

import {
  formatAdminDate,
  formatAdminTime,
  getDhakaDate,
  getEligibleReassignTargets,
  getRequesterName,
} from '../../utils/adminScheduleUtils'

import {
  formatLifecycleTimeSummary,
  getBookingDisplayStatus,
  getLifecycleCalendarClass,
  getLifecycleStatusLabel,
  matchesLifecycleFilter,
} from '../../utils/bookingLifecycle'

import { Link } from 'react-router'
import { ConflictResolutionModal } from '../../components/admin/ConflictResolutionModal'
import '../../styles/admin-bookings.css'

const DAY_MS = 24 * 60 * 60 * 1000

const statusOptions: {
  value: BookingStatusFilter
  label: string
}[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed (Upcoming)' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'EARLY_FINISHED', label: 'Early Finished' },
  { value: 'NOT_ATTENDED', label: 'Not Attended' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'AWAITING_RESCHEDULE', label: 'Awaiting Reschedule' },
]

interface TeamOption {
  id: number
  name: string
}

function getDhakaDayStartMs(
  date: string,
): number {
  return Date.parse(
    `${date}T00:00:00+06:00`,
  )
}

function bookingOverlapsDateRange(
  booking: AdminBooking,
  fromDate: string,
  toDate: string,
): boolean {
  const bookingStart = Date.parse(
    booking.start_time,
  )
  const bookingEnd = Date.parse(
    booking.end_time,
  )

  if (fromDate) {
    const rangeStart =
      getDhakaDayStartMs(fromDate)

    if (bookingEnd <= rangeStart) {
      return false
    }
  }

  if (toDate) {
    const rangeEnd =
      getDhakaDayStartMs(toDate) + DAY_MS

    if (bookingStart >= rangeEnd) {
      return false
    }
  }

  return true
}

function getMeetingDateLabel(
  booking: AdminBooking,
): string {
  const startDay = getDhakaDate(
    Date.parse(booking.start_time),
  )
  const endDay = getDhakaDate(
    Date.parse(booking.end_time),
  )

  const startFormatted = formatAdminDate(
    booking.start_time,
  )

  if (startDay === endDay) {
    return startFormatted
  }

  return `${startFormatted} – ${formatAdminDate(booking.end_time)}`
}

interface BookingDetailsDialogProps {
  booking: AdminBooking
  onClose: () => void
}

function BookingDetailsDialog({
  booking,
  onClose,
}: BookingDetailsDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)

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

  return (
    <dialog
      ref={dialogRef}
      className="bookings-detail-dialog"
      aria-labelledby="bookings-detail-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose()
        }
      }}
    >
      <div className="bookings-dialog-header">
        <div>
          <span className="bookings-dialog-eyebrow">
            BOOKING #{booking.id}
          </span>

          <h2 id="bookings-detail-title">
            {booking.purpose}
          </h2>
        </div>

        <button
          type="button"
          className="bookings-icon-button"
          aria-label="Close booking details"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      {(() => {
        const displayStatus = getBookingDisplayStatus(booking)
        const lifecycleNote = formatLifecycleTimeSummary(booking)
        return (
          <>
            <span
              className={
                'bookings-status-badge ' +
                getLifecycleCalendarClass(displayStatus)
              }
            >
              {getLifecycleStatusLabel(displayStatus)}
            </span>
            {lifecycleNote && (
              <p className="lifecycle-meta-note" style={{ marginTop: 8 }}>
                {lifecycleNote}
              </p>
            )}
          </>
        )
      })()}

      <div className="bookings-detail-grid">
        <div className="bookings-detail-item">
          <UserRound
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Requester</span>

            <strong>
              {getRequesterName(booking)}
            </strong>

            <small>
              @{booking.requester.username}
              {booking.requester.email
                ? ` · ${booking.requester.email}`
                : ''}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <UsersRound
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Requesting Team</span>

            <strong>
              {booking.team_name}
            </strong>
          </div>
        </div>

        <div className="bookings-detail-item">
          <CalendarDays
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Start Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.start_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.start_time,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <Clock3
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>End Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.end_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.end_time,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <FileText
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Submitted On</span>

            <strong>
              {formatAdminDate(
                booking.created_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.created_at,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <RefreshCw
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Last Updated</span>

            <strong>
              {formatAdminDate(
                booking.updated_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.updated_at,
              )}
            </small>
          </div>
        </div>
      </div>

      <section className="bookings-notes-card">
        <h3>Internal Notes</h3>

        <p>
          {booking.notes ||
            'No internal notes provided.'}
        </p>
      </section>

      <section className="bookings-notes-card">
        <h3>
          {booking.status === 'CANCELLED'
            ? 'Cancellation Note'
            : 'Administrator Decision'}
        </h3>

        <p>
          {booking.decision_note ||
            'No decision note available.'}
        </p>
      </section>

      <div className="bookings-dialog-actions">
        {(booking.status === 'APPROVED' ||
          booking.status === 'CANCELLED' ||
          booking.actual_start_time !== null) && (
          <Link
            to={`/admin/bookings/${booking.id}/notes`}
            className="bookings-secondary-button"
            style={{ textDecoration: 'none' }}
          >
            <FileText size={15} aria-hidden="true" />
            View Meeting Notes
          </Link>
        )}
        <button
          type="button"
          className="bookings-secondary-button"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </dialog>
  )
}

interface CancelBookingDialogProps {
  booking: AdminBooking
  isSubmitting: boolean
  error: string | null
  onClose: () => void
  onConfirm: (reason: string) => Promise<void>
}

function CancelBookingDialog({
  booking,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: CancelBookingDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [validationError, setValidationError] =
    useState<string | null>(null)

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

    if (isSubmitting) {
      return
    }

    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setValidationError(
        'Cancellation reason is required and cannot be blank.',
      )
      return
    }

    setValidationError(null)
    void onConfirm(trimmedReason)
  }

  return (
    <dialog
      ref={dialogRef}
      className="bookings-detail-dialog"
      aria-labelledby="bookings-cancel-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!isSubmitting) {
          onClose()
        }
      }}
      onClick={(event) => {
        if (
          event.target === dialogRef.current &&
          !isSubmitting
        ) {
          onClose()
        }
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="bookings-dialog-header">
          <div>
            <span className="bookings-dialog-eyebrow">
              CANCEL CONFIRMED BOOKING #{booking.id}
            </span>

            <h2 id="bookings-cancel-title">
              Cancel Booking
            </h2>
          </div>

          <button
            type="button"
            className="bookings-icon-button"
            aria-label="Close cancel booking modal"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="bookings-summary-card">
          <strong>{booking.purpose}</strong>

          <span>
            {booking.team_name} ·{' '}
            {getRequesterName(booking)} (@
            {booking.requester.username})
          </span>

          <span>
            {getMeetingDateLabel(booking)} ·{' '}
            {formatAdminTime(booking.start_time)} –{' '}
            {formatAdminTime(booking.end_time)}
          </span>
        </div>

        <div className="bookings-consequence-note is-destructive">
          <Ban size={18} aria-hidden="true" />
          <span>
            Cancelling this confirmed booking releases
            the room and makes the time slot available
            for other teams.
          </span>
        </div>

        <label
          className="bookings-modal-label"
          htmlFor="admin-cancel-reason"
        >
          Cancellation Reason{' '}
          <span className="bookings-required-tag">
            Required
          </span>
        </label>

        <textarea
          id="admin-cancel-reason"
          className="bookings-modal-textarea"
          rows={3}
          value={reason}
          disabled={isSubmitting}
          placeholder="Explain why this confirmed booking is being cancelled..."
          onChange={(event) => {
            setReason(event.target.value)
            if (
              validationError &&
              event.target.value.trim()
            ) {
              setValidationError(null)
            }
          }}
        />

        {(validationError || error) && (
          <div
            className="bookings-validation-banner"
            role="alert"
          >
            <AlertCircle
              size={18}
              aria-hidden="true"
            />
            <span>{validationError ?? error}</span>
          </div>
        )}

        <div className="bookings-dialog-actions">
          <button
            type="button"
            className="bookings-secondary-button"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Close
          </button>

          <button
            type="submit"
            className="bookings-danger-button"
            disabled={
              isSubmitting || !reason.trim()
            }
          >
            {isSubmitting && (
              <LoaderCircle
                size={16}
                className="bookings-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting
              ? 'Cancelling...'
              : 'Confirm Cancellation'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

interface ReassignSlotDialogProps {
  booking: AdminBooking
  candidates: AdminBooking[]
  isSubmitting: boolean
  error: string | null
  onClose: () => void
  onConfirm: (
    targetBookingId: number,
    reason: string,
    decisionNote: string,
  ) => Promise<void>
}

function ReassignSlotDialog({
  booking,
  candidates,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: ReassignSlotDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const [selectedTargetId, setSelectedTargetId] =
    useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [decisionNote, setDecisionNote] =
    useState('')
  const [validationError, setValidationError] =
    useState<string | null>(null)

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

  const effectiveSelectedId =
    selectedTargetId !== null &&
    candidates.some(
      (candidate) =>
        candidate.id === selectedTargetId,
    )
      ? selectedTargetId
      : null

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (isSubmitting) {
      return
    }

    if (effectiveSelectedId === null) {
      setValidationError(
        'Please select an eligible pending request.',
      )
      return
    }

    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setValidationError(
        'Cancellation reason for the original booking is required.',
      )
      return
    }

    setValidationError(null)
    void onConfirm(
      effectiveSelectedId,
      trimmedReason,
      decisionNote.trim(),
    )
  }

  return (
    <dialog
      ref={dialogRef}
      className="bookings-detail-dialog bookings-reassign-dialog"
      aria-labelledby="bookings-reassign-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!isSubmitting) {
          onClose()
        }
      }}
      onClick={(event) => {
        if (
          event.target === dialogRef.current &&
          !isSubmitting
        ) {
          onClose()
        }
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="bookings-dialog-header">
          <div>
            <span className="bookings-dialog-eyebrow">
              REASSIGN CONFIRMED SLOT #{booking.id}
            </span>

            <h2 id="bookings-reassign-title">
              Reassign Slot
            </h2>
          </div>

          <button
            type="button"
            className="bookings-icon-button"
            aria-label="Close reassign slot modal"
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="bookings-summary-card">
          <small className="bookings-summary-label">
            Original Confirmed Booking
          </small>

          <strong>{booking.purpose}</strong>

          <span>
            {booking.team_name} ·{' '}
            {getRequesterName(booking)} (@
            {booking.requester.username})
          </span>

          <span>
            {getMeetingDateLabel(booking)} ·{' '}
            {formatAdminTime(booking.start_time)} –{' '}
            {formatAdminTime(booking.end_time)}
          </span>
        </div>

        <div className="bookings-consequence-note">
          <ArrowLeftRight
            size={18}
            aria-hidden="true"
          />
          <span>
            Reassigning atomically cancels booking #
            {booking.id} and confirms the selected
            pending request in one transaction.
          </span>
        </div>

        <div className="bookings-candidates-section">
          <div className="bookings-candidates-header">
            <span>
              Eligible Pending Requests (
              {candidates.length})
            </span>
          </div>

          {candidates.length === 0 ? (
            <div className="bookings-candidates-empty">
              <ClipboardList
                size={24}
                aria-hidden="true"
              />
              <p>
                No eligible pending requests overlap
                this time slot without conflicting
                with another confirmed booking.
              </p>
            </div>
          ) : (
            <div
              className="bookings-candidate-list"
              role="radiogroup"
              aria-label="Eligible pending requests"
            >
              {candidates.map((candidate) => {
                const isSelected =
                  effectiveSelectedId === candidate.id

                return (
                  <label
                    key={candidate.id}
                    className={
                      'bookings-candidate-option' +
                      (isSelected
                        ? ' is-selected'
                        : '')
                    }
                  >
                    <input
                      type="radio"
                      name="reassign-target"
                      value={candidate.id}
                      checked={isSelected}
                      disabled={isSubmitting}
                      onChange={() => {
                        setSelectedTargetId(
                          candidate.id,
                        )
                        setValidationError(null)
                      }}
                    />

                    <div className="bookings-candidate-body">
                      <div className="bookings-candidate-top">
                        <strong>
                          #{candidate.id} ·{' '}
                          {candidate.purpose}
                        </strong>
                        <span className="bookings-status-badge status-pending">
                          PENDING
                        </span>
                      </div>

                      <span>
                        {candidate.team_name} ·{' '}
                        {getRequesterName(candidate)} (@
                        {candidate.requester.username})
                      </span>

                      <small>
                        {getMeetingDateLabel(candidate)}{' '}
                        ·{' '}
                        {formatAdminTime(
                          candidate.start_time,
                        )}{' '}
                        –{' '}
                        {formatAdminTime(
                          candidate.end_time,
                        )}
                      </small>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        <label
          className="bookings-modal-label"
          htmlFor="admin-reassign-reason"
        >
          Cancellation Reason (for #{booking.id}){' '}
          <span className="bookings-required-tag">
            Required
          </span>
        </label>

        <textarea
          id="admin-reassign-reason"
          className="bookings-modal-textarea"
          rows={2}
          value={reason}
          disabled={isSubmitting}
          placeholder="Reason for cancelling the original confirmed booking..."
          onChange={(event) => {
            setReason(event.target.value)
            if (
              validationError &&
              event.target.value.trim()
            ) {
              setValidationError(null)
            }
          }}
        />

        <label
          className="bookings-modal-label"
          htmlFor="admin-reassign-note"
        >
          Administrator Decision Note (for target){' '}
          <span className="bookings-optional-tag">
            Optional
          </span>
        </label>

        <textarea
          id="admin-reassign-note"
          className="bookings-modal-textarea"
          rows={2}
          value={decisionNote}
          disabled={isSubmitting}
          placeholder="Optional approval note for the reassigned request..."
          onChange={(event) =>
            setDecisionNote(event.target.value)
          }
        />

        {(validationError || error) && (
          <div
            className="bookings-validation-banner"
            role="alert"
          >
            <AlertCircle
              size={18}
              aria-hidden="true"
            />
            <span>{validationError ?? error}</span>
          </div>
        )}

        <div className="bookings-dialog-actions">
          <button
            type="button"
            className="bookings-secondary-button"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="bookings-primary-button"
            disabled={
              isSubmitting ||
              effectiveSelectedId === null ||
              !reason.trim()
            }
          >
            {isSubmitting && (
              <LoaderCircle
                size={16}
                className="bookings-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting
              ? 'Reassigning...'
              : 'Confirm Reassignment'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] =
    useState<AdminBooking[]>([])
  const [isLoading, setIsLoading] =
    useState(true)
  const [isRefreshing, setIsRefreshing] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [statusFilter, setStatusFilter] =
    useState<BookingStatusFilter>('ALL')
  const [teamFilter, setTeamFilter] =
    useState<string>('ALL')
  const [fromDate, setFromDate] =
    useState<string>('')
  const [toDate, setToDate] =
    useState<string>('')
  const [searchQuery, setSearchQuery] =
    useState<string>('')

  const [selectedBooking, setSelectedBooking] =
    useState<AdminBooking | null>(null)
  const [cancelTarget, setCancelTarget] =
    useState<AdminBooking | null>(null)
  const [reassignTarget, setReassignTarget] =
    useState<AdminBooking | null>(null)
  const [attendanceTarget, setAttendanceTarget] =
    useState<AdminBooking | null>(null)
  const [rescheduleModal, setRescheduleModal] = useState<{
    mode: 'direct' | 'assign'
    booking: AdminBooking
  } | null>(null)
  const [nowMs] = useState(() => Date.now())
  const [isActionSubmitting, setIsActionSubmitting] =
    useState(false)
  const [modalError, setModalError] =
    useState<string | null>(null)
  const [actionSuccess, setActionSuccess] =
    useState<string | null>(null)
  const [actionError, setActionError] =
    useState<string | null>(null)
  const actionLock = useRef(false)

  const loadBookings = useCallback(
    async (
      mode: 'initial' | 'refresh' = 'initial',
      signal?: AbortSignal,
    ) => {
      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }

      setErrorMessage(null)

      try {
        const data =
          await adminBookingApi.getBookings(
            undefined,
            signal,
          )

        setBookings(data.bookings)
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === 'AbortError'
        ) {
          return
        }

        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ERR_CANCELED'
        ) {
          return
        }

        setErrorMessage(
          getAdminBookingErrorMessage(
            error,
            'Unable to load booking records.',
          ),
        )
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [],
  )

  useEffect(() => {
    const controller = new AbortController()

    async function fetchInitialBookings() {
      try {
        const data =
          await adminBookingApi.getBookings(
            undefined,
            controller.signal,
          )

        setBookings(data.bookings)
        setErrorMessage(null)
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === 'AbortError'
        ) {
          return
        }

        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ERR_CANCELED'
        ) {
          return
        }

        setErrorMessage(
          getAdminBookingErrorMessage(
            error,
            'Unable to load booking records.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    }

    void fetchInitialBookings()

    return () => {
      controller.abort()
    }
  }, [])

  const teamOptions = useMemo<TeamOption[]>(() => {
    const teamMap = new Map<number, string>()

    for (const booking of bookings) {
      if (!teamMap.has(booking.team_id)) {
        teamMap.set(
          booking.team_id,
          booking.team_name,
        )
      }
    }

    return Array.from(teamMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) =>
        a.name.localeCompare(b.name),
      )
  }, [bookings])

  const dateRangeError = useMemo(() => {
    if (
      fromDate &&
      toDate &&
      fromDate > toDate
    ) {
      return 'From Date cannot be later than To Date.'
    }

    return null
  }, [fromDate, toDate])

  const hasActiveFilters = Boolean(
    statusFilter !== 'ALL' ||
      teamFilter !== 'ALL' ||
      fromDate ||
      toDate ||
      searchQuery.trim(),
  )

  const filteredBookings = useMemo(() => {
    if (dateRangeError) {
      return []
    }

    const normalizedQuery =
      searchQuery.trim().toLowerCase()

    return bookings.filter((booking) => {
      if (!matchesLifecycleFilter(booking, statusFilter)) {
        return false
      }

      if (
        teamFilter !== 'ALL' &&
        String(booking.team_id) !== teamFilter
      ) {
        return false
      }

      if (
        (fromDate || toDate) &&
        !bookingOverlapsDateRange(
          booking,
          fromDate,
          toDate,
        )
      ) {
        return false
      }

      if (
        normalizedQuery &&
        !booking.purpose
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false
      }

      return true
    })
  }, [
    bookings,
    dateRangeError,
    fromDate,
    searchQuery,
    statusFilter,
    teamFilter,
    toDate,
  ])

  function handleClearFilters() {
    setStatusFilter('ALL')
    setTeamFilter('ALL')
    setFromDate('')
    setToDate('')
    setSearchQuery('')
  }

  function handleRefresh() {
    void loadBookings(
      bookings.length > 0 ? 'refresh' : 'initial',
    )
  }

  const reassignCandidates = useMemo(() => {
    if (!reassignTarget) {
      return []
    }

    return getEligibleReassignTargets(
      reassignTarget,
      bookings,
    )
  }, [bookings, reassignTarget])

  async function handleConfirmCancel(
    reason: string,
  ) {
    if (!cancelTarget || actionLock.current) {
      return
    }

    actionLock.current = true
    setIsActionSubmitting(true)
    setModalError(null)
    setActionError(null)
    setActionSuccess(null)

    try {
      const updated =
        await adminBookingApi.cancelBooking(
          cancelTarget.id,
          { reason },
        )

      setBookings((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      )

      setActionSuccess(
        `Confirmed booking #${updated.id} was cancelled successfully.`,
      )
      setCancelTarget(null)
      void loadBookings('refresh')
    } catch (error) {
      setModalError(
        getAdminBookingErrorMessage(
          error,
          'Unable to cancel the booking. Refresh and try again.',
        ),
      )
      void loadBookings('refresh')
    } finally {
      actionLock.current = false
      setIsActionSubmitting(false)
    }
  }

  async function handleConfirmReassign(
    targetBookingId: number,
    reason: string,
    decisionNote: string,
  ) {
    if (!reassignTarget || actionLock.current) {
      return
    }

    actionLock.current = true
    setIsActionSubmitting(true)
    setModalError(null)
    setActionError(null)
    setActionSuccess(null)

    try {
      const result =
        await adminBookingApi.reassignBooking(
          reassignTarget.id,
          {
            target_booking_id: targetBookingId,
            reason,
            decision_note: decisionNote,
          },
        )

      setBookings((previous) =>
        previous.map((item) => {
          if (
            item.id === result.cancelled_booking.id
          ) {
            return result.cancelled_booking
          }
          if (
            item.id === result.approved_booking.id
          ) {
            return result.approved_booking
          }
          return item
        }),
      )

      setActionSuccess(
        `Booking #${result.cancelled_booking.id} was cancelled and booking #${result.approved_booking.id} was confirmed.`,
      )
      setReassignTarget(null)
      void loadBookings('refresh')
    } catch (error) {
      setModalError(
        getAdminBookingErrorMessage(
          error,
          'Unable to reassign the booking slot. Refresh and try again.',
        ),
      )
      void loadBookings('refresh')
    } finally {
      actionLock.current = false
      setIsActionSubmitting(false)
    }
  }

  return (
    <div className="user-page admin-page bookings-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>All Bookings & Requests</h1>

        <p>
          Review, filter, and inspect all meeting room
          booking records across teams.
        </p>
      </header>

      <section
        className="bookings-panel"
        aria-label="Booking records and filters"
      >
        <div className="bookings-toolbar">
          <div className="bookings-filter-grid">
            <label className="bookings-field">
              <span>Status</span>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target
                      .value as BookingStatusFilter,
                  )
                }
              >
                {statusOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="bookings-field">
              <span>Team</span>

              <select
                aria-label="Filter by team"
                value={teamFilter}
                onChange={(event) =>
                  setTeamFilter(
                    event.target.value,
                  )
                }
              >
                <option value="ALL">
                  All Teams
                </option>

                {teamOptions.map((team) => (
                  <option
                    key={team.id}
                    value={String(team.id)}
                  >
                    {team.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="bookings-field">
              <span>From Date</span>

              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(event) =>
                  setFromDate(event.target.value)
                }
              />
            </label>

            <label className="bookings-field">
              <span>To Date</span>

              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                onChange={(event) =>
                  setToDate(event.target.value)
                }
              />
            </label>

            <label className="bookings-field bookings-search-field">
              <span>Search Purpose</span>

              <div className="bookings-search-input-wrap">
                <Search
                  size={16}
                  aria-hidden="true"
                />

                <input
                  type="search"
                  aria-label="Search by meeting purpose"
                  placeholder="Search by meeting purpose..."
                  value={searchQuery}
                  onChange={(event) =>
                    setSearchQuery(
                      event.target.value,
                    )
                  }
                />
              </div>
            </label>
          </div>

          <div className="bookings-toolbar-actions">
            <div className="bookings-count-summary">
              {dateRangeError
                ? 'Invalid date range'
                : `Showing ${filteredBookings.length} of ${bookings.length} booking${bookings.length === 1 ? '' : 's'}`}
            </div>

            <div className="bookings-action-buttons">
              <button
                type="button"
                className="bookings-secondary-button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
              >
                <FilterX
                  size={16}
                  aria-hidden="true"
                />
                Clear Filters
              </button>

              <button
                type="button"
                className="bookings-primary-button"
                onClick={handleRefresh}
                disabled={
                  isLoading || isRefreshing
                }
              >
                <RefreshCw
                  size={16}
                  className={
                    isRefreshing
                      ? 'bookings-spin'
                      : undefined
                  }
                  aria-hidden="true"
                />
                {isRefreshing
                  ? 'Refreshing...'
                  : 'Refresh'}
              </button>
            </div>
          </div>

          {dateRangeError && (
            <div
              className="bookings-validation-banner"
              role="alert"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
              />
              <span>{dateRangeError}</span>
            </div>
          )}

          {actionSuccess && (
            <div
              className="bookings-feedback-banner is-success"
              role="status"
            >
              <CheckCircle2
                size={18}
                aria-hidden="true"
              />
              <span>{actionSuccess}</span>
            </div>
          )}

          {actionError && (
            <div
              className="bookings-validation-banner"
              role="alert"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
              />
              <span>{actionError}</span>
            </div>
          )}
        </div>

        {isLoading ? (
          <div
            className="bookings-state-box"
            role="status"
          >
            <LoaderCircle
              size={34}
              className="bookings-spin"
              aria-hidden="true"
            />
            <h2>Loading booking records...</h2>
            <p>
              Fetching all meeting room requests
              from the server.
            </p>
          </div>
        ) : errorMessage ? (
          <div
            className="bookings-state-box is-error"
            role="alert"
          >
            <AlertCircle
              size={34}
              aria-hidden="true"
            />
            <h2>Unable to load bookings</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="bookings-primary-button"
              onClick={() =>
                void loadBookings('initial')
              }
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Retry
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="bookings-state-box">
            <ClipboardList
              size={34}
              aria-hidden="true"
            />
            <h2>No bookings found</h2>
            <p>
              There are currently no meeting room
              bookings recorded in the system.
            </p>
          </div>
        ) : dateRangeError ? (
          <div className="bookings-state-box">
            <CalendarDays
              size={34}
              aria-hidden="true"
            />
            <h2>Adjust date range</h2>
            <p>
              Please ensure From Date is on or
              before To Date to view matching
              bookings.
            </p>
            <button
              type="button"
              className="bookings-secondary-button"
              onClick={handleClearFilters}
            >
              <FilterX
                size={16}
                aria-hidden="true"
              />
              Clear Filters
            </button>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bookings-state-box">
            <Search
              size={34}
              aria-hidden="true"
            />
            <h2>No matching bookings</h2>
            <p>
              No booking records match your
              selected filters or search query.
            </p>
            <button
              type="button"
              className="bookings-secondary-button"
              onClick={handleClearFilters}
            >
              <FilterX
                size={16}
                aria-hidden="true"
              />
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="bookings-table-wrapper">
            <table className="bookings-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Meeting Purpose</th>
                  <th>Requesting Team</th>
                  <th>Requester</th>
                  <th>Meeting Date</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="bookings-id-cell">
                      #{booking.id}
                    </td>

                    <td className="bookings-purpose-cell">
                      <strong>
                        {booking.purpose}
                      </strong>
                      {(booking.cumulative_extension_minutes > 0 ||
                        booking.rescheduled_count > 0 ||
                        booking.released_early ||
                        booking.pending_extension) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.25rem' }}>
                          {booking.cumulative_extension_minutes > 0 && (
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.45rem', borderRadius: '999px', background: '#dbeafe', color: '#1d4ed8' }}>
                              +{booking.cumulative_extension_minutes}m Ext
                            </span>
                          )}
                          {booking.rescheduled_count > 0 && (
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.45rem', borderRadius: '999px', background: '#fef3c7', color: '#92400e' }}>
                              Rescheduled
                            </span>
                          )}
                          {booking.released_early && (
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.45rem', borderRadius: '999px', background: '#e0f2fe', color: '#0369a1' }}>
                              Released Early
                            </span>
                          )}
                          {booking.pending_extension && (
                            <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '0.1rem 0.45rem', borderRadius: '999px', background: '#ede9fe', color: '#6d28d9' }}>
                              Pending +{booking.pending_extension.requested_minutes}m
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td>{booking.team_name}</td>

                    <td>
                      <div className="bookings-requester-cell">
                        <span>
                          {getRequesterName(
                            booking,
                          )}
                        </span>
                        <small>
                          @{booking.requester.username}
                        </small>
                      </div>
                    </td>

                    <td className="bookings-nowrap-cell">
                      {getMeetingDateLabel(booking)}
                    </td>

                    <td className="bookings-nowrap-cell">
                      {formatAdminTime(
                        booking.start_time,
                      )}
                    </td>

                    <td className="bookings-nowrap-cell">
                      {formatAdminTime(
                        booking.end_time,
                      )}
                    </td>

                    <td>
                      {(() => {
                        const displayStatus = getBookingDisplayStatus(booking)
                        const lifecycleNote = formatLifecycleTimeSummary(booking)
                        return (
                          <div>
                            <span
                              className={
                                'bookings-status-badge ' +
                                getLifecycleCalendarClass(displayStatus)
                              }
                            >
                              {getLifecycleStatusLabel(displayStatus)}
                            </span>
                            {lifecycleNote && (
                              <div className="lifecycle-meta-note" style={{ marginTop: 4 }}>
                                {lifecycleNote}
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </td>

                    <td>
                      <div className="bookings-row-actions">
                        <button
                          type="button"
                          className="bookings-view-button"
                          onClick={() =>
                            setSelectedBooking(
                              booking,
                            )
                          }
                        >
                          <Eye
                            size={15}
                            aria-hidden="true"
                          />
                          View Details
                        </button>

                        {(booking.status === 'APPROVED' ||
                          booking.status === 'CANCELLED' ||
                          booking.actual_start_time !== null) && (
                          <Link
                            to={`/admin/bookings/${booking.id}/notes`}
                            className="bookings-view-button"
                            style={{ textDecoration: 'none' }}
                          >
                            <FileText
                              size={15}
                              aria-hidden="true"
                            />
                            View Meeting Notes
                          </Link>
                        )}

                        {(() => {
                          const displayStatus = getBookingDisplayStatus(booking)
                          if (
                            displayStatus === 'IN_PROGRESS' ||
                            displayStatus === 'FINISHED' ||
                            displayStatus === 'EARLY_FINISHED'
                          ) {
                            return (
                              <button
                                type="button"
                                className="bookings-view-button"
                                onClick={() => setAttendanceTarget(booking)}
                              >
                                <UsersRound size={15} aria-hidden="true" />
                                Attendance
                              </button>
                            )
                          }
                          return null
                        })()}

                        {booking.status ===
                          'APPROVED' && (
                          <>
                            <button
                              type="button"
                              className="bookings-reassign-button"
                              onClick={() => {
                                setModalError(
                                  null,
                                )
                                setActionError(
                                  null,
                                )
                                setActionSuccess(
                                  null,
                                )
                                setReassignTarget(
                                  booking,
                                )
                              }}
                            >
                              <ArrowLeftRight
                                size={15}
                                aria-hidden="true"
                              />
                              Reassign Slot
                            </button>

                            {booking.status === 'APPROVED' &&
                              !booking.actual_start_time &&
                              !booking.actual_finish_time &&
                              !booking.released_early &&
                              Date.parse(booking.start_time) > nowMs && (
                                <button
                                  type="button"
                                  className="bookings-reassign-button"
                                  onClick={() => {
                                    setModalError(null)
                                    setActionError(null)
                                    setActionSuccess(null)
                                    setRescheduleModal({
                                      mode: 'direct',
                                      booking,
                                    })
                                  }}
                                >
                                  Reschedule Meeting
                                </button>
                              )}

                            <button
                              type="button"
                              className="bookings-cancel-button"
                              onClick={() => {
                                setModalError(
                                  null,
                                )
                                setActionError(
                                  null,
                                )
                                setActionSuccess(
                                  null,
                                )
                                setCancelTarget(
                                  booking,
                                )
                              }}
                            >
                              <Ban
                                size={15}
                                aria-hidden="true"
                              />
                              Cancel Booking
                            </button>
                          </>
                        )}
                        {booking.status === 'AWAITING_RESCHEDULE' && (
                          <button
                            type="button"
                            className="bookings-reassign-button"
                            onClick={() => {
                              setModalError(null)
                              setActionError(null)
                              setActionSuccess(null)
                              setRescheduleModal({
                                mode: 'assign',
                                booking,
                              })
                            }}
                          >
                            Assign New Slot
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedBooking && (
        <BookingDetailsDialog
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {cancelTarget && (
        <CancelBookingDialog
          booking={cancelTarget}
          isSubmitting={isActionSubmitting}
          error={modalError}
          onClose={() => {
            if (!isActionSubmitting) {
              setCancelTarget(null)
              setModalError(null)
            }
          }}
          onConfirm={handleConfirmCancel}
        />
      )}

      {reassignTarget && (
        <ReassignSlotDialog
          booking={reassignTarget}
          candidates={reassignCandidates}
          isSubmitting={isActionSubmitting}
          error={modalError}
          onClose={() => {
            if (!isActionSubmitting) {
              setReassignTarget(null)
              setModalError(null)
            }
          }}
          onConfirm={handleConfirmReassign}
        />
      )}

      {rescheduleModal && (
        <ConflictResolutionModal
          mode={rescheduleModal.mode}
          booking={rescheduleModal.booking}
          onClose={() => setRescheduleModal(null)}
          onCompleted={(msg) => {
            setRescheduleModal(null)
            setActionSuccess(msg)
            void loadBookings()
          }}
        />
      )}

      {attendanceTarget && (
        <AdminAttendanceDialog
          booking={attendanceTarget}
          onClose={() => setAttendanceTarget(null)}
        />
      )}
    </div>
  )
}
