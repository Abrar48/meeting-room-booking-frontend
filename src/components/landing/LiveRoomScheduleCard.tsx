import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Clock3,
  RefreshCw,
} from 'lucide-react'

import {
  publicAvailabilityApi,
  type PublicRoomAvailability,
} from '../../api/publicAvailability'
import {
  formatDhakaClock,
  formatMinutesCompact,
} from '../../utils/bookingLifecycle'

const POLL_INTERVAL_MS = 15000
const INITIAL_SLOT_LIMIT = 3

function formatCountdownHms(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(clamped / 3600)
  const minutes = Math.floor((clamped % 3600) / 60)
  const seconds = clamped % 60
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

function formatDhakaDateHeading(localDate: string): string {
  const parsed = Date.parse(`${localDate}T12:00:00+06:00`)
  if (!Number.isFinite(parsed)) return localDate
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(parsed))
}

interface LiveRoomScheduleCardProps {
  workspacePath: string
  actionLabel: string
}

export function LiveRoomScheduleCard({
  workspacePath,
  actionLabel,
}: LiveRoomScheduleCardProps) {
  const [data, setData] = useState<PublicRoomAvailability | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isStale, setIsStale] = useState(false)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [showAllSlots, setShowAllSlots] = useState(false)

  const inFlightRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const lastFetchAtRef = useRef(0)
  const zeroRefreshTargetRef = useRef<string | null>(null)

  const fetchAvailability = useCallback(async (force = false) => {
    const now = Date.now()
    if (inFlightRef.current) return
    if (!force && now - lastFetchAtRef.current < 1500) return

    inFlightRef.current = true
    lastFetchAtRef.current = now
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const next = await publicAvailabilityApi.getRoomAvailability(controller.signal)
      if (controller.signal.aborted) return

      const parsedServer = Date.parse(next.server_time)
      if (Number.isFinite(parsedServer)) {
        setServerOffsetMs(parsedServer - Date.now())
      }
      setData(next)
      setErrorMessage(null)
      setIsStale(false)
      setNowMs(Date.now())
      if (
        next.room_status !== 'IN_PROGRESS' ||
        (next.current_meeting &&
          zeroRefreshTargetRef.current !== next.current_meeting.end_time)
      ) {
        zeroRefreshTargetRef.current = null
      }
    } catch (err: unknown) {
      if (controller.signal.aborted) return
      if (err instanceof Error && err.name === 'CanceledError') return
      setIsStale(true)
      setErrorMessage(
        'Unable to reach the live room schedule right now. Please try again.',
      )
    } finally {
      inFlightRef.current = false
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    const initId = window.setTimeout(() => {
      void fetchAvailability(true)
    }, 0)
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchAvailability(false)
      }
    }, POLL_INTERVAL_MS)

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchAvailability(false)
      }
    }
    window.addEventListener('focus', onFocusOrVisible)
    document.addEventListener('visibilitychange', onFocusOrVisible)

    return () => {
      window.clearTimeout(initId)
      window.clearInterval(intervalId)
      window.removeEventListener('focus', onFocusOrVisible)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
      abortRef.current?.abort()
    }
  }, [fetchAvailability])

  const handleManualRetry = () => {
    setIsRefreshing(true)
    void fetchAvailability(true)
  }

  const activeEndIso =
    data?.room_status === 'IN_PROGRESS' && data.current_meeting
      ? data.current_meeting.end_time
      : null

  useEffect(() => {
    if (!activeEndIso) return
    const tickId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(tickId)
  }, [activeEndIso])

  const syncedNowMs = nowMs + serverOffsetMs
  const activeStartMs =
    data?.room_status === 'IN_PROGRESS' && data.current_meeting
      ? Date.parse(data.current_meeting.start_time)
      : NaN
  const activeEndMs = activeEndIso ? Date.parse(activeEndIso) : NaN
  const remainingSeconds =
    Number.isFinite(activeEndMs)
      ? Math.max(0, Math.floor((activeEndMs - syncedNowMs) / 1000))
      : 0

  useEffect(() => {
    if (
      activeEndIso &&
      Number.isFinite(activeEndMs) &&
      syncedNowMs >= activeEndMs &&
      zeroRefreshTargetRef.current !== activeEndIso
    ) {
      zeroRefreshTargetRef.current = activeEndIso
      const refreshId = window.setTimeout(() => {
        void fetchAvailability(true)
      }, 0)
      return () => window.clearTimeout(refreshId)
    }
    return undefined
  }, [activeEndIso, activeEndMs, syncedNowMs, fetchAvailability])

  const progressPct =
    Number.isFinite(activeStartMs) &&
    Number.isFinite(activeEndMs) &&
    activeEndMs > activeStartMs
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((syncedNowMs - activeStartMs) / (activeEndMs - activeStartMs)) *
                100,
            ),
          ),
        )
      : 0

  const isFresh = Boolean(data) && !isStale

  let statusPillLabel = 'CHECKING'
  let statusPillClass = 'is-checking'
  if (data) {
    if (data.room_status === 'IN_PROGRESS') {
      statusPillLabel = 'OCCUPIED · IN PROGRESS'
      statusPillClass = 'is-occupied'
    } else if (data.room_status === 'RESERVED') {
      statusPillLabel = 'RESERVED'
      statusPillClass = 'is-reserved'
    } else {
      statusPillLabel = 'ROOM AVAILABLE'
      statusPillClass = 'is-available'
    }
  } else if (errorMessage) {
    statusPillLabel = 'UNAVAILABLE'
    statusPillClass = 'is-error'
  }

  const visibleSlots = data
    ? showAllSlots
      ? data.available_slots
      : data.available_slots.slice(0, INITIAL_SLOT_LIMIT)
    : []
  const hiddenSlotsCount = data
    ? Math.max(0, data.available_slots.length - INITIAL_SLOT_LIMIT)
    : 0

  return (
    <div className="landing-preview-card ui-ambient-card">
      <div className="landing-preview-topbar">
        <div className="landing-preview-heading">
          <strong>Today&apos;s Room Schedule</strong>
          <span>
            {data
              ? `${formatDhakaDateHeading(data.local_date)} · ${data.timezone}`
              : 'Live room status · Asia/Dhaka'}
          </span>
        </div>

        <div className="landing-preview-status-group">
          {isFresh && (
            <span className="landing-preview-pill" title="Live data synchronized">
              <span className="landing-preview-dot ui-live-dot" />
              LIVE
            </span>
          )}
          <span className={`landing-room-pill ${statusPillClass}`}>
            {statusPillLabel}
          </span>
        </div>
      </div>

      {isStale && data && (
        <div className="landing-stale-banner" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Showing last known schedule (stale — refresh failed)</span>
          <button
            type="button"
            className="landing-retry-inline"
            onClick={handleManualRetry}
            disabled={isRefreshing}
          >
            Retry
          </button>
        </div>
      )}

      {isLoading && !data ? (
        <div className="landing-preview-list" aria-busy="true" role="status">
          <div className="landing-skeleton-row" />
          <div className="landing-skeleton-row" />
          <div className="landing-skeleton-row is-short" />
          <p className="landing-preview-note">
            Connecting to live room availability...
          </p>
        </div>
      ) : !data && errorMessage ? (
        <div className="landing-preview-error" role="alert">
          <AlertTriangle size={22} aria-hidden="true" />
          <strong>Live Room Status Unavailable</strong>
          <p>{errorMessage}</p>
          <button
            type="button"
            className="landing-btn landing-btn-secondary"
            onClick={handleManualRetry}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {isRefreshing ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      ) : data ? (
        <>
          <div className="landing-preview-list">
            {data.room_status === 'IN_PROGRESS' && data.current_meeting && (
              <div className="landing-slot-card is-active">
                <div className="landing-slot-info">
                  <strong>Current Meeting</strong>
                  <span>
                    {formatDhakaClock(data.current_meeting.start_time)} –{' '}
                    {formatDhakaClock(data.current_meeting.end_time)}
                    {typeof data.current_meeting.started_early_minutes ===
                      'number' && data.current_meeting.started_early_minutes > 0
                      ? ` · Started ${formatMinutesCompact(
                          data.current_meeting.started_early_minutes,
                        )} early`
                      : ''}
                    {data.current_meeting.cumulative_extension_minutes > 0
                      ? ` · +${data.current_meeting.cumulative_extension_minutes}m ext`
                      : ''}
                  </span>
                </div>
                <span className="landing-slot-badge is-progress">IN PROGRESS</span>
              </div>
            )}

            {data.room_status === 'RESERVED' && data.current_meeting && (
              <div className="landing-slot-card is-reserved-card">
                <div className="landing-slot-info">
                  <strong>Current Meeting · Reserved</strong>
                  <span>
                    {formatDhakaClock(data.current_meeting.start_time)} –{' '}
                    {formatDhakaClock(data.current_meeting.end_time)} · Reserved
                    window active (not yet started)
                  </span>
                </div>
                <span className="landing-slot-badge is-reserved">RESERVED</span>
              </div>
            )}

            {data.next_meeting ? (
              <div className="landing-slot-card">
                <div className="landing-slot-info">
                  <strong>Next Meeting</strong>
                  <span>
                    {formatDhakaClock(data.next_meeting.start_time)} –{' '}
                    {formatDhakaClock(data.next_meeting.end_time)}
                  </span>
                </div>
                <span className="landing-slot-badge is-confirmed">CONFIRMED</span>
              </div>
            ) : (
              data.room_status === 'AVAILABLE' && (
                <div className="landing-slot-card">
                  <div className="landing-slot-info">
                    <strong>
                      {data.has_meetings_today
                        ? 'No More Meetings Today'
                        : 'No Meetings Scheduled Today'}
                    </strong>
                    <span>
                      {data.has_meetings_today
                        ? 'All earlier scheduled meetings for today have concluded.'
                        : 'The meeting room has no confirmed reservations today.'}
                    </span>
                  </div>
                  <span className="landing-slot-badge is-confirmed">
                    AVAILABLE NOW
                  </span>
                </div>
              )
            )}

            <div className="landing-slots-section">
              <div className="landing-slots-header">
                <span>
                  <CalendarClock size={13} aria-hidden="true" />
                  Remaining Windows Today (24h Asia/Dhaka)
                </span>
                <span>{data.available_slots.length} open</span>
              </div>

              {data.available_slots.length === 0 ? (
                <div className="landing-slot-empty">
                  No Available Slots Today
                </div>
              ) : (
                <div className="landing-slots-list">
                  {visibleSlots.map((slot) => (
                    <div
                      key={`${slot.start_time}-${slot.end_time}`}
                      className="landing-slot-card is-open-row"
                    >
                      <div className="landing-slot-info">
                        <strong>
                          {formatDhakaClock(slot.start_time)} –{' '}
                          {formatDhakaClock(slot.end_time)}
                        </strong>
                        <span>
                          Available for {formatMinutesCompact(slot.duration_minutes)}
                        </span>
                      </div>
                      <span className="landing-slot-badge is-open">OPEN</span>
                    </div>
                  ))}
                  {hiddenSlotsCount > 0 && (
                    <button
                      type="button"
                      className="landing-slots-toggle"
                      onClick={() => setShowAllSlots((prev) => !prev)}
                    >
                      {showAllSlots ? (
                        <>
                          Show fewer <ChevronUp size={14} aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Show {hiddenSlotsCount} more window
                          {hiddenSlotsCount > 1 ? 's' : ''}{' '}
                          <ChevronDown size={14} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {data.room_status === 'IN_PROGRESS' && data.current_meeting && (
            <div className="landing-countdown-box">
              <div className="landing-preview-footer">
                <span>
                  <Clock3 size={13} aria-hidden="true" /> Remaining Meeting Time
                </span>
                <span className="landing-preview-timer">
                  {formatCountdownHms(remainingSeconds)}
                </span>
              </div>
              <div className="landing-progress-track" aria-hidden="true">
                <div
                  className="landing-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="landing-card-actions">
            <span className="landing-updated-at">
              Updated {formatDhakaClock(data.last_updated_at)}
            </span>
            <Link to={workspacePath} className="landing-book-link ui-btn-arrow">
              {actionLabel}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : null}
    </div>
  )
}
