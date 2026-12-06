import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  FilterX,
  History,
  LoaderCircle,
  RefreshCw,
  Search,
  UserRound,
  X,
} from 'lucide-react'

import {
  adminAuditLogApi,
  getAuditLogErrorMessage,
} from '../../api/adminAuditLogs'
import { adminUsersApi } from '../../api/adminUsers'
import {
  formatAdminDate,
  formatAdminTime,
} from '../../utils/adminScheduleUtils'

import type {
  AdminAuditLog,
  AuditAction,
} from '../../types/auditLog'
import type { AdminUserRecord } from '../../types/adminUser'

import '../../styles/admin-audit-logs.css'

const PAGE_LIMIT = 15

const actionOptions: {
  value: AuditAction | 'ALL'
  label: string
}[] = [
  { value: 'ALL', label: 'All Actions' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REASSIGNED', label: 'Reassigned' },
  { value: 'STARTED', label: 'Meeting Started' },
  { value: 'FINISHED', label: 'Meeting Finished' },
  { value: 'EARLY_FINISHED', label: 'Finished Early' },
  { value: 'EXTENSION_REQUESTED', label: 'Extension Requested' },
  { value: 'EXTENSION_AUTO_APPROVED', label: 'Extension Auto-Approved' },
  { value: 'EXTENSION_ADMIN_APPROVED', label: 'Extension Admin-Approved' },
  { value: 'EXTENSION_REJECTED', label: 'Extension Rejected' },
  { value: 'EXTENSION_WITHDRAWN', label: 'Extension Withdrawn' },
  { value: 'RESCHEDULED', label: 'Rescheduled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'PENDING_RESCHEDULED', label: 'Pending Rescheduled' },
  { value: 'RESCHEDULE_REQUESTED', label: 'Reschedule Requested' },
  { value: 'RESCHEDULE_MODIFIED', label: 'Reschedule Modified' },
  { value: 'RESCHEDULE_WITHDRAWN', label: 'Reschedule Withdrawn' },
  { value: 'RESCHEDULE_APPROVED', label: 'Reschedule Approved' },
  { value: 'RESCHEDULE_REJECTED', label: 'Reschedule Rejected' },
  { value: 'ADMIN_DIRECT_RESCHEDULED', label: 'Admin Direct Rescheduled' },
  { value: 'PRIORITY_OVERRIDE', label: 'Priority Override' },
  { value: 'CONFLICT_SHIFTED', label: 'Conflict Shifted' },
  { value: 'CONFLICT_CANCELLED', label: 'Conflict Cancelled' },
  { value: 'CONFLICT_POSTPONED', label: 'Conflict Postponed' },
  { value: 'AWAITING_RESCHEDULE_ASSIGNED', label: 'Awaiting Reschedule Assigned' },
  { value: 'RESCHEDULE_SUPERSEDED', label: 'Reschedule Superseded' },
  { value: 'RESCHEDULE_EXPIRED', label: 'Reschedule Expired' },
]

function formatBookingStatusLabel(
  status: string,
): string {
  if (!status) {
    return '—'
  }
  return status === 'APPROVED' ? 'CONFIRMED' : status
}

function getActorDisplayName(
  actor: AdminAuditLog['actor'],
): string {
  if (!actor) {
    return 'Unavailable / Deleted user'
  }
  const full = [actor.first_name, actor.last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
  return full || `@${actor.username}`
}

interface AuditDetailsDialogProps {
  log: AdminAuditLog
  onClose: () => void
}

function AuditDetailsDialog({
  log,
  onClose,
}: AuditDetailsDialogProps) {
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
      className="audit-detail-dialog"
      aria-labelledby="audit-detail-title"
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
      <div className="audit-dialog-header">
        <div>
          <span className="audit-dialog-eyebrow">
            AUDIT RECORD #{log.id}
          </span>
          <h2 id="audit-detail-title">
            Booking #{log.booking_id}
            {log.booking_purpose
              ? ` · ${log.booking_purpose}`
              : ''}
          </h2>
        </div>

        <button
          type="button"
          className="audit-icon-button"
          aria-label="Close audit log details"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <span
        className={
          'audit-action-badge ' +
          `is-${log.action.toLowerCase()}`
        }
      >
        {log.action}
      </span>

      <div className="audit-detail-grid">
        <div className="audit-detail-item">
          <ClipboardList
            size={18}
            aria-hidden="true"
          />
          <div>
            <span>Booking Reference</span>
            <strong>#{log.booking_id}</strong>
            <small>
              {log.booking_purpose
                ? `${log.booking_purpose}${log.booking_team_name ? ` (${log.booking_team_name})` : ''}`
                : 'Booking details unavailable'}
            </small>
          </div>
        </div>

        <div className="audit-detail-item">
          <UserRound
            size={18}
            aria-hidden="true"
          />
          <div>
            <span>Administrator / Actor</span>
            <strong>
              {getActorDisplayName(log.actor)}
            </strong>
            <small>
              {log.actor
                ? `@${log.actor.username}`
                : 'Actor account no longer available'}
            </small>
          </div>
        </div>

        <div className="audit-detail-item">
          <History size={18} aria-hidden="true" />
          <div>
            <span>Status Transition</span>
            <strong className="audit-transition-inline">
              {formatBookingStatusLabel(
                log.previous_status,
              )}
              <ArrowRight
                size={14}
                aria-hidden="true"
              />
              {formatBookingStatusLabel(
                log.new_status,
              )}
            </strong>
          </div>
        </div>

        <div className="audit-detail-item">
          <CalendarDays
            size={18}
            aria-hidden="true"
          />
          <div>
            <span>Recorded At (Asia/Dhaka)</span>
            <strong>
              {formatAdminDate(log.created_at)}
            </strong>
            <small>
              {formatAdminTime(log.created_at)}
            </small>
          </div>
        </div>
      </div>

      {(log.previous_start_time ||
        log.updated_start_time ||
        log.original_start_time ||
        log.duration_delta_minutes !== null) && (
        <section className="audit-notes-card" style={{ marginBottom: '0.85rem' }}>
          <h3>Schedule Time-Change History (Asia/Dhaka)</h3>
          {log.previous_start_time && log.previous_end_time && (
            <p style={{ margin: '0.25rem 0' }}>
              <strong>Previous Slot:</strong>{' '}
              {formatAdminDate(log.previous_start_time)} ·{' '}
              {formatAdminTime(log.previous_start_time)} –{' '}
              {formatAdminTime(log.previous_end_time)}
            </p>
          )}
          {log.updated_start_time && log.updated_end_time && (
            <p style={{ margin: '0.25rem 0' }}>
              <strong>Updated Slot:</strong>{' '}
              {formatAdminDate(log.updated_start_time)} ·{' '}
              {formatAdminTime(log.updated_start_time)} –{' '}
              {formatAdminTime(log.updated_end_time)}
            </p>
          )}
          {log.original_start_time && log.original_end_time && (
            <p style={{ margin: '0.25rem 0' }}>
              <strong>Original Slot:</strong>{' '}
              {formatAdminDate(log.original_start_time)} ·{' '}
              {formatAdminTime(log.original_start_time)} –{' '}
              {formatAdminTime(log.original_end_time)}
            </p>
          )}
          {log.duration_delta_minutes !== null && (
            <p style={{ margin: '0.25rem 0' }}>
              <strong>Delta:</strong>{' '}
              {log.duration_delta_minutes > 0
                ? `+${log.duration_delta_minutes}m`
                : `${log.duration_delta_minutes}m`}
            </p>
          )}
        </section>
      )}

      <section className="audit-notes-card">
        <h3>Recorded Reason / Decision Note</h3>
        <p>
          {log.reason ||
            'No reason or decision note recorded.'}
        </p>
      </section>

      <div className="audit-dialog-actions">
        <button
          type="button"
          className="audit-secondary-button"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </dialog>
  )
}

export default function AdminAuditLogsPage() {
  const [auditLogs, setAuditLogs] = useState<
    AdminAuditLog[]
  >([])
  const [totalCount, setTotalCount] = useState(0)
  const [offset, setOffset] = useState(0)
  const [actors, setActors] = useState<
    AdminUserRecord[]
  >([])

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [actionFilter, setActionFilter] =
    useState<AuditAction | 'ALL'>('ALL')
  const [actorFilter, setActorFilter] =
    useState<string>('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] =
    useState('')

  const [selectedLog, setSelectedLog] =
    useState<AdminAuditLog | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setOffset(0)
    }, 250)

    return () => {
      window.clearTimeout(timer)
    }
  }, [searchInput])

  useEffect(() => {
    const controller = new AbortController()

    async function loadActors() {
      try {
        const usersData =
          await adminUsersApi.getUsers(
            controller.signal,
          )
        setActors(
          usersData.users.filter(
            (u) => u.role === 'ADMIN',
          ),
        )
      } catch {
        // Actor dropdown falls back cleanly to All Actors
      }
    }

    void loadActors()

    return () => {
      controller.abort()
    }
  }, [])

  const dateRangeError = useMemo(() => {
    if (fromDate && toDate && fromDate > toDate) {
      return 'From Date cannot be later than To Date.'
    }
    return null
  }, [fromDate, toDate])

  const loadAuditLogs = useCallback(
    async (
      mode: 'initial' | 'refresh' = 'initial',
      signal?: AbortSignal,
    ) => {
      if (dateRangeError) {
        setIsLoading(false)
        setIsRefreshing(false)
        return
      }

      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }
      setErrorMessage(null)

      try {
        const data =
          await adminAuditLogApi.getAuditLogs(
            {
              action: actionFilter,
              actor_id:
                actorFilter !== 'ALL'
                  ? Number(actorFilter)
                  : undefined,
              start_date: fromDate || undefined,
              end_date: toDate || undefined,
              search: debouncedSearch || undefined,
              limit: PAGE_LIMIT,
              offset,
            },
            signal,
          )

        setAuditLogs(data.audit_logs)
        setTotalCount(data.total_count)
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
          getAuditLogErrorMessage(
            error,
            'Unable to load audit logs.',
          ),
        )
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [
      actionFilter,
      actorFilter,
      dateRangeError,
      debouncedSearch,
      fromDate,
      offset,
      toDate,
    ],
  )

  useEffect(() => {
    if (dateRangeError) {
      return
    }

    const controller = new AbortController()

    async function fetchLogs() {
      try {
        const data =
          await adminAuditLogApi.getAuditLogs(
            {
              action: actionFilter,
              actor_id:
                actorFilter !== 'ALL'
                  ? Number(actorFilter)
                  : undefined,
              start_date: fromDate || undefined,
              end_date: toDate || undefined,
              search: debouncedSearch || undefined,
              limit: PAGE_LIMIT,
              offset,
            },
            controller.signal,
          )

        setAuditLogs(data.audit_logs)
        setTotalCount(data.total_count)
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
          getAuditLogErrorMessage(
            error,
            'Unable to load audit logs.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    }

    void fetchLogs()

    return () => {
      controller.abort()
    }
  }, [
    actionFilter,
    actorFilter,
    dateRangeError,
    debouncedSearch,
    fromDate,
    offset,
    toDate,
  ])

  const hasActiveFilters = Boolean(
    actionFilter !== 'ALL' ||
      actorFilter !== 'ALL' ||
      fromDate ||
      toDate ||
      searchInput.trim(),
  )

  function handleClearFilters() {
    setActionFilter('ALL')
    setActorFilter('ALL')
    setFromDate('')
    setToDate('')
    setSearchInput('')
    setDebouncedSearch('')
    setOffset(0)
  }

  const startIndex =
    totalCount === 0 ? 0 : offset + 1
  const endIndex = Math.min(
    offset + auditLogs.length,
    totalCount,
  )
  const hasPrevious = offset > 0
  const hasNext = offset + PAGE_LIMIT < totalCount

  return (
    <div className="user-page admin-page audit-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Audit Logs</h1>

        <p>
          Inspect persisted administrative booking
          decisions, cancellations, and transitions.
        </p>
      </header>

      <section
        className="audit-panel"
        aria-label="Audit logs and filters"
      >
        <div className="audit-toolbar">
          <div className="audit-filter-grid">
            <label className="audit-field">
              <span>Action</span>
              <select
                aria-label="Filter by action"
                value={actionFilter}
                onChange={(event) => {
                  setActionFilter(
                    event.target.value as
                      | AuditAction
                      | 'ALL',
                  )
                  setOffset(0)
                }}
              >
                {actionOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="audit-field">
              <span>Actor</span>
              <select
                aria-label="Filter by actor"
                value={actorFilter}
                onChange={(event) => {
                  setActorFilter(event.target.value)
                  setOffset(0)
                }}
              >
                <option value="ALL">
                  All Actors
                </option>
                {actors.map((actor) => (
                  <option
                    key={actor.id}
                    value={String(actor.id)}
                  >
                    @{actor.username}
                  </option>
                ))}
              </select>
            </label>

            <label className="audit-field">
              <span>From Date</span>
              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value)
                  setOffset(0)
                }}
              />
            </label>

            <label className="audit-field">
              <span>To Date</span>
              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value)
                  setOffset(0)
                }}
              />
            </label>

            <label className="audit-field audit-search-field">
              <span>Search</span>
              <div className="audit-search-input-wrap">
                <Search
                  size={16}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search audit logs"
                  placeholder="Purpose, actor, reason, or booking ID..."
                  value={searchInput}
                  onChange={(event) =>
                    setSearchInput(event.target.value)
                  }
                />
              </div>
            </label>
          </div>

          <div className="audit-toolbar-actions">
            <div className="audit-count-summary">
              {dateRangeError
                ? 'Invalid date range'
                : totalCount === 0
                  ? 'Showing 0 records'
                  : `Showing ${startIndex}–${endIndex} of ${totalCount} record${totalCount === 1 ? '' : 's'}`}
            </div>

            <div className="audit-action-buttons">
              <button
                type="button"
                className="audit-secondary-button"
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
                className="audit-primary-button"
                onClick={() =>
                  void loadAuditLogs(
                    auditLogs.length > 0
                      ? 'refresh'
                      : 'initial',
                  )
                }
                disabled={isLoading || isRefreshing}
              >
                <RefreshCw
                  size={16}
                  className={
                    isRefreshing
                      ? 'audit-spin'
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
              className="audit-validation-banner"
              role="alert"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
              />
              <span>{dateRangeError}</span>
            </div>
          )}
        </div>

        {isLoading ? (
          <div
            className="audit-state-box"
            role="status"
          >
            <LoaderCircle
              size={34}
              className="audit-spin"
              aria-hidden="true"
            />
            <h2>Loading audit logs...</h2>
            <p>
              Fetching persisted administrative
              history.
            </p>
          </div>
        ) : errorMessage ? (
          <div
            className="audit-state-box is-error"
            role="alert"
          >
            <AlertCircle
              size={34}
              aria-hidden="true"
            />
            <h2>Unable to load audit logs</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="audit-primary-button"
              onClick={() =>
                void loadAuditLogs('initial')
              }
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Retry
            </button>
          </div>
        ) : dateRangeError ? (
          <div className="audit-state-box">
            <CalendarDays
              size={34}
              aria-hidden="true"
            />
            <h2>Adjust date range</h2>
            <p>
              Please ensure From Date is on or
              before To Date.
            </p>
            <button
              type="button"
              className="audit-secondary-button"
              onClick={handleClearFilters}
            >
              <FilterX
                size={16}
                aria-hidden="true"
              />
              Clear Filters
            </button>
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="audit-state-box">
            <History size={34} aria-hidden="true" />
            <h2>No audit logs found</h2>
            <p>
              {hasActiveFilters
                ? 'No audit records match your current filters.'
                : 'No administrative booking actions have been recorded yet.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                className="audit-secondary-button"
                onClick={handleClearFilters}
              >
                <FilterX
                  size={16}
                  aria-hidden="true"
                />
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="audit-table-wrapper">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Audit ID</th>
                    <th>Booking</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Status Transition</th>
                    <th>Date & Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="audit-id-cell">
                        #{log.id}
                      </td>

                      <td className="audit-booking-cell">
                        <strong>
                          #{log.booking_id}
                          {log.booking_purpose
                            ? ` · ${log.booking_purpose}`
                            : ''}
                        </strong>
                        {log.booking_team_name && (
                          <small>
                            {log.booking_team_name}
                          </small>
                        )}
                      </td>

                      <td>
                        <span
                          className={
                            'audit-action-badge ' +
                            `is-${log.action.toLowerCase()}`
                          }
                        >
                          {log.action}
                        </span>
                      </td>

                      <td>
                        <div className="audit-actor-cell">
                          <span>
                            {getActorDisplayName(
                              log.actor,
                            )}
                          </span>
                          {log.actor && (
                            <small>
                              @{log.actor.username}
                            </small>
                          )}
                        </div>
                      </td>

                      <td className="audit-nowrap-cell">
                        <span className="audit-transition-inline">
                          {formatBookingStatusLabel(
                            log.previous_status,
                          )}
                          <ArrowRight
                            size={13}
                            aria-hidden="true"
                          />
                          {formatBookingStatusLabel(
                            log.new_status,
                          )}
                        </span>
                      </td>

                      <td className="audit-nowrap-cell">
                        <div>
                          {formatAdminDate(
                            log.created_at,
                          )}
                        </div>
                        <small className="audit-time-sub">
                          {formatAdminTime(
                            log.created_at,
                          )}
                        </small>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="audit-view-button"
                          onClick={() =>
                            setSelectedLog(log)
                          }
                        >
                          <Eye
                            size={15}
                            aria-hidden="true"
                          />
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="audit-pagination">
              <span>
                Page {Math.floor(offset / PAGE_LIMIT) + 1}{' '}
                of{' '}
                {Math.max(
                  1,
                  Math.ceil(totalCount / PAGE_LIMIT),
                )}
              </span>

              <div className="audit-pagination-buttons">
                <button
                  type="button"
                  className="audit-secondary-button"
                  disabled={!hasPrevious || isLoading}
                  onClick={() =>
                    setOffset((prev) =>
                      Math.max(0, prev - PAGE_LIMIT),
                    )
                  }
                >
                  <ChevronLeft
                    size={16}
                    aria-hidden="true"
                  />
                  Previous
                </button>

                <button
                  type="button"
                  className="audit-secondary-button"
                  disabled={!hasNext || isLoading}
                  onClick={() =>
                    setOffset(
                      (prev) => prev + PAGE_LIMIT,
                    )
                  }
                >
                  Next
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {selectedLog && (
        <AuditDetailsDialog
          log={selectedLog}
          onClose={() => setSelectedLog(null)}
        />
      )}
    </div>
  )
}
