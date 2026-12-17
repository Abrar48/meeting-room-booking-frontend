import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Eye,
  LoaderCircle,
  RefreshCw,
  UsersRound,
  X,
  XCircle,
} from 'lucide-react'

import { adminUsersApi } from '../../api/adminUsers'
import {
  getRegistrationErrorMessage,
  registrationApi,
} from '../../api/registration'
import type {
  AdminRegistrationAuditLog,
  AdminRegistrationCounts,
  AdminRegistrationRequest,
  RegistrationStatus,
  RegistrationTeam,
} from '../../types/registration'

import '../../styles/admin-registrations.css'

const dhakaDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

function formatDhakaTimestamp(value: string | null): string {
  if (!value) {
    return '—'
  }
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) {
    return '—'
  }
  return dhakaDateTimeFormatter.format(new Date(parsed))
}

function statusBadgeClass(status: RegistrationStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'reg-badge is-approved'
    case 'REJECTED':
      return 'reg-badge is-rejected'
    default:
      return 'reg-badge is-pending'
  }
}

export default function AdminRegistrationRequestsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [statusFilter, setStatusFilter] = useState<
    RegistrationStatus | 'ALL'
  >('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [teamFilter, setTeamFilter] = useState<number | ''>('')

  const [teams, setTeams] = useState<RegistrationTeam[]>([])
  const [requests, setRequests] = useState<
    AdminRegistrationRequest[]
  >([])
  const [counts, setCounts] = useState<AdminRegistrationCounts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionBanner, setActionBanner] = useState<string | null>(
    null,
  )

  const [detailTarget, setDetailTarget] =
    useState<AdminRegistrationRequest | null>(null)
  const [detailAuditLogs, setDetailAuditLogs] = useState<
    AdminRegistrationAuditLog[]
  >([])
  const [detailLoading, setDetailLoading] = useState(false)

  const [approveTarget, setApproveTarget] =
    useState<AdminRegistrationRequest | null>(null)
  const [approveTeamId, setApproveTeamId] = useState<number>(0)
  const [approveNote, setApproveNote] = useState('')
  const [approveError, setApproveError] = useState<string | null>(
    null,
  )

  const [rejectTarget, setRejectTarget] =
    useState<AdminRegistrationRequest | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState<string | null>(
    null,
  )

  const [submittingDecision, setSubmittingDecision] = useState(false)

  const fetchRequests = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      setError(null)
      try {
        const data = await registrationApi.adminListRequests(
          {
            status: statusFilter,
            search: searchQuery,
            team_id: teamFilter,
          },
          signal,
        )
        setRequests(data.requests)
        setCounts(data.counts)
      } catch (err) {
        if (signal?.aborted) {
          return
        }
        setError(
          getRegistrationErrorMessage(
            err,
            'Unable to load registration requests.',
          ),
        )
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    [statusFilter, searchQuery, teamFilter],
  )

  useEffect(() => {
    const controller = new AbortController()
    void registrationApi
      .adminListRequests(
        {
          status: statusFilter,
          search: searchQuery,
          team_id: teamFilter,
        },
        controller.signal,
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setRequests(data.requests)
          setCounts(data.counts)
          setError(null)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            getRegistrationErrorMessage(
              err,
              'Unable to load registration requests.',
            ),
          )
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [statusFilter, searchQuery, teamFilter])

  useEffect(() => {
    const controller = new AbortController()
    void adminUsersApi
      .getTeams(controller.signal)
      .then((res) => setTeams(res.teams))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const openDetails = useCallback(
    async (reqItem: AdminRegistrationRequest) => {
      setDetailTarget(reqItem)
      setDetailAuditLogs([])
      setDetailLoading(true)
      try {
        const detail = await registrationApi.adminGetRequest(
          reqItem.id,
        )
        setDetailTarget(detail.request)
        setDetailAuditLogs(detail.audit_logs)
      } catch {
        // Keep summary details visible even if audit log fetch fails
      } finally {
        setDetailLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    const rawId = searchParams.get('request')
    if (!rawId) {
      return
    }
    const parsedId = Number(rawId)
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      return
    }
    const controller = new AbortController()
    void registrationApi
      .adminGetRequest(parsedId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setDetailTarget(detail.request)
          setDetailAuditLogs(detail.audit_logs)
          setDetailLoading(false)
          setSearchParams({}, { replace: true })
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [searchParams, setSearchParams])

  function openApproveModal(reqItem: AdminRegistrationRequest) {
    setApproveTarget(reqItem)
    setApproveTeamId(reqItem.requested_team_id)
    setApproveNote('')
    setApproveError(null)
  }

  function openRejectModal(reqItem: AdminRegistrationRequest) {
    setRejectTarget(reqItem)
    setRejectReason('')
    setRejectError(null)
  }

  async function handleConfirmApprove() {
    if (!approveTarget || submittingDecision) {
      return
    }
    setSubmittingDecision(true)
    setApproveError(null)
    try {
      const updated = await registrationApi.adminApproveRequest(
        approveTarget.id,
        {
          team_id: approveTeamId || approveTarget.requested_team_id,
          decision_note: approveNote.trim(),
        },
      )
      setApproveTarget(null)
      setActionBanner(
        `Approved @${updated.username} for team "${updated.approved_team_name ?? updated.requested_team_name}".`,
      )
      await fetchRequests()
    } catch (err) {
      setApproveError(
        getRegistrationErrorMessage(
          err,
          'Unable to approve registration request.',
        ),
      )
    } finally {
      setSubmittingDecision(false)
    }
  }

  async function handleConfirmReject() {
    if (!rejectTarget || submittingDecision) {
      return
    }
    setSubmittingDecision(true)
    setRejectError(null)
    try {
      const updated = await registrationApi.adminRejectRequest(
        rejectTarget.id,
        {
          decision_note: rejectReason.trim(),
        },
      )
      setRejectTarget(null)
      setActionBanner(
        `Rejected registration request for @${updated.username}.`,
      )
      await fetchRequests()
    } catch (err) {
      setRejectError(
        getRegistrationErrorMessage(
          err,
          'Unable to reject registration request.',
        ),
      )
    } finally {
      setSubmittingDecision(false)
    }
  }

  return (
    <div className="reg-admin-page">
      <div className="reg-admin-header">
        <div>
          <h1 className="reg-admin-title">Registration Requests</h1>
          <p className="reg-admin-subtitle">
            Review employee self-registration requests, verify team
            assignments, and approve or reject workspace access.
          </p>
        </div>

        <button
          type="button"
          className="reg-btn reg-btn-secondary"
          onClick={() => void fetchRequests()}
          disabled={loading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {actionBanner && (
        <div
          className="login-security-note"
          role="status"
          style={{
            justifyContent: 'space-between',
            background: '#ecfdf5',
            borderColor: '#a7f3d0',
            color: '#065f46',
            padding: '10px 14px',
            borderRadius: '10px',
          }}
        >
          <span>{actionBanner}</span>
          <button
            type="button"
            className="reg-btn reg-btn-secondary"
            onClick={() => setActionBanner(null)}
            aria-label="Dismiss status message"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="reg-stats-grid">
        <div className="reg-stat-card">
          <div>
            <div className="reg-stat-label">Pending</div>
            <div className="reg-stat-value">{counts.pending}</div>
          </div>
          <span className="reg-stat-icon is-pending" aria-hidden="true">
            <Clock3 size={20} />
          </span>
        </div>

        <div className="reg-stat-card">
          <div>
            <div className="reg-stat-label">Approved</div>
            <div className="reg-stat-value">{counts.approved}</div>
          </div>
          <span className="reg-stat-icon is-approved" aria-hidden="true">
            <CheckCircle2 size={20} />
          </span>
        </div>

        <div className="reg-stat-card">
          <div>
            <div className="reg-stat-label">Rejected</div>
            <div className="reg-stat-value">{counts.rejected}</div>
          </div>
          <span className="reg-stat-icon is-rejected" aria-hidden="true">
            <XCircle size={20} />
          </span>
        </div>

        <div className="reg-stat-card">
          <div>
            <div className="reg-stat-label">Total Requests</div>
            <div className="reg-stat-value">{counts.total}</div>
          </div>
          <span className="reg-stat-icon is-total" aria-hidden="true">
            <UsersRound size={20} />
          </span>
        </div>
      </div>

      <div className="reg-filters-bar">
        <div className="reg-status-tabs" role="tablist">
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                className={`reg-tab-btn ${
                  statusFilter === tab ? 'is-active' : ''
                }`}
                onClick={() => setStatusFilter(tab)}
              >
                {tab === 'ALL'
                  ? 'All'
                  : tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ),
          )}
        </div>

        <div className="reg-search-group">
          <input
            type="search"
            className="reg-input"
            placeholder="Search name, username, or email..."
            aria-label="Search registration requests"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <select
            className="reg-select"
            aria-label="Filter by team"
            value={teamFilter === '' ? '' : String(teamFilter)}
            onChange={(e) =>
              setTeamFilter(
                e.target.value ? Number(e.target.value) : '',
              )
            }
          >
            <option value="">All Teams</option>
            {teams.map((team) => (
              <option key={team.id} value={String(team.id)}>
                {team.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="reg-table-card" role="alert">
          <div className="reg-empty-state">
            <AlertCircle
              size={22}
              style={{ color: '#dc2626', marginBottom: 8 }}
              aria-hidden="true"
            />
            <p>{error}</p>
            <button
              type="button"
              className="reg-btn reg-btn-secondary"
              onClick={() => void fetchRequests()}
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {!error && (
        <div className="reg-table-card">
          {loading ? (
            <div className="reg-empty-state">
              <LoaderCircle
                size={24}
                className="login-spinner"
                aria-hidden="true"
              />
              <p>Loading registration requests...</p>
            </div>
          ) : requests.length === 0 ? (
            <div className="reg-empty-state">
              <p>No registration requests match the current filters.</p>
            </div>
          ) : (
            <div className="reg-table-wrap">
              <table className="reg-table">
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Email</th>
                    <th>Requested Team</th>
                    <th>Approved Team</th>
                    <th>Submitted</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="reg-applicant-name">
                          {item.full_name}
                        </div>
                        <div className="reg-applicant-sub">
                          @{item.username}
                        </div>
                      </td>
                      <td>{item.email}</td>
                      <td>{item.requested_team_name}</td>
                      <td>{item.approved_team_name ?? '—'}</td>
                      <td>{formatDhakaTimestamp(item.submitted_at)}</td>
                      <td>
                        <span className={statusBadgeClass(item.status)}>
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div className="reg-actions-cell">
                          <button
                            type="button"
                            className="reg-btn reg-btn-secondary"
                            onClick={() => void openDetails(item)}
                          >
                            <Eye size={14} aria-hidden="true" />
                            View Details
                          </button>
                          {item.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                className="reg-btn reg-btn-approve"
                                onClick={() => openApproveModal(item)}
                              >
                                <CheckCircle2
                                  size={14}
                                  aria-hidden="true"
                                />
                                Approve
                              </button>
                              <button
                                type="button"
                                className="reg-btn reg-btn-reject"
                                onClick={() => openRejectModal(item)}
                              >
                                <XCircle size={14} aria-hidden="true" />
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {detailTarget && (
        <div
          className="reg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-detail-title"
        >
          <div className="reg-modal">
            <div className="reg-modal-header">
              <h2 id="reg-detail-title" className="reg-modal-title">
                Registration Request Details
              </h2>
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                onClick={() => setDetailTarget(null)}
                aria-label="Close details dialog"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="reg-detail-grid">
              <div className="reg-detail-item">
                <span>Full Name</span>
                <strong>{detailTarget.full_name}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Username</span>
                <strong>@{detailTarget.username}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Email</span>
                <strong>{detailTarget.email}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Status</span>
                <strong>{detailTarget.status}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Requested Team</span>
                <strong>{detailTarget.requested_team_name}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Approved Team</span>
                <strong>
                  {detailTarget.approved_team_name ?? '—'}
                </strong>
              </div>
              <div className="reg-detail-item">
                <span>Submitted At</span>
                <strong>
                  {formatDhakaTimestamp(detailTarget.submitted_at)}
                </strong>
              </div>
              <div className="reg-detail-item">
                <span>Reviewed By</span>
                <strong>
                  {detailTarget.reviewed_by_username
                    ? `@${detailTarget.reviewed_by_username}`
                    : '—'}
                </strong>
              </div>
              {detailTarget.decision_note && (
                <div
                  className="reg-detail-item"
                  style={{ gridColumn: '1 / -1' }}
                >
                  <span>Decision Note</span>
                  <strong>{detailTarget.decision_note}</strong>
                </div>
              )}
            </div>

            <div>
              <h3
                style={{
                  margin: '0 0 8px',
                  fontSize: '0.9rem',
                  color: '#0f172a',
                }}
              >
                Audit History
              </h3>
              {detailLoading ? (
                <p style={{ fontSize: '0.84rem', color: '#64748b' }}>
                  Loading audit history...
                </p>
              ) : detailAuditLogs.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: '#64748b' }}>
                  No audit records available.
                </p>
              ) : (
                <div className="reg-audit-list">
                  {detailAuditLogs.map((log) => (
                    <div key={log.id} className="reg-audit-item">
                      <strong>{log.action}</strong> ·{' '}
                      {formatDhakaTimestamp(log.created_at)}
                      {log.actor_username && (
                        <span> · by @{log.actor_username}</span>
                      )}
                      {log.reason && (
                        <div style={{ color: '#475569', marginTop: 3 }}>
                          {log.reason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="reg-modal-actions">
              {detailTarget.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    className="reg-btn reg-btn-approve"
                    onClick={() => {
                      const target = detailTarget
                      setDetailTarget(null)
                      openApproveModal(target)
                    }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="reg-btn reg-btn-reject"
                    onClick={() => {
                      const target = detailTarget
                      setDetailTarget(null)
                      openRejectModal(target)
                    }}
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                onClick={() => setDetailTarget(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {approveTarget && (
        <div
          className="reg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-approve-title"
        >
          <div className="reg-modal">
            <div className="reg-modal-header">
              <h2 id="reg-approve-title" className="reg-modal-title">
                Approve Registration
              </h2>
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                onClick={() => setApproveTarget(null)}
                aria-label="Close approval modal"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="reg-detail-grid">
              <div className="reg-detail-item">
                <span>Applicant</span>
                <strong>{approveTarget.full_name}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Username</span>
                <strong>@{approveTarget.username}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Email</span>
                <strong>{approveTarget.email}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Requested Team</span>
                <strong>{approveTarget.requested_team_name}</strong>
              </div>
            </div>

            {approveError && (
              <p className="login-field-error" role="alert">
                {approveError}
              </p>
            )}

            <div className="reg-modal-field">
              <label htmlFor="approve-team-select">
                Assigned Team (Confirm or Correct)
              </label>
              <select
                id="approve-team-select"
                className="reg-select"
                value={String(approveTeamId)}
                onChange={(e) =>
                  setApproveTeamId(Number(e.target.value))
                }
              >
                {teams.map((team) => (
                  <option key={team.id} value={String(team.id)}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="reg-modal-field">
              <label htmlFor="approve-note-input">
                Decision Note (Optional)
              </label>
              <textarea
                id="approve-note-input"
                className="reg-textarea"
                placeholder="Optional welcome or team assignment note..."
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
              />
            </div>

            <div className="reg-modal-actions">
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                disabled={submittingDecision}
                onClick={() => setApproveTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="reg-btn reg-btn-approve"
                disabled={submittingDecision}
                onClick={() => void handleConfirmApprove()}
              >
                {submittingDecision
                  ? 'Approving...'
                  : 'Confirm Approval'}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          className="reg-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-reject-title"
        >
          <div className="reg-modal">
            <div className="reg-modal-header">
              <h2 id="reg-reject-title" className="reg-modal-title">
                Reject Registration
              </h2>
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                onClick={() => setRejectTarget(null)}
                aria-label="Close rejection modal"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="reg-detail-grid">
              <div className="reg-detail-item">
                <span>Applicant</span>
                <strong>{rejectTarget.full_name}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Username</span>
                <strong>@{rejectTarget.username}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Email</span>
                <strong>{rejectTarget.email}</strong>
              </div>
              <div className="reg-detail-item">
                <span>Requested Team</span>
                <strong>{rejectTarget.requested_team_name}</strong>
              </div>
            </div>

            {rejectError && (
              <p className="login-field-error" role="alert">
                {rejectError}
              </p>
            )}

            <div className="reg-modal-field">
              <label htmlFor="reject-reason-input">
                Rejection Reason (Optional)
              </label>
              <textarea
                id="reject-reason-input"
                className="reg-textarea"
                placeholder="Optional reason for rejecting this registration..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>

            <div className="reg-modal-actions">
              <button
                type="button"
                className="reg-btn reg-btn-secondary"
                disabled={submittingDecision}
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="reg-btn reg-btn-reject"
                disabled={submittingDecision}
                onClick={() => void handleConfirmReject()}
              >
                {submittingDecision
                  ? 'Rejecting...'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
