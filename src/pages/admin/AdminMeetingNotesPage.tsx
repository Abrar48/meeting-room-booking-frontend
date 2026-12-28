import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Clock3,
  FileText,
  Info,
  LoaderCircle,
  Lock,
  RefreshCw,
  UsersRound,
} from 'lucide-react'
import { Link, useParams } from 'react-router'

import { adminBookingApi } from '../../api/adminBookings'
import { AdminAudioTranscriptsSection } from '../../components/admin/AdminAudioTranscriptsSection'
import { AdminHandwrittenNotesSection } from '../../components/admin/AdminHandwrittenNotesSection'
import { AdminMeetingSummary } from '../../components/admin/AdminMeetingSummary'
import {
  ADMIN_NOTES_DEFAULT_LIMIT,
  getMeetingNoteErrorMessage,
  meetingNotesApi,
} from '../../api/meetingNotes'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'
import type { AdminBooking } from '../../types/adminBooking'
import type {
  AdminMeetingNote,
  MeetingNoteEligibility,
} from '../../types/meetingNote'
import {
  formatAdminDate,
  formatAdminTime,
} from '../../utils/adminScheduleUtils'
import {
  getBookingDisplayStatus,
  getLifecycleCalendarClass,
  getLifecycleStatusLabel,
} from '../../utils/bookingLifecycle'

import '../../styles/admin-meeting-notes.css'

function getAuthorDisplayName(note: AdminMeetingNote): string {
  const full = `${note.author.first_name} ${note.author.last_name}`.trim()
  return full || note.author.username
}

function getAuthorInitials(note: AdminMeetingNote): string {
  const first = note.author.first_name.trim()
  const last = note.author.last_name.trim()
  if (first && last) {
    return `${first[0]}${last[0]}`.toUpperCase()
  }
  const source = first || note.author.username
  return source.slice(0, 2).toUpperCase()
}

function isMeaningfulContent(content: string): boolean {
  return content.trim().length > 0
}

function getEditingStatusBadge(eligibility: MeetingNoteEligibility): {
  label: string
  className: string
} {
  switch (eligibility.phase) {
    case 'IN_PROGRESS':
      return { label: 'Notes editing open', className: 'is-open' }
    case 'GRACE_PERIOD':
      return {
        label: `Grace period (${eligibility.grace_minutes}m)`,
        className: 'is-grace',
      }
    case 'CLOSED':
      return { label: 'Notes editing closed', className: 'is-closed' }
    case 'NOT_STARTED':
      return { label: 'Notes not started yet', className: 'is-closed' }
    default:
      return { label: 'Notes editing unavailable', className: 'is-closed' }
  }
}

interface AdminMeetingNotesContentProps {
  bookingId: number
  userKey: string
}

function AdminMeetingNotesContent({
  bookingId,
  userKey,
}: AdminMeetingNotesContentProps) {
  const [booking, setBooking] = useState<AdminBooking | null>(null)
  const [eligibility, setEligibility] = useState<MeetingNoteEligibility | null>(
    null,
  )
  const [notes, setNotes] = useState<AdminMeetingNote[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [errorStatus, setErrorStatus] = useState<number | null>(null)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)

  const requestSeqRef = useRef(0)
  const activeAbortRef = useRef<AbortController | null>(null)
  const loadMoreInFlightRef = useRef(false)
  const isMountedRef = useRef(true)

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
      setErrorStatus(null)
      setLoadMoreError(null)

      const notesPromise = meetingNotesApi.getAdminBookingNotes(
        bookingId,
        { limit: ADMIN_NOTES_DEFAULT_LIMIT, offset: 0 },
        controller.signal,
      )
      const bookingPromise = adminBookingApi
        .getBookings(undefined, controller.signal)
        .catch(() => null)
      const eligibilityPromise = meetingNotesApi
        .getMyNote(bookingId, controller.signal)
        .then((res) => res.eligibility)
        .catch(() => null)

      try {
        const [notesData, bookingsData, eligData] = await Promise.all([
          notesPromise,
          bookingPromise,
          eligibilityPromise,
        ])

        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }

        const matchedBooking =
          bookingsData?.bookings.find((item) => item.id === bookingId) ?? null
        setBooking(matchedBooking)
        setEligibility(eligData)
        setNotes(notesData.notes)
        setTotalCount(notesData.total_count)
      } catch (err: unknown) {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }
        const status = axios.isAxiosError(err)
          ? err.response?.status ?? null
          : null
        setErrorStatus(status)
        if (status === 401 || status === 403 || status === 404) {
          requestSeqRef.current += 1
          activeAbortRef.current?.abort()
          setNotes([])
          setTotalCount(0)
          setBooking(null)
          setEligibility(null)
          setIsLoading(false)
          setIsRefreshing(false)
        }
        setErrorMessage(
          status === 403
            ? 'Administrator permission is required to view meeting notes.'
            : getMeetingNoteErrorMessage(
                err,
                'Unable to load meeting notes for this booking.',
              ),
        )
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [bookingId],
  )

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    const notesPromise = meetingNotesApi.getAdminBookingNotes(
      bookingId,
      { limit: ADMIN_NOTES_DEFAULT_LIMIT, offset: 0 },
      controller.signal,
    )
    const bookingPromise = adminBookingApi
      .getBookings(undefined, controller.signal)
      .catch(() => null)
    const eligibilityPromise = meetingNotesApi
      .getMyNote(bookingId, controller.signal)
      .then((res) => res.eligibility)
      .catch(() => null)

    void Promise.all([notesPromise, bookingPromise, eligibilityPromise])
      .then(([notesData, bookingsData, eligData]) => {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }
        const matchedBooking =
          bookingsData?.bookings.find((item) => item.id === bookingId) ?? null
        setBooking(matchedBooking)
        setEligibility(eligData)
        setNotes(notesData.notes)
        setTotalCount(notesData.total_count)
      })
      .catch((err: unknown) => {
        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          requestSeqRef.current !== seq
        ) {
          return
        }
        const status = axios.isAxiosError(err)
          ? err.response?.status ?? null
          : null
        setErrorStatus(status)
        if (status === 401 || status === 403 || status === 404) {
          requestSeqRef.current += 1
          activeAbortRef.current?.abort()
          setNotes([])
          setTotalCount(0)
          setBooking(null)
          setEligibility(null)
          setIsLoading(false)
          setIsRefreshing(false)
        }
        setErrorMessage(
          status === 403
            ? 'Administrator permission is required to view meeting notes.'
            : getMeetingNoteErrorMessage(
                err,
                'Unable to load meeting notes for this booking.',
              ),
        )
      })
      .finally(() => {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
        }
      })

    return () => {
      isMountedRef.current = false
      controller.abort()
      activeAbortRef.current?.abort()
    }
  }, [bookingId])

  const handleLoadMore = async () => {
    if (loadMoreInFlightRef.current || isLoading || isRefreshing) return
    if (notes.length >= totalCount) return

    loadMoreInFlightRef.current = true
    setIsLoadingMore(true)
    setLoadMoreError(null)
    const seq = requestSeqRef.current
    const offset = notes.length

    try {
      const nextPage = await meetingNotesApi.getAdminBookingNotes(bookingId, {
        limit: ADMIN_NOTES_DEFAULT_LIMIT,
        offset,
      })
      if (!isMountedRef.current || requestSeqRef.current !== seq) return

      setTotalCount(nextPage.total_count)
      setNotes((prev) => {
        const seenIds = new Set(prev.map((item) => item.id))
        const merged = [...prev]
        for (const item of nextPage.notes) {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id)
            merged.push(item)
          }
        }
        return merged
      })
    } catch (err: unknown) {
      if (!isMountedRef.current || requestSeqRef.current !== seq) return
      const status = axios.isAxiosError(err)
        ? err.response?.status ?? null
        : null
      if (status === 401 || status === 403) {
        requestSeqRef.current += 1
        activeAbortRef.current?.abort()
        setNotes([])
        setTotalCount(0)
        setBooking(null)
        setEligibility(null)
        setErrorStatus(status)
        setErrorMessage(
          status === 403
            ? 'Administrator permission is required to view meeting notes.'
            : getMeetingNoteErrorMessage(err),
        )
        return
      }
      setLoadMoreError(
        getMeetingNoteErrorMessage(
          err,
          'Unable to load more notes. Previously loaded records are preserved.',
        ),
      )
    } finally {
      loadMoreInFlightRef.current = false
      if (isMountedRef.current) {
        setIsLoadingMore(false)
      }
    }
  }

  const allRecordsLoaded = notes.length >= totalCount
  const loadedNonEmptyCount = useMemo(
    () => notes.filter((n) => isMeaningfulContent(n.content)).length,
    [notes],
  )
  const displayStatus = booking ? getBookingDisplayStatus(booking) : null
  const editingBadge = eligibility ? getEditingStatusBadge(eligibility) : null

  return (
    <div className="amn-page">
      <div className="amn-topbar">
        <Link to={ROUTES.ADMIN_BOOKINGS} className="amn-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to All Bookings
        </Link>

        <button
          type="button"
          className="amn-btn amn-btn--secondary"
          disabled={isLoading || isRefreshing}
          onClick={() => void fetchInitial('refresh')}
        >
          <RefreshCw
            size={15}
            className={isRefreshing ? 'amn-spin' : undefined}
            aria-hidden="true"
          />
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <section className="amn-card" aria-label="Meeting Information">
        <div className="amn-header-row">
          <div>
            <span className="amn-eyebrow">
              <FileText size={14} aria-hidden="true" />
              Admin Meeting Notes · Booking #{bookingId}
            </span>
            <h1 className="amn-title">
              {booking ? booking.purpose : `Booking #${bookingId}`}
            </h1>
          </div>

          <span className="amn-readonly-badge">
            <Lock size={13} aria-hidden="true" />
            Read-only View
          </span>
        </div>

        {(displayStatus || editingBadge) && (
          <div className="amn-status-row">
            {displayStatus && (
              <span
                className={
                  'bookings-status-badge ' +
                  getLifecycleCalendarClass(displayStatus)
                }
              >
                {getLifecycleStatusLabel(displayStatus)}
              </span>
            )}
            {editingBadge && (
              <span className={`amn-edit-pill ${editingBadge.className}`}>
                {editingBadge.label}
              </span>
            )}
          </div>
        )}

        {eligibility?.phase === 'GRACE_PERIOD' &&
          eligibility.edit_window_ends_at && (
            <div className="amn-grace-banner" role="status">
              <Info size={16} aria-hidden="true" />
              <span>
                Post-meeting editing grace period is active until{' '}
                <strong>
                  {formatAdminTime(eligibility.edit_window_ends_at)}
                </strong>{' '}
                (Asia/Dhaka). Members may still update their notes during this
                window.
              </span>
            </div>
          )}

        {booking && (
          <>
            <div className="amn-meta-grid">
              <div className="amn-meta-item">
                <UsersRound size={17} aria-hidden="true" />
                <div>
                  <span>Team</span>
                  <strong>{booking.team_name}</strong>
                  <small>Booking ID #{booking.id}</small>
                </div>
              </div>

              <div className="amn-meta-item">
                <CalendarDays size={17} aria-hidden="true" />
                <div>
                  <span>Scheduled Time</span>
                  <strong>{formatAdminDate(booking.start_time)}</strong>
                  <small>
                    {formatAdminTime(booking.start_time)} –{' '}
                    {formatAdminTime(booking.end_time)}
                  </small>
                </div>
              </div>

              <div className="amn-meta-item">
                <Clock3 size={17} aria-hidden="true" />
                <div>
                  <span>Actual Meeting Time</span>
                  <strong>
                    {booking.actual_start_time
                      ? formatAdminTime(booking.actual_start_time)
                      : 'Not recorded'}
                  </strong>
                  <small>
                    Finish:{' '}
                    {booking.actual_finish_time
                      ? formatAdminTime(booking.actual_finish_time)
                      : 'Not recorded'}
                  </small>
                </div>
              </div>
            </div>

            {booking.notes && (
              <div className="amn-internal-note">
                <strong>Booking Request Note (Separate from Member Notes)</strong>
                <p>{booking.notes}</p>
              </div>
            )}
          </>
        )}
      </section>

      {errorStatus !== 401 && errorStatus !== 403 && errorStatus !== 404 && (
        <AdminMeetingSummary
          key={`${userKey}:${bookingId}`}
          bookingId={bookingId}
        />
      )}

      <section className="amn-card" aria-label="Submitted Member Notes">
        {isLoading ? (
          <div className="amn-state-box" role="status">
            <LoaderCircle
              size={30}
              className="amn-spin"
              aria-hidden="true"
            />
            <h2>Loading meeting notes...</h2>
            <p>Fetching member notes from the server.</p>
          </div>
        ) : errorMessage ? (
          <div className="amn-state-box is-error" role="alert">
            <AlertCircle size={30} aria-hidden="true" />
            <h2>
              {errorStatus === 404
                ? 'Booking not found'
                : errorStatus === 403
                  ? 'Access denied'
                  : 'Unable to load meeting notes'}
            </h2>
            <p>{errorMessage}</p>
            {errorStatus !== 403 && errorStatus !== 404 && (
              <button
                type="button"
                className="amn-btn amn-btn--primary"
                onClick={() => void fetchInitial('initial')}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Retry
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="amn-summary-grid">
              <div className="amn-summary-stat">
                <span>Total Note Records</span>
                <strong>{totalCount}</strong>
                <small>Saved records on server</small>
              </div>

              <div className="amn-summary-stat">
                <span>Loaded Records</span>
                <strong>{notes.length}</strong>
                <small>
                  {allRecordsLoaded
                    ? 'All records loaded'
                    : `Showing ${notes.length} of ${totalCount}`}
                </small>
              </div>

              <div className="amn-summary-stat">
                <span>
                  {allRecordsLoaded
                    ? 'Non-Empty Notes'
                    : `Non-Empty (Loaded ${notes.length} of ${totalCount})`}
                </span>
                <strong>{loadedNonEmptyCount}</strong>
                <small>
                  Excludes cleared/whitespace-only records
                </small>
              </div>
            </div>

            <p className="amn-disclaimer">
              Note counts reflect individual saved note records only and do not
              represent meeting attendance. Each member&apos;s note is displayed
              as plain read-only text.
            </p>

            {totalCount === 0 ? (
              <div className="amn-state-box">
                <FileText size={30} aria-hidden="true" />
                <h2>No meeting notes submitted</h2>
                <p>
                  No team members have saved notes for this booking yet.
                </p>
              </div>
            ) : (
              <div className="amn-notes-list">
                {notes.map((note) => {
                  const hasText = isMeaningfulContent(note.content)
                  return (
                    <article
                      key={note.id}
                      className={`amn-note-card ${hasText ? '' : 'is-cleared'}`}
                    >
                      <div className="amn-note-header">
                        <div className="amn-author">
                          <span className="amn-author-avatar" aria-hidden="true">
                            {getAuthorInitials(note)}
                          </span>
                          <div>
                            <h2 className="amn-author-name">
                              {getAuthorDisplayName(note)}
                            </h2>
                            <span className="amn-author-handle">
                              @{note.author.username}
                            </span>
                          </div>
                        </div>

                        <div className="amn-note-badges">
                          {!hasText && (
                            <span className="amn-cleared-badge">
                              Cleared / Empty
                            </span>
                          )}
                          <span className="amn-rev-badge">
                            Rev {note.revision}
                          </span>
                        </div>
                      </div>

                      {hasText ? (
                        <pre className="amn-note-content">{note.content}</pre>
                      ) : (
                        <p className="amn-note-empty-text">
                          No text content (this note was cleared or contains
                          only whitespace).
                        </p>
                      )}

                      <div className="amn-note-timestamps">
                        <span>
                          <Clock3 size={13} aria-hidden="true" />
                          Created: {formatAdminDate(note.created_at)},{' '}
                          {formatAdminTime(note.created_at)}
                        </span>
                        <span>
                          <RefreshCw size={13} aria-hidden="true" />
                          Updated: {formatAdminDate(note.updated_at)},{' '}
                          {formatAdminTime(note.updated_at)}
                        </span>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}

            {loadMoreError && (
              <div className="amn-error-banner" role="alert">
                <span className="amn-error-banner-msg">
                  <AlertCircle size={16} aria-hidden="true" />
                  {loadMoreError}
                </span>
                <button
                  type="button"
                  className="amn-btn amn-btn--secondary"
                  disabled={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                >
                  Retry Load More
                </button>
              </div>
            )}

            {!allRecordsLoaded && (
              <div className="amn-pagination-row">
                <span className="amn-pagination-info">
                  Showing {notes.length} of {totalCount} note records
                </span>
                <button
                  type="button"
                  className="amn-btn amn-btn--primary"
                  disabled={isLoadingMore || isRefreshing}
                  onClick={() => void handleLoadMore()}
                >
                  {isLoadingMore && (
                    <LoaderCircle
                      size={15}
                      className="amn-spin"
                      aria-hidden="true"
                    />
                  )}
                  {isLoadingMore ? 'Loading...' : 'Load More Notes'}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <AdminHandwrittenNotesSection
        key={`hw-admin:${userKey}:${bookingId}`}
        bookingId={bookingId}
      />

      <AdminAudioTranscriptsSection
        key={`aud-admin:${userKey}:${bookingId}`}
        bookingId={bookingId}
      />
    </div>
  )
}

export default function AdminMeetingNotesPage() {
  const { user } = useAuth()
  const { bookingId } = useParams<{ bookingId: string }>()
  const parsedId = Number(bookingId)
  const isValidId = Number.isInteger(parsedId) && parsedId > 0

  if (!isValidId) {
    return (
      <div className="amn-page">
        <div className="amn-topbar">
          <Link to={ROUTES.ADMIN_BOOKINGS} className="amn-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to All Bookings
          </Link>
        </div>

        <section className="amn-card" role="alert">
          <div className="amn-state-box is-error">
            <AlertCircle size={30} aria-hidden="true" />
            <h2>Invalid Booking</h2>
            <p>The requested booking identifier is not valid.</p>
          </div>
        </section>
      </div>
    )
  }

  return (
    <AdminMeetingNotesContent
      key={`${user?.id ?? 'anon'}:${parsedId}`}
      bookingId={parsedId}
      userKey={String(user?.id ?? 'anon')}
    />
  )
}
