import { useCallback, useEffect, useState } from 'react'
import { Download, RefreshCw, Save } from 'lucide-react'

import { adminAnalyticsApi } from '../../api/adminAnalytics'
import { getAdminBookingErrorMessage } from '../../api/adminBookings'
import { adminUsersApi } from '../../api/adminUsers'
import type {
  AnalyticsPreset,
  AnalyticsReport,
  EmailDeliveryStatusData,
  EmailSettingsData,
} from '../../types/analytics'
import type { AdminTeam } from '../../types/adminUser'
import '../../styles/admin-analytics.css'

const WEEKDAYS = [
  { value: 0, label: 'Mon' },
  { value: 1, label: 'Tue' },
  { value: 2, label: 'Wed' },
  { value: 3, label: 'Thu' },
  { value: 4, label: 'Fri' },
  { value: 5, label: 'Sat' },
  { value: 6, label: 'Sun' },
]

export default function AdminAnalyticsPage() {
  const [preset, setPreset] = useState<AnalyticsPreset>('this_month')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [teamId, setTeamId] = useState<number | null>(null)
  const [teams, setTeams] = useState<AdminTeam[]>([])

  const [report, setReport] = useState<AnalyticsReport | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<string | null>(null)

  const [openTime, setOpenTime] = useState('09:00')
  const [closeTime, setCloseTime] = useState('18:00')
  const [workingDays, setWorkingDays] = useState<number[]>([0, 1, 2, 3, 4])
  const [holidaysText, setHolidaysText] = useState('')
  const [policySaving, setPolicySaving] = useState(false)
  const [policyFeedback, setPolicyFeedback] = useState<string | null>(null)

  const [emailSettings, setEmailSettings] = useState<EmailSettingsData | null>(null)
  const [emailStatus, setEmailStatus] = useState<EmailDeliveryStatusData | null>(null)
  const [emailSaving, setEmailSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void adminUsersApi
      .getTeams(controller.signal)
      .then((res) => setTeams(res.teams))
      .catch(() => {})
    void adminAnalyticsApi
      .getEmailSettings(controller.signal)
      .then((s) => setEmailSettings(s))
      .catch(() => {})
    void adminAnalyticsApi
      .getEmailStatus(controller.signal)
      .then((st) => setEmailStatus(st))
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const loadReport = useCallback(
    async (signal?: AbortSignal) => {
      if (preset === 'custom' && (!startDate || !endDate)) {
        return
      }
      setIsLoading(true)
      setError(null)
      try {
        const data = await adminAnalyticsApi.getReport(
          { preset, startDate, endDate, teamId },
          signal,
        )
        setReport(data)
        const pol = data.utilization.policy
        if (pol.office_open_time) setOpenTime(pol.office_open_time)
        if (pol.office_close_time) setCloseTime(pol.office_close_time)
        if (pol.working_days.length > 0) setWorkingDays(pol.working_days)
        setHolidaysText(pol.holidays.join(', '))
      } catch (err) {
        if (!signal?.aborted) {
          setError(getAdminBookingErrorMessage(err, 'Unable to load analytics report.'))
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false)
        }
      }
    },
    [preset, startDate, endDate, teamId],
  )

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void loadReport(controller.signal)
    }, 0)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [loadReport])

  const handleExport = async (fmt: 'csv' | 'xlsx' | 'pdf') => {
    setExporting(fmt)
    setError(null)
    try {
      await adminAnalyticsApi.downloadExport({ preset, startDate, endDate, teamId }, fmt)
    } catch (err) {
      setError(getAdminBookingErrorMessage(err, `Failed to export ${fmt.toUpperCase()}.`))
    } finally {
      setExporting(null)
    }
  }

  const handleSavePolicy = async () => {
    setPolicySaving(true)
    setPolicyFeedback(null)
    setError(null)
    try {
      const holidays = holidaysText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      await adminAnalyticsApi.savePolicy({
        office_open_time: openTime,
        office_close_time: closeTime,
        working_days: workingDays,
        holidays,
      })
      setPolicyFeedback('Reporting operating hours saved.')
      await loadReport()
    } catch (err) {
      setError(getAdminBookingErrorMessage(err, 'Unable to save reporting policy.'))
    } finally {
      setPolicySaving(false)
    }
  }

  const toggleDay = (d: number) => {
    setWorkingDays((prev) =>
      prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d].sort(),
    )
  }

  const toggleReminderLead = async (mins: number) => {
    if (!emailSettings) return
    setEmailSaving(true)
    const nextLeads = emailSettings.lead_minutes.includes(mins)
      ? emailSettings.lead_minutes.filter((m) => m !== mins)
      : [...emailSettings.lead_minutes, mins]
    try {
      const updated = await adminAnalyticsApi.saveEmailSettings({ lead_minutes: nextLeads })
      setEmailSettings(updated)
    } finally {
      setEmailSaving(false)
    }
  }

  const s = report?.summary
  const u = report?.utilization
  const maxTeamTotal = Math.max(1, ...(report?.team_breakdown.map((t) => t.total_requests) ?? [1]))
  const maxPeak = Math.max(1, ...(report?.peak_hours.map((p) => p.booking_count) ?? [1]))
  const maxTrend = Math.max(1, ...(report?.daily_trends.map((d) => d.total) ?? [1]))

  return (
    <div className="analytics-page">
      <div className="analytics-header">
        <div>
          <h1>Analytics & Reports</h1>
          <p>
            Room usage, lifecycle metrics, priority overrides, and exportable reports (Asia/Dhaka).
          </p>
        </div>

        <div className="analytics-exports">
          <button
            type="button"
            className="pending-button is-secondary"
            disabled={isLoading || exporting !== null}
            onClick={() => void handleExport('csv')}
          >
            <Download size={15} aria-hidden="true" />
            {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            type="button"
            className="pending-button is-secondary"
            disabled={isLoading || exporting !== null}
            onClick={() => void handleExport('xlsx')}
          >
            <Download size={15} aria-hidden="true" />
            {exporting === 'xlsx' ? 'Exporting...' : 'Export XLSX'}
          </button>
          <button
            type="button"
            className="pending-button is-primary"
            disabled={isLoading || exporting !== null}
            onClick={() => void handleExport('pdf')}
          >
            <Download size={15} aria-hidden="true" />
            {exporting === 'pdf' ? 'Exporting...' : 'Export PDF'}
          </button>
        </div>
      </div>

      <section className="analytics-filter-card" aria-label="Report filters">
        <div className="analytics-filters">
          <div className="analytics-field">
            <label htmlFor="ana-preset">Date Range</label>
            <select
              id="ana-preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value as AnalyticsPreset)}
            >
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          {preset === 'custom' && (
            <>
              <div className="analytics-field">
                <label htmlFor="ana-start">Start Date</label>
                <input
                  id="ana-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="analytics-field">
                <label htmlFor="ana-end">End Date</label>
                <input
                  id="ana-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="analytics-field">
            <label htmlFor="ana-team">Team Filter</label>
            <select
              id="ana-team"
              value={teamId ?? ''}
              onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="pending-button is-secondary"
            onClick={() => void loadReport()}
            disabled={isLoading}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="analytics-notice">
          {error}
        </div>
      )}

      {isLoading && !report ? (
        <div className="analytics-kpi-grid" aria-busy="true" aria-label="Loading analytics">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="analytics-kpi-card ui-skeleton-block" style={{ height: 92 }} />
          ))}
        </div>
      ) : (
        report &&
        s &&
        u && (
          <>
            <section className="analytics-kpi-grid" aria-label="Analytics KPIs">
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Total Requests</span>
                <strong className="analytics-kpi-value">{s.total_booking_requests}</strong>
                <span className="analytics-kpi-sub">
                  {s.confirmed_bookings} confirmed · {s.pending_bookings} pending
                </span>
              </div>
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Cancelled / Rejected / Expired</span>
                <strong className="analytics-kpi-value">
                  {s.cancelled_bookings} / {s.rejected_bookings} / {s.expired_bookings}
                </strong>
                <span className="analytics-kpi-sub">
                  Cancellation rate: {s.cancellation_rate_pct}% · Awaiting: {s.awaiting_reschedule_bookings}
                </span>
              </div>
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Scheduled vs Actual Hours</span>
                <strong className="analytics-kpi-value">
                  {s.scheduled_reserved_hours}h /{' '}
                  {s.recorded_actual_hours !== null ? `${s.recorded_actual_hours}h` : 'N/A'}
                </strong>
                <span className="analytics-kpi-sub">
                  {s.bookings_with_actual_usage} recorded · {s.confirmed_missing_actual_data} missing actuals
                </span>
              </div>
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Room Utilization</span>
                <strong className="analytics-kpi-value">
                  {u.configured ? `${u.reserved_utilization_pct ?? 0}%` : 'Unconfigured'}
                </strong>
                <span className="analytics-kpi-sub">
                  {u.configured
                    ? `Actual: ${u.actual_utilization_pct !== null ? `${u.actual_utilization_pct}%` : 'N/A'} (${u.available_capacity_hours}h cap)`
                    : 'Configure operating hours below'}
                </span>
              </div>
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Reschedules & Overrides</span>
                <strong className="analytics-kpi-value">
                  {s.unique_rescheduled_bookings} unique ({s.reschedule_events} events)
                </strong>
                <span className="analytics-kpi-sub">
                  {s.priority_override_count} priority overrides · {s.conflict_shifted_count} shifted
                </span>
              </div>
              <div className="analytics-kpi-card">
                <span className="analytics-kpi-label">Extensions & Early Finish</span>
                <strong className="analytics-kpi-value">
                  {s.extension_count} ext ({s.extension_minutes}m)
                </strong>
                <span className="analytics-kpi-sub">
                  {s.early_finish_count} early finishes · {s.released_minutes}m released
                </span>
              </div>
            </section>

            <div className="analytics-charts-grid">
              <section className="analytics-panel">
                <h2>Status Distribution</h2>
                <div className="analytics-bar-list">
                  {report.status_distribution.map((item) => (
                    <div key={item.status} className="analytics-bar-row">
                      <span>{item.status}</span>
                      <div className="analytics-bar-track">
                        <div
                          className="analytics-bar-fill"
                          style={{
                            width: `${
                              s.total_booking_requests > 0
                                ? Math.round((item.count / s.total_booking_requests) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </section>

              {report.lifecycle_distribution && (
                <section className="analytics-panel">
                  <h2>Meeting Lifecycle Distribution</h2>
                  <div className="analytics-bar-list">
                    {report.lifecycle_distribution.map((item) => {
                      const confirmedTotal = Math.max(1, s.confirmed_bookings)
                      return (
                        <div key={item.status} className="analytics-bar-row">
                          <span>{item.status.replace('_', ' ')}</span>
                          <div className="analytics-bar-track">
                            <div
                              className="analytics-bar-fill"
                              style={{
                                width: `${Math.round((item.count / confirmedTotal) * 100)}%`,
                              }}
                            />
                          </div>
                          <strong>{item.count}</strong>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}

              <section className="analytics-panel">
                <h2>Team-Wise Bookings</h2>
                {report.team_breakdown.length === 0 ? (
                  <p>No team bookings in selected range.</p>
                ) : (
                  <div className="analytics-bar-list">
                    {report.team_breakdown.map((t) => (
                      <div key={t.team_id} className="analytics-bar-row">
                        <span>{t.team_name}</span>
                        <div className="analytics-bar-track">
                          <div
                            className="analytics-bar-fill"
                            style={{
                              width: `${Math.round((t.total_requests / maxTeamTotal) * 100)}%`,
                            }}
                          />
                        </div>
                        <strong>{t.total_requests}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="analytics-panel">
                <h2>Peak Meeting Hours (Dhaka)</h2>
                {report.peak_hours.length === 0 ? (
                  <p>No confirmed meetings in selected range.</p>
                ) : (
                  <div className="analytics-bar-list">
                    {report.peak_hours.map((p) => (
                      <div key={p.hour} className="analytics-bar-row">
                        <span>{p.label}</span>
                        <div className="analytics-bar-track">
                          <div
                            className="analytics-bar-fill"
                            style={{ width: `${Math.round((p.booking_count / maxPeak) * 100)}%` }}
                          />
                        </div>
                        <strong>{p.booking_count}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="analytics-panel">
                <h2>Booking Trends</h2>
                <svg
                  viewBox="0 0 320 90"
                  style={{ width: '100%', height: 110 }}
                  role="img"
                  aria-label="Daily booking trends"
                >
                  {report.daily_trends.slice(-31).map((d, idx, arr) => {
                    const barW = Math.max(4, Math.floor(300 / Math.max(1, arr.length)) - 2)
                    const x = 10 + idx * (barW + 2)
                    const h = Math.round((d.total / maxTrend) * 68)
                    return (
                      <rect
                        key={d.date}
                        x={x}
                        y={78 - h}
                        width={barW}
                        height={Math.max(2, h)}
                        rx={2}
                        fill="#d81b60"
                      >
                        <title>{`${d.date}: ${d.total} total (${d.confirmed} confirmed)`}</title>
                      </rect>
                    )
                  })}
                </svg>
              </section>
            </div>
          </>
        )
      )}

      <div className="analytics-two-col">
        <section className="analytics-panel">
          <h2>Office Operating Hours (Utilization Policy)</h2>
          {u && !u.configured && u.message && (
            <div className="analytics-notice">{u.message}</div>
          )}
          {policyFeedback && <div className="analytics-notice">{policyFeedback}</div>}

          <div className="analytics-filters" style={{ marginBottom: '0.75rem' }}>
            <div className="analytics-field">
              <label htmlFor="pol-open">Office Open (Dhaka)</label>
              <input
                id="pol-open"
                type="time"
                value={openTime}
                onChange={(e) => setOpenTime(e.target.value)}
              />
            </div>
            <div className="analytics-field">
              <label htmlFor="pol-close">Office Close (Dhaka)</label>
              <input
                id="pol-close"
                type="time"
                value={closeTime}
                onChange={(e) => setCloseTime(e.target.value)}
              />
            </div>
          </div>

          <div className="analytics-day-grid" style={{ marginBottom: '0.75rem' }}>
            {WEEKDAYS.map((wd) => (
              <label key={wd.value} className="analytics-day-chip">
                <input
                  type="checkbox"
                  checked={workingDays.includes(wd.value)}
                  onChange={() => toggleDay(wd.value)}
                />
                {wd.label}
              </label>
            ))}
          </div>

          <div className="analytics-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="pol-holidays">Excluded Holidays (YYYY-MM-DD, comma-separated)</label>
            <input
              id="pol-holidays"
              type="text"
              placeholder="2026-12-16, 2026-12-25"
              value={holidaysText}
              onChange={(e) => setHolidaysText(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="pending-button is-primary"
            disabled={policySaving}
            onClick={() => void handleSavePolicy()}
          >
            <Save size={15} aria-hidden="true" />
            {policySaving ? 'Saving...' : 'Save Reporting Policy'}
          </button>
        </section>

        <section className="analytics-panel">
          <h2>Email Reminders & Outbox Status</h2>
          {emailStatus && (
            <p style={{ fontSize: '0.88rem', margin: '0 0 0.75rem' }}>
              Total Jobs: <strong>{emailStatus.total_jobs}</strong> · Sent:{' '}
              <strong>{emailStatus.counts.SENT ?? 0}</strong> · Pending:{' '}
              <strong>{emailStatus.counts.PENDING ?? 0}</strong> · Failed:{' '}
              <strong>{emailStatus.counts.FAILED ?? 0}</strong> · Obsolete:{' '}
              <strong>{emailStatus.counts.OBSOLETE ?? 0}</strong>
            </p>
          )}
          {emailSettings && (
            <div className="analytics-day-grid">
              {emailSettings.allowed_lead_minutes.map((m) => (
                <label key={m} className="analytics-day-chip">
                  <input
                    type="checkbox"
                    disabled={emailSaving}
                    checked={emailSettings.lead_minutes.includes(m)}
                    onChange={() => void toggleReminderLead(m)}
                  />
                  {m === 1440 ? '24h before' : `${m}m before`}
                </label>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
