import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import {
  meetingSummariesApi,
  parseSummaryError,
} from '../../api/meetingSummaries'
import type {
  MeetingSummaryPayloadData,
  MeetingSummarySection,
} from '../../types/meetingSummary'
import {
  formatAdminDate,
  formatAdminTime,
} from '../../utils/adminScheduleUtils'

import '../../styles/admin-meeting-summary.css'

const MAX_RECONCILE_POLLS = 6
const RECONCILE_POLL_INTERVAL_MS = 5000

type SummaryLanguage = 'english' | 'bengali'

interface AdminMeetingSummaryProps {
  bookingId: number
}

function getSectionLabels(lang: SummaryLanguage) {
  if (lang === 'bengali') {
    return {
      overview: 'সংক্ষিপ্ত বিবরণ (Overview)',
      keyDecisions: 'গুরুত্বপূর্ণ সিদ্ধান্ত (Key Decisions)',
      actionItems: 'করণীয় কাজ (Action Items)',
      colId: 'আইডি',
      colTask: 'কাজ',
      colOwner: 'দায়িত্বপ্রাপ্ত',
      colDeadline: 'সময়সীমা',
      unresolvedIssues: 'অমীমাংসিত বিষয় (Unresolved Issues)',
      nextMeeting: 'পরবর্তী সভা (Next Meeting)',
      conflicts: 'পর্যালোচনার প্রয়োজনীয় বিরোধপূর্ণ তথ্য',
      emptyList: 'উল্লেখ নেই',
      emptyActions: 'কোনো করণীয় কাজ উল্লেখ নেই।',
    }
  }
  return {
    overview: 'Overview',
    keyDecisions: 'Key Decisions',
    actionItems: 'Action Items',
    colId: 'ID',
    colTask: 'Task',
    colOwner: 'Owner',
    colDeadline: 'Deadline',
    unresolvedIssues: 'Unresolved Issues',
    nextMeeting: 'Next Meeting',
    conflicts: 'Conflicts Needing Review',
    emptyList: 'None specified.',
    emptyActions: 'No action items specified.',
  }
}

export function AdminMeetingSummary({ bookingId }: AdminMeetingSummaryProps) {
  const [data, setData] = useState<MeetingSummaryPayloadData | null>(null)
  const [language, setLanguage] = useState<SummaryLanguage>('english')
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isCheckingStatus, setIsCheckingStatus] = useState(false)
  const [isPolling, setIsPolling] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)

  const requestSeqRef = useRef(0)
  const activeAbortRef = useRef<AbortController | null>(null)
  const generateInFlightRef = useRef(false)
  const pollTimerRef = useRef<number | null>(null)
  const pollCountRef = useRef(0)
  const isMountedRef = useRef(true)

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
    pollCountRef.current = 0
    if (isMountedRef.current) {
      setIsPolling(false)
    }
  }, [])

  const fetchStatus = useCallback(
    async (mode: 'initial' | 'manual' | 'poll' = 'manual') => {
      if (mode === 'initial') {
        setIsLoading(true)
        setLoadError(null)
      } else if (mode === 'manual') {
        setIsCheckingStatus(true)
        setLoadError(null)
      }

      activeAbortRef.current?.abort()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq

      try {
        const res = await meetingSummariesApi.getBookingSummary(
          bookingId,
          controller.signal,
        )
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return null
        }
        setAccessDenied(false)
        setData(res)
        setLoadError(null)
        if (res.status !== 'GENERATING') {
          stopPolling()
          if (res.status === 'COMPLETED' && mode === 'manual') {
            setActionError(null)
          }
        }
        return res
      } catch (err: unknown) {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return null
        }
        const parsed = parseSummaryError(
          err,
          'Unable to load AI meeting summary status.',
        )
        if (parsed.status === 401 || parsed.status === 403) {
          requestSeqRef.current += 1
          stopPolling()
          setData(null)
          setActionError(null)
          setAccessDenied(parsed.status === 403)
          setLoadError(parsed.message)
          return null
        }
        if (mode === 'initial' || mode === 'manual') {
          setLoadError(parsed.message)
        }
        return null
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsCheckingStatus(false)
        }
      }
    },
    [bookingId, stopPolling],
  )

  const startBoundedPolling = useCallback(() => {
    stopPolling()
    setIsPolling(true)

    const tick = () => {
      if (!isMountedRef.current) return
      if (pollCountRef.current >= MAX_RECONCILE_POLLS) {
        stopPolling()
        return
      }
      pollCountRef.current += 1
      void fetchStatus('poll').then((res) => {
        if (!isMountedRef.current) return
        if (res && res.status !== 'GENERATING') {
          stopPolling()
          return
        }
        if (pollCountRef.current < MAX_RECONCILE_POLLS) {
          pollTimerRef.current = window.setTimeout(
            tick,
            RECONCILE_POLL_INTERVAL_MS,
          )
        } else {
          stopPolling()
        }
      })
    }

    pollTimerRef.current = window.setTimeout(tick, RECONCILE_POLL_INTERVAL_MS)
  }, [fetchStatus, stopPolling])

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    void meetingSummariesApi
      .getBookingSummary(bookingId, controller.signal)
      .then((res) => {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }
        setData(res)
        setLoadError(null)
        if (res.status === 'GENERATING') {
          startBoundedPolling()
        }
      })
      .catch((err: unknown) => {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }
        const parsed = parseSummaryError(
          err,
          'Unable to load AI meeting summary status.',
        )
        if (parsed.status === 401 || parsed.status === 403) {
          requestSeqRef.current += 1
          setData(null)
          setAccessDenied(parsed.status === 403)
        }
        setLoadError(parsed.message)
      })
      .finally(() => {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
        }
      })

    return () => {
      isMountedRef.current = false
      stopPolling()
      controller.abort()
      activeAbortRef.current?.abort()
    }
  }, [bookingId, startBoundedPolling, stopPolling])

  const handleGenerate = async () => {
    if (generateInFlightRef.current || isGenerating || accessDenied) return
    if (!data?.eligibility.eligible) return
    if (data.status === 'GENERATING') return

    generateInFlightRef.current = true
    setIsGenerating(true)
    setActionError(null)
    setLoadError(null)
    stopPolling()

    activeAbortRef.current?.abort()
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    try {
      const res = await meetingSummariesApi.generateBookingSummary(
        bookingId,
        controller.signal,
      )
      if (
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestSeqRef.current !== seq
      ) {
        return
      }
      setData(res)
      setActionError(null)
    } catch (err: unknown) {
      if (
        !isMountedRef.current ||
        controller.signal.aborted ||
        requestSeqRef.current !== seq
      ) {
        return
      }
      const parsed = parseSummaryError(
        err,
        'Unable to generate AI meeting summary.',
      )
      if (parsed.status === 401 || parsed.status === 403) {
        requestSeqRef.current += 1
        stopPolling()
        setData(null)
        setAccessDenied(parsed.status === 403)
        setActionError(parsed.message)
        return
      }
      setActionError(parsed.message)
      // Reconcile via read-only GET ONLY on ambiguous failures or active generation
      // (NEVER auto-retry POST, and never clear explicit 422/429/503 error banners!)
      if (parsed.isAmbiguous || parsed.errorCode === 'GENERATION_IN_PROGRESS') {
        const reconciled = await fetchStatus('poll')
        if (
          reconciled?.status === 'COMPLETED' &&
          !reconciled.is_stale &&
          parsed.isAmbiguous
        ) {
          setActionError(null)
        } else if (reconciled?.status === 'GENERATING') {
          startBoundedPolling()
        }
      }
    } finally {
      generateInFlightRef.current = false
      if (isMountedRef.current) {
        setIsGenerating(false)
      }
    }
  }

  const activeSection: MeetingSummarySection | null = data?.summary
    ? data.summary[language]
    : null
  const labels = getSectionLabels(language)
  const canTriggerGenerate = Boolean(
    data?.eligibility.eligible &&
      !accessDenied &&
      !isGenerating &&
      data.status !== 'GENERATING' &&
      (!data.has_summary || data.is_stale),
  )

  const renderStatusBadge = () => {
    if (!data) return null
    if (isGenerating || data.status === 'GENERATING') {
      return (
        <span className="ams-badge is-generating" role="status">
          <LoaderCircle size={12} className="amn-spin" aria-hidden="true" />
          Generating Summary
        </span>
      )
    }
    if (data.has_summary && data.is_stale) {
      return <span className="ams-badge is-stale">Outdated / Stale</span>
    }
    if (data.has_summary && data.status === 'COMPLETED') {
      return (
        <span className="ams-badge is-current">
          <CheckCircle2 size={12} aria-hidden="true" />
          Current Summary
        </span>
      )
    }
    if (data.status === 'FAILED') {
      return <span className="ams-badge is-failed">Last Attempt Failed</span>
    }
    return <span className="ams-badge is-neutral">Not Generated</span>
  }

  return (
    <section className="ams-card" aria-label="AI Meeting Summary">
      <div className="ams-header">
        <div>
          <span className="ams-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            AI Meeting Summary
          </span>
          <h2 className="ams-title">Bilingual Structured Summary</h2>
        </div>

        <div className="ams-badges">
          {data?.has_summary && (
            <span className="ams-badge is-ai">AI-Generated</span>
          )}
          {renderStatusBadge()}
        </div>
      </div>

      <div className="ams-disclosure">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          Generating a summary sends authorized non-empty member notes to the
          configured external AI provider (Groq). AI-generated summaries may
          contain errors and require human review before use as official
          meeting minutes.
        </span>
      </div>

      {isLoading ? (
        <div className="ams-banner is-info" role="status">
          <span className="ams-banner-msg">
            <LoaderCircle size={16} className="amn-spin" aria-hidden="true" />
            Loading AI summary status...
          </span>
        </div>
      ) : loadError && !data ? (
        <div className="ams-banner is-error" role="alert">
          <span className="ams-banner-msg">
            <AlertCircle size={16} aria-hidden="true" />
            {loadError}
          </span>
          {!accessDenied && (
            <button
              type="button"
              className="amn-btn amn-btn--secondary"
              disabled={isCheckingStatus}
              onClick={() => void fetchStatus('manual')}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      ) : null}

      {actionError && (
        <div className="ams-banner is-error" role="alert">
          <span className="ams-banner-msg">
            <AlertCircle size={16} aria-hidden="true" />
            {actionError}
          </span>
          {!accessDenied && (
            <button
              type="button"
              className="amn-btn amn-btn--secondary"
              disabled={isCheckingStatus}
              onClick={() => void fetchStatus('manual')}
            >
              <RefreshCw
                size={14}
                className={isCheckingStatus ? 'amn-spin' : undefined}
                aria-hidden="true"
              />
              Check Status
            </button>
          )}
        </div>
      )}

      {!actionError &&
        data?.status === 'FAILED' &&
        data.metadata?.last_error_message && (
          <div className="ams-banner is-warning" role="alert">
            <span className="ams-banner-msg">
              <AlertCircle size={16} aria-hidden="true" />
              <span>
                Latest generation attempt failed:{' '}
                {data.metadata.last_error_message}
                {data.has_summary
                  ? ' The previous valid summary below has been preserved.'
                  : ''}
              </span>
            </span>
          </div>
        )}

      {data && !isGenerating && data.status === 'GENERATING' && (
        <div className="ams-banner is-generating" role="status">
          <span className="ams-banner-msg">
            <LoaderCircle size={16} className="amn-spin" aria-hidden="true" />
            <span>
              A summary generation attempt is currently in progress
              {isPolling ? ' (checking status automatically...)' : '.'}
            </span>
          </span>
          <button
            type="button"
            className="amn-btn amn-btn--secondary"
            disabled={isCheckingStatus}
            onClick={() => void fetchStatus('manual')}
          >
            <RefreshCw
              size={14}
              className={isCheckingStatus ? 'amn-spin' : undefined}
              aria-hidden="true"
            />
            Check Status
          </button>
        </div>
      )}

      {isGenerating && (
        <div className="ams-banner is-generating" role="status">
          <span className="ams-banner-msg">
            <LoaderCircle size={16} className="amn-spin" aria-hidden="true" />
            Generating bilingual summary from authorized member notes. This may
            take up to 45 seconds...
          </span>
        </div>
      )}

      {data && !data.eligibility.eligible && data.eligibility.reason && (
        <div className="ams-banner is-info" role="status">
          <span className="ams-banner-msg">
            <Clock3 size={16} aria-hidden="true" />
            {data.eligibility.reason}
          </span>
        </div>
      )}

      {data && data.has_summary && data.is_stale && (
        <div className="ams-banner is-warning" role="status">
          <span className="ams-banner-msg">
            <AlertCircle size={16} aria-hidden="true" />
            Source meeting notes or summary version changed since this summary
            was generated.
          </span>
        </div>
      )}

      {data && !accessDenied && (
        <div className="ams-actions-row">
          <div className="ams-btn-group">
            {(!data.has_summary || data.is_stale) && (
              <button
                type="button"
                className="amn-btn amn-btn--primary"
                disabled={!canTriggerGenerate}
                onClick={() => void handleGenerate()}
              >
                {isGenerating ? (
                  <LoaderCircle
                    size={15}
                    className="amn-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Sparkles size={15} aria-hidden="true" />
                )}
                {isGenerating
                  ? 'Generating...'
                  : data.has_summary
                    ? 'Regenerate Summary'
                    : 'Generate AI Summary'}
              </button>
            )}

            {data.has_summary && !data.is_stale && (
              <span className="ams-empty-text" style={{ fontStyle: 'normal' }}>
                This summary matches the current saved notes.
              </span>
            )}
          </div>

          {data.has_summary && (
            <div
              className="ams-lang-switch"
              role="tablist"
              aria-label="Summary language"
            >
              <button
                type="button"
                role="tab"
                aria-selected={language === 'english'}
                className={`ams-lang-btn ${language === 'english' ? 'is-active' : ''}`}
                onClick={() => setLanguage('english')}
              >
                English Summary
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={language === 'bengali'}
                className={`ams-lang-btn ${language === 'bengali' ? 'is-active' : ''}`}
                onClick={() => setLanguage('bengali')}
              >
                বাংলা Summary
              </button>
            </div>
          )}
        </div>
      )}

      {data?.has_summary && data.metadata && (
        <div className="ams-meta-strip">
          <span>
            Model: <strong>{data.metadata.model_name || data.metadata.provider}</strong>
          </span>
          {data.metadata.completed_at && (
            <span>
              Generated:{' '}
              <strong>
                {formatAdminDate(data.metadata.completed_at)},{' '}
                {formatAdminTime(data.metadata.completed_at)}
              </strong>
            </span>
          )}
          <span>
            Source notes used: <strong>{data.metadata.source_note_count}</strong>
          </span>
          {typeof data.metadata.usage?.total_tokens === 'number' && (
            <span>
              Tokens: <strong>{data.metadata.usage.total_tokens}</strong>
            </span>
          )}
        </div>
      )}

      {data && !data.has_summary && !isGenerating && data.status !== 'GENERATING' && (
        <p className="ams-empty-text">
          No AI summary has been generated for this booking yet.
        </p>
      )}

      {activeSection && (
        <div className="ams-sections">
          <div className="ams-section">
            <h3>{labels.overview}</h3>
            <p className="ams-text">{activeSection.overview}</p>
          </div>

          <div className="ams-section">
            <h3>{labels.keyDecisions}</h3>
            {activeSection.key_decisions.length === 0 ? (
              <p className="ams-empty-text">{labels.emptyList}</p>
            ) : (
              <ul className="ams-list">
                {activeSection.key_decisions.map((item, idx) => (
                  <li key={`${language}-dec-${idx}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="ams-section">
            <h3>{labels.actionItems}</h3>
            {activeSection.action_items.length === 0 ? (
              <p className="ams-empty-text">{labels.emptyActions}</p>
            ) : (
              <>
                <div className="ams-table-wrap">
                  <table className="ams-table">
                    <thead>
                      <tr>
                        <th>{labels.colId}</th>
                        <th>{labels.colTask}</th>
                        <th>{labels.colOwner}</th>
                        <th>{labels.colDeadline}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSection.action_items.map((item) => (
                        <tr key={`${language}-tbl-${item.id}`}>
                          <td>{item.id}</td>
                          <td>{item.task}</td>
                          <td>{item.owner}</td>
                          <td>{item.deadline}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ams-action-cards">
                  {activeSection.action_items.map((item) => (
                    <div
                      key={`${language}-card-${item.id}`}
                      className="ams-action-card"
                    >
                      <span className="ams-action-card-id">{item.id}</span>
                      <div className="ams-text">{item.task}</div>
                      <div className="ams-action-card-meta">
                        <span>
                          <strong>{labels.colOwner}:</strong> {item.owner}
                        </span>
                        <span>
                          <strong>{labels.colDeadline}:</strong> {item.deadline}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="ams-section">
            <h3>{labels.unresolvedIssues}</h3>
            {activeSection.unresolved_issues.length === 0 ? (
              <p className="ams-empty-text">{labels.emptyList}</p>
            ) : (
              <ul className="ams-list">
                {activeSection.unresolved_issues.map((item, idx) => (
                  <li key={`${language}-unr-${idx}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="ams-section">
            <h3>{labels.nextMeeting}</h3>
            <p className="ams-text">{activeSection.next_meeting}</p>
          </div>

          <div className="ams-section">
            <h3>{labels.conflicts}</h3>
            {activeSection.conflicts_needing_review.length === 0 ? (
              <p className="ams-empty-text">{labels.emptyList}</p>
            ) : (
              <ul className="ams-list">
                {activeSection.conflicts_needing_review.map((item, idx) => (
                  <li key={`${language}-cnf-${idx}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
