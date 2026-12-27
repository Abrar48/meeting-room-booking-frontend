import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  LoaderCircle,
  Lock,
  RefreshCw,
  ScanText,
} from 'lucide-react'

import {
  ADMIN_HANDWRITTEN_DEFAULT_LIMIT,
  handwrittenNotesApi,
  parseHandwrittenError,
} from '../../api/handwrittenNotes'
import type { HandwrittenNote } from '../../types/handwrittenNote'
import { HandwrittenPrivateImage } from '../shared/HandwrittenPrivateImage'

import '../../styles/handwritten-notes.css'

function getAuthorDisplayName(note: HandwrittenNote): string {
  if (!note.author) return `User #${note.author_id}`
  const full = `${note.author.first_name} ${note.author.last_name}`.trim()
  return full || note.author.username
}

function formatOcrBadge(status: HandwrittenNote['ocr_status']): {
  label: string
  className: string
} {
  switch (status) {
    case 'PROCESSING':
      return { label: 'OCR Processing', className: 'is-ocr-processing' }
    case 'COMPLETED':
      return { label: 'OCR Completed', className: 'is-ocr-completed' }
    case 'FAILED':
      return { label: 'OCR Failed', className: 'is-ocr-failed' }
    default:
      return { label: 'OCR Not Run', className: 'is-ocr-not-requested' }
  }
}

interface AdminHandwrittenNotesSectionProps {
  bookingId: number
}

export function AdminHandwrittenNotesSection({
  bookingId,
}: AdminHandwrittenNotesSectionProps) {
  const [notes, setNotes] = useState<HandwrittenNote[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)

  const activeAbortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)
  const loadMoreInFlightRef = useRef(false)
  const isMountedRef = useRef(true)

  const handleAccessDenied = useCallback(() => {
    activeAbortRef.current?.abort()
    setAccessDenied(true)
    setNotes([])
    setTotalCount(0)
    setErrorMessage(
      'Access denied. You do not have permission to view handwritten notes for this booking.',
    )
  }, [])

  const fetchInitial = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      activeAbortRef.current?.abort()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq

      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }
      setErrorMessage(null)
      setLoadMoreError(null)

      try {
        const data = await handwrittenNotesApi.listAdminNotes(
          bookingId,
          { limit: ADMIN_HANDWRITTEN_DEFAULT_LIMIT, offset: 0 },
          controller.signal,
        )
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setNotes(data.notes)
        setTotalCount(data.total_count)
      } catch (err) {
        if (
          !isMountedRef.current ||
          requestSeqRef.current !== seq ||
          controller.signal.aborted
        ) {
          return
        }
        const info = parseHandwrittenError(
          err,
          'Unable to load handwritten notes for this booking.',
        )
        if (info.status === 401 || info.status === 403) {
          handleAccessDenied()
        } else {
          setErrorMessage(info.message)
        }
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [bookingId, handleAccessDenied],
  )

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    handwrittenNotesApi
      .listAdminNotes(
        bookingId,
        { limit: ADMIN_HANDWRITTEN_DEFAULT_LIMIT, offset: 0 },
        controller.signal,
      )
      .then((data) => {
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setNotes(data.notes)
        setTotalCount(data.total_count)
      })
      .catch((err) => {
        if (
          !isMountedRef.current ||
          requestSeqRef.current !== seq ||
          controller.signal.aborted
        ) {
          return
        }
        const info = parseHandwrittenError(
          err,
          'Unable to load handwritten notes for this booking.',
        )
        if (info.status === 401 || info.status === 403) {
          handleAccessDenied()
        } else {
          setErrorMessage(info.message)
        }
      })
      .finally(() => {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      })

    return () => {
      isMountedRef.current = false
      controller.abort()
    }
  }, [bookingId, handleAccessDenied])

  const handleLoadMore = async () => {
    if (loadMoreInFlightRef.current || notes.length >= totalCount) return
    loadMoreInFlightRef.current = true
    setIsLoadingMore(true)
    setLoadMoreError(null)

    const seq = requestSeqRef.current
    try {
      const data = await handwrittenNotesApi.listAdminNotes(bookingId, {
        limit: ADMIN_HANDWRITTEN_DEFAULT_LIMIT,
        offset: notes.length,
      })
      if (!isMountedRef.current || requestSeqRef.current !== seq) return
      setNotes((prev) => {
        const seen = new Set(prev.map((n) => n.id))
        const appended = data.notes.filter((n) => !seen.has(n.id))
        return [...prev, ...appended]
      })
      setTotalCount(data.total_count)
    } catch (err) {
      if (!isMountedRef.current || requestSeqRef.current !== seq) return
      const info = parseHandwrittenError(
        err,
        'Unable to load more handwritten notes.',
      )
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
      } else {
        setLoadMoreError(info.message)
      }
    } finally {
      loadMoreInFlightRef.current = false
      if (isMountedRef.current) {
        setIsLoadingMore(false)
      }
    }
  }

  return (
    <section
      className="hw-section"
      aria-label="Handwritten Meeting Notes (Read-Only)"
    >
      <div className="hw-header">
        <div>
          <span className="hw-eyebrow">
            <Camera size={14} aria-hidden="true" />
            Handwritten Notes · Read-Only
          </span>
          <h2 className="hw-title">Member Handwritten Note Pages</h2>
          <p className="hw-subtitle">
            View uploaded photos, unverified AI OCR drafts, and member-reviewed
            text separately. Administrators have read-only access.
          </p>
        </div>

        <div className="hw-header-actions">
          {!isLoading && !errorMessage && !accessDenied && (
            <span className="hw-count-badge">{totalCount} pages</span>
          )}
          <span className="hw-pill is-ocr-not-requested">
            <Lock size={12} aria-hidden="true" />
            Read-Only
          </span>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            disabled={isLoading || isRefreshing}
            onClick={() => void fetchInitial('refresh')}
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? 'hw-spin' : undefined}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="hw-state-box">
          <LoaderCircle size={22} className="hw-spin" aria-hidden="true" />
          <p>Loading handwritten note pages...</p>
        </div>
      )}

      {!isLoading && (accessDenied || errorMessage) && (
        <div className="hw-state-box is-error" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <p>{errorMessage || 'Access denied.'}</p>
          {!accessDenied && (
            <button
              type="button"
              className="hw-btn hw-btn--secondary"
              onClick={() => void fetchInitial('initial')}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {!isLoading && !accessDenied && !errorMessage && notes.length === 0 && (
        <div className="hw-state-box">
          <Camera size={24} aria-hidden="true" />
          <p>No handwritten note pages have been uploaded for this booking.</p>
        </div>
      )}

      {!isLoading && !accessDenied && !errorMessage && notes.length > 0 && (
        <>
          <div className="hw-pages-list">
            {notes.map((note) => {
              const ocrBadge = formatOcrBadge(note.ocr_status)
              const isConfirmed = note.review_status === 'CONFIRMED'

              return (
                <article key={note.id} className="hw-page-card">
                  <div className="hw-page-header">
                    <div className="hw-admin-author">
                      <span className="hw-admin-author-name">
                        {getAuthorDisplayName(note)}
                      </span>
                      {note.author && (
                        <span className="hw-admin-author-handle">
                          @{note.author.username}
                        </span>
                      )}
                      <span className="hw-page-meta">
                        · Page {note.page_number} · Rev {note.revision}
                      </span>
                    </div>

                    <div className="hw-badges">
                      <span className={`hw-pill ${ocrBadge.className}`}>
                        <ScanText size={12} aria-hidden="true" />
                        {ocrBadge.label}
                      </span>
                      <span
                        className={`hw-pill ${
                          isConfirmed ? 'is-confirmed' : 'is-unverified'
                        }`}
                      >
                        {isConfirmed ? (
                          <CheckCircle2 size={12} aria-hidden="true" />
                        ) : (
                          <AlertTriangle size={12} aria-hidden="true" />
                        )}
                        {note.review_status}
                      </span>
                    </div>
                  </div>

                  <div className="hw-grid">
                    {/* 1. Original Private Image */}
                    <HandwrittenPrivateImage
                      mode="admin"
                      bookingId={bookingId}
                      noteId={note.id}
                      pageNumber={note.page_number}
                      width={note.width}
                      height={note.height}
                      sizeBytes={note.size_bytes}
                      onAccessDenied={handleAccessDenied}
                    />

                    <div className="hw-text-column">
                      {/* 2. Unverified AI OCR Draft */}
                      <div className="hw-subpanel is-ocr">
                        <div className="hw-subpanel-header">
                          <span className="hw-subpanel-label">
                            Unverified AI OCR Draft
                          </span>
                        </div>
                        {note.ocr_draft_text ? (
                          <pre className="hw-readonly-pre">
                            {note.ocr_draft_text}
                          </pre>
                        ) : (
                          <p className="hw-empty-text">
                            No AI OCR draft available for this page.
                          </p>
                        )}
                      </div>

                      {/* 3. Human-Reviewed Text */}
                      <div
                        className={`hw-subpanel ${
                          isConfirmed ? 'is-confirmed' : ''
                        }`}
                      >
                        <div className="hw-subpanel-header">
                          <span className="hw-subpanel-label">
                            Human-Reviewed Text ({note.review_status})
                          </span>
                        </div>
                        {note.reviewed_text ? (
                          <pre className="hw-readonly-pre">
                            {note.reviewed_text}
                          </pre>
                        ) : (
                          <p className="hw-empty-text">
                            No human-reviewed text submitted yet.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {loadMoreError && (
            <div className="hw-banner is-error" role="alert">
              <span className="hw-banner-msg">
                <AlertCircle size={15} aria-hidden="true" />
                {loadMoreError}
              </span>
              <button
                type="button"
                className="hw-btn hw-btn--secondary"
                disabled={isLoadingMore}
                onClick={() => void handleLoadMore()}
              >
                Retry Load More
              </button>
            </div>
          )}

          {notes.length < totalCount && (
            <div className="hw-pagination-row">
              <span className="hw-pagination-info">
                Showing {notes.length} of {totalCount} handwritten pages
              </span>
              <button
                type="button"
                className="hw-btn hw-btn--primary"
                disabled={isLoadingMore || isRefreshing}
                onClick={() => void handleLoadMore()}
              >
                {isLoadingMore && (
                  <LoaderCircle size={14} className="hw-spin" aria-hidden="true" />
                )}
                {isLoadingMore ? 'Loading...' : 'Load More'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
