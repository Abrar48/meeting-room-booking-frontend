import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Play,
  PlusCircle,
  Square,
} from 'lucide-react'

import { bookingApi, checkInBooking, getTeamRequestsErrorMessage } from '../../api/bookings'
import { useAuth } from '../../hooks/useAuth'
import { MeetingNotesEditor } from './MeetingNotesEditor'
import type {
  Booking,
  CurrentMeetingData,
  GlobalRoomStatus,
} from '../../types/booking'
import {
  formatMinutesCompact,
  getBookingDisplayStatus,
  getLifecycleStatusLabel,
} from '../../utils/bookingLifecycle'
import '../../styles/current-meeting.css'
import '../../styles/attendance.css'

const DHAKA_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

function formatDhakaTime(iso: string): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return DHAKA_TIME_FORMATTER.format(new Date(ms))
}

function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

type TimerUrgency = 'green' | 'amber' | 'orange' | 'red' | 'expired'

function getUrgency(remainingMs: number, endingSoonMinutes: number): TimerUrgency {
  if (remainingMs <= 0) return 'expired'
  const minutesLeft = remainingMs / 60000
  if (minutesLeft <= 1) return 'red'
  if (minutesLeft <= 5) return 'orange'
  if (minutesLeft <= endingSoonMinutes) return 'amber'
  return 'green'
}

function playSoftChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    if (ctx.state === 'suspended') {
      void ctx.close()
      return
    }
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime)
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.46)
    window.setTimeout(() => void ctx.close(), 600)
  } catch {
    // Ignore autoplay/audio restrictions gracefully
  }
}

function GlobalRoomStatusCard({
  roomStatus,
  syncedNowMs,
  fetchError,
  onRetry,
}: {
  roomStatus: GlobalRoomStatus | undefined
  syncedNowMs: number
  fetchError: string | null
  onRetry: () => void
}) {
  if (!roomStatus) {
    return (
      <section className="cm-card" aria-label="Live Meeting Status">
        <span className="cm-eyebrow">
          <Clock size={15} aria-hidden="true" />
          Live Meeting Status
        </span>
        <h2 className="cm-title">No Active or Upcoming Meeting</h2>
        <p className="cm-room-note">
          Your team has no confirmed meetings in progress or queued right now.
        </p>
        {fetchError && (
          <div className="cm-stale-banner" role="alert" style={{ marginTop: '0.75rem' }}>
            <span>{fetchError}</span>
            <button type="button" className="cm-retry-btn" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}
      </section>
    )
  }

  if (roomStatus.status === 'IN_PROGRESS') {
    const endMs = roomStatus.end_time ? Date.parse(roomStatus.end_time) : Number.NaN
    const remainingMs = Number.isFinite(endMs)
      ? Math.max(0, endMs - syncedNowMs)
      : (roomStatus.remaining_seconds ?? 0) * 1000
    return (
      <section
        className="cm-card cm-card--occupied"
        aria-label="Meeting Room Occupied"
      >
        <div className="cm-header">
          <div>
            <span className="cm-eyebrow">
              <Clock size={15} aria-hidden="true" />
              Live Room Status
            </span>
            <h2 className="cm-title">Meeting Room Occupied</h2>
            <div className="cm-meta">
              {roomStatus.team_name && (
                <span>
                  Current Team: <strong>{roomStatus.team_name}</strong>
                </span>
              )}
              {roomStatus.start_time && roomStatus.end_time && (
                <span>
                  {formatDhakaTime(roomStatus.start_time)} –{' '}
                  {formatDhakaTime(roomStatus.end_time)} (Asia/Dhaka)
                </span>
              )}
            </div>
            <p className="cm-room-note">
              Another team is currently using the meeting room. Controls are
              restricted to that team and administrators.
            </p>
          </div>
          <div className="cm-badges">
            <span className="cm-badge cm-badge--in-progress">IN PROGRESS</span>
          </div>
        </div>

        <div className="cm-timer-row" style={{ marginBottom: fetchError ? '0.75rem' : 0 }}>
          <div>
            <span className="cm-timer-label">Remaining Meeting Time</span>
            <span className="cm-timer-value">{formatCountdown(remainingMs)}</span>
          </div>
        </div>

        {fetchError && (
          <div className="cm-stale-banner" role="alert">
            <span>Live room status may be outdated — {fetchError}</span>
            <button type="button" className="cm-retry-btn" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}
      </section>
    )
  }

  if (roomStatus.status === 'RESERVED') {
    return (
      <section
        className="cm-card cm-card--amber"
        aria-label="Meeting Room Reserved"
      >
        <div className="cm-header" style={{ marginBottom: fetchError ? '0.75rem' : 0 }}>
          <div>
            <span className="cm-eyebrow">
              <Clock size={15} aria-hidden="true" />
              Live Room Status
            </span>
            <h2 className="cm-title">Meeting Room Reserved</h2>
            <div className="cm-meta">
              {roomStatus.team_name && (
                <span>
                  Current Team: <strong>{roomStatus.team_name}</strong>
                </span>
              )}
              {roomStatus.start_time && roomStatus.end_time && (
                <span>
                  {formatDhakaTime(roomStatus.start_time)} –{' '}
                  {formatDhakaTime(roomStatus.end_time)} (Asia/Dhaka)
                </span>
              )}
            </div>
            <p className="cm-room-note">Meeting has not started yet.</p>
          </div>
          <div className="cm-badges">
            <span className="cm-badge cm-badge--reserved">RESERVED</span>
          </div>
        </div>

        {fetchError && (
          <div className="cm-stale-banner" role="alert">
            <span>Live room status may be outdated — {fetchError}</span>
            <button type="button" className="cm-retry-btn" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}
      </section>
    )
  }

  return (
    <section
      className="cm-card cm-card--green"
      aria-label="Meeting Room Available"
    >
      <div className="cm-header" style={{ marginBottom: fetchError ? '0.75rem' : 0 }}>
        <div>
          <span className="cm-eyebrow">
            <CheckCircle2 size={15} aria-hidden="true" />
            Live Room Status
          </span>
          <h2 className="cm-title">Meeting Room Available</h2>
          <p className="cm-room-note">
            The shared meeting room is not currently occupied.
          </p>
        </div>
        <div className="cm-badges">
          <span className="cm-badge cm-badge--available">AVAILABLE</span>
        </div>
      </div>

      {fetchError && (
        <div className="cm-stale-banner" role="alert">
          <span>Live room status may be outdated — {fetchError}</span>
          <button type="button" className="cm-retry-btn" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </section>
  )
}

export function CurrentMeetingCard() {
  const { user } = useAuth()
  const [data, setData] = useState<CurrentMeetingData | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [isLoading, setIsLoading] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [selectedUpcomingId, setSelectedUpcomingId] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [extendModalOpen, setExtendModalOpen] = useState(false)
  const [isModifyingPending, setIsModifyingPending] = useState(false)
  const [requestedMinutes, setRequestedMinutes] = useState(10)
  const [extensionNote, setExtensionNote] = useState('')

  const warnedRef = useRef<{ endingSoon: boolean; expired: boolean }>({
    endingSoon: false,
    expired: false,
  })
  const lastExtSnapshotRef = useRef<string | null>(null)
  const inFlightRef = useRef(false)
  const globalZeroRef = useRef<string | null>(null)

  const fetchCurrentMeeting = useCallback(async (signal?: AbortSignal) => {
    if (inFlightRef.current && !signal) return
    inFlightRef.current = true
    try {
      const result = await bookingApi.getCurrentMeeting(signal)
      if (signal?.aborted) return
      const parsedServer = Date.parse(result.server_time)
      if (Number.isFinite(parsedServer)) {
        setServerOffsetMs(parsedServer - Date.now())
      }
      const nextActive = result.active_meeting
      const ext = nextActive?.latest_extension ?? nextActive?.pending_extension
      const snapshot = ext ? `${nextActive?.id}:${ext.id}:${ext.status}` : null
      if (
        lastExtSnapshotRef.current !== null &&
        snapshot !== lastExtSnapshotRef.current
      ) {
        setFeedback(null)
      }
      lastExtSnapshotRef.current = snapshot
      setFetchError(null)
      setData(result)
    } catch (err) {
      if (!signal?.aborted) {
        const msg = getTeamRequestsErrorMessage(
          err,
          'Unable to load current meeting status.',
        )
        setFetchError(msg)
      }
    } finally {
      inFlightRef.current = false
      if (!signal?.aborted) {
        setIsLoading(false)
      }
    }
  }, [])

  const hasPendingExtension = Boolean(data?.active_meeting?.pending_extension)
  const pollIntervalMs = hasPendingExtension ? 7000 : 30000

  useEffect(() => {
    const controller = new AbortController()
    const initId = window.setTimeout(() => {
      void fetchCurrentMeeting(controller.signal)
    }, 0)
    const pollId = window.setInterval(() => {
      void fetchCurrentMeeting()
    }, pollIntervalMs)

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchCurrentMeeting()
      }
    }
    window.addEventListener('focus', handleFocusOrVisible)
    document.addEventListener('visibilitychange', handleFocusOrVisible)

    return () => {
      window.clearTimeout(initId)
      controller.abort()
      window.clearInterval(pollId)
      window.removeEventListener('focus', handleFocusOrVisible)
      document.removeEventListener('visibilitychange', handleFocusOrVisible)
    }
  }, [fetchCurrentMeeting, pollIntervalMs])

  useEffect(() => {
    const tickId = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(tickId)
  }, [])

  const active: Booking | null = data?.active_meeting ?? null
  const canActOnTeamBooking = (booking: Booking | null): boolean =>
    Boolean(
      booking &&
        user &&
        (user.role === 'ADMIN' ||
          (user.team_id !== null && user.team_id === booking.team_id)),
    )
  const upcomingList = data?.upcoming_meetings?.length
    ? data.upcoming_meetings
    : data?.upcoming_meeting
      ? [data.upcoming_meeting]
      : []
  const upcoming: Booking | null =
    upcomingList.find((item) => item.id === selectedUpcomingId) ??
    upcomingList[0] ??
    null
  const policies = data?.policies

  const syncedNowMs = nowMs + serverOffsetMs
  const activeRemainingMs = active
    ? Date.parse(active.end_time) - syncedNowMs
    : 0
  const roomStatus = data?.room_status
  const endingSoonMinutes = policies?.ending_soon_minutes ?? 10
  const urgency = active
    ? getUrgency(activeRemainingMs, endingSoonMinutes)
    : 'green'

  useEffect(() => {
    if (
      !active &&
      roomStatus?.status === 'IN_PROGRESS' &&
      roomStatus.end_time
    ) {
      const endMs = Date.parse(roomStatus.end_time)
      if (Number.isFinite(endMs) && endMs <= syncedNowMs) {
        const key = `${roomStatus.start_time}:${roomStatus.end_time}`
        if (globalZeroRef.current !== key) {
          globalZeroRef.current = key
          void fetchCurrentMeeting()
        }
      }
    } else {
      globalZeroRef.current = null
    }
  }, [active, roomStatus, syncedNowMs, fetchCurrentMeeting])

  useEffect(() => {
    if (!active || !active.actual_start_time) {
      warnedRef.current = { endingSoon: false, expired: false }
      return
    }
    if (urgency === 'amber' || urgency === 'orange' || urgency === 'red') {
      if (!warnedRef.current.endingSoon) {
        warnedRef.current.endingSoon = true
        if (!isMuted) playSoftChime()
      }
    } else if (urgency === 'expired') {
      if (!warnedRef.current.expired) {
        warnedRef.current.expired = true
        if (!isMuted) playSoftChime()
      }
    }
  }, [active, urgency, isMuted])

  const handleCheckIn = async (bookingId: number) => {
    setIsCheckingIn(true)
    setFeedback(null)
    try {
      const attendance = await checkInBooking(bookingId)
      setData((prev) =>
        prev && prev.active_meeting && prev.active_meeting.id === bookingId
          ? {
              ...prev,
              active_meeting: {
                ...prev.active_meeting,
                my_attendance_status: attendance.status,
              },
            }
          : prev,
      )
      setFeedback({ type: 'success', text: 'Checked in successfully.' })
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getTeamRequestsErrorMessage(err, 'Unable to check in right now.'),
      })
    } finally {
      setIsCheckingIn(false)
    }
  }

  const handleStart = async (bookingId: number) => {
    setIsBusy(true)
    setFeedback(null)
    try {
      await bookingApi.startMeeting(bookingId)
      setFeedback({
        type: 'success',
        text: 'Meeting started. Live countdown is now active.',
      })
      await fetchCurrentMeeting()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getTeamRequestsErrorMessage(err, 'Unable to start meeting.'),
      })
    } finally {
      setIsBusy(false)
    }
  }

  const handleFinish = async (bookingId: number) => {
    setIsBusy(true)
    setFeedback(null)
    try {
      const updated = await bookingApi.finishMeeting(bookingId)
      setFeedback({
        type: 'success',
        text: updated.released_early
          ? 'Meeting finished early and remaining room slot released.'
          : 'Meeting marked as finished.',
      })
      await fetchCurrentMeeting()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getTeamRequestsErrorMessage(err, 'Unable to finish meeting.'),
      })
    } finally {
      setIsBusy(false)
    }
  }

  const openExtendModal = (modify: boolean) => {
    if (!active || !policies) return
    const remainingCap = Math.max(
      1,
      policies.max_cumulative_extension_minutes -
        active.cumulative_extension_minutes,
    )
    const defaultMin = modify && active.pending_extension
      ? active.pending_extension.requested_minutes
      : Math.min(policies.extension_presets[1] ?? 10, remainingCap)
    setRequestedMinutes(defaultMin)
    setExtensionNote(
      modify && active.pending_extension ? active.pending_extension.note : '',
    )
    setIsModifyingPending(modify)
    setExtendModalOpen(true)
  }

  const handleSubmitExtension = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!active) return
    setIsBusy(true)
    setFeedback(null)
    try {
      const result =
        isModifyingPending && active.pending_extension
          ? await bookingApi.modifyExtension(
              active.id,
              active.pending_extension.id,
              {
                requested_minutes: requestedMinutes,
                note: extensionNote.trim(),
              },
            )
          : await bookingApi.requestExtension(active.id, {
              requested_minutes: requestedMinutes,
              note: extensionNote.trim(),
            })

      setExtendModalOpen(false)
      if (result.auto_approved) {
        setFeedback({
          type: 'success',
          text: `Meeting extended by +${requestedMinutes}m automatically (no conflicts).`,
        })
      } else {
        setFeedback(null)
      }
      await fetchCurrentMeeting()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getTeamRequestsErrorMessage(
          err,
          'Unable to submit extension request.',
        ),
      })
    } finally {
      setIsBusy(false)
    }
  }

  const handleWithdrawPending = async () => {
    if (!active?.pending_extension) return
    setIsBusy(true)
    setFeedback(null)
    try {
      await bookingApi.withdrawExtension(active.id, active.pending_extension.id)
      setFeedback({
        type: 'success',
        text: 'Pending extension request withdrawn.',
      })
      await fetchCurrentMeeting()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getTeamRequestsErrorMessage(
          err,
          'Unable to withdraw extension request.',
        ),
      })
    } finally {
      setIsBusy(false)
    }
  }

  if (isLoading) {
    return (
      <section className="cm-card" aria-label="Current Meeting">
        <span className="cm-eyebrow">
          <Clock size={15} aria-hidden="true" />
          Current Meeting
        </span>
        <p style={{ margin: 0, color: '#64748b' }}>
          Checking live room status...
        </p>
      </section>
    )
  }

  if (!data && fetchError) {
    return (
      <section className="cm-card cm-card--red" aria-label="Live Meeting Status Error">
        <span className="cm-eyebrow">
          <AlertTriangle size={15} aria-hidden="true" />
          Live Meeting Status Unavailable
        </span>
        <h2 className="cm-title">Unable to Load Room Status</h2>
        <p className="cm-room-note">{fetchError}</p>
        <div style={{ marginTop: '0.85rem' }}>
          <button
            type="button"
            className="cm-btn cm-btn--secondary"
            onClick={() => void fetchCurrentMeeting()}
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  if (!active && !upcoming) {
    return (
      <div className="cm-stack">
        <GlobalRoomStatusCard
          roomStatus={roomStatus}
          syncedNowMs={syncedNowMs}
          fetchError={fetchError}
          onRetry={() => void fetchCurrentMeeting()}
        />
        {feedback && (
          <div className={`cm-feedback cm-feedback--${feedback.type}`}>
            {feedback.text}
          </div>
        )}
      </div>
    )
  }

  if (!active && upcoming) {
    const msUntilStart = Date.parse(upcoming.start_time) - syncedNowMs
    const isBeforeScheduledStart = msUntilStart > 0
    const canStartNow = upcoming.can_start ?? !isBeforeScheduledStart
    const isEarlyStart = upcoming.is_early_start ?? isBeforeScheduledStart
    return (
      <div className="cm-stack">
        {roomStatus && (
          <GlobalRoomStatusCard
            roomStatus={roomStatus}
            syncedNowMs={syncedNowMs}
            fetchError={fetchError}
            onRetry={() => void fetchCurrentMeeting()}
          />
        )}
        <section className="cm-card cm-card--green" aria-label="Upcoming Meeting">
        <div className="cm-header">
          <div>
            <span className="cm-eyebrow">
              <Clock size={15} aria-hidden="true" />
              Next Scheduled Meeting
            </span>
            <h2 className="cm-title">{upcoming.purpose}</h2>
            <div className="cm-meta">
              <span>{upcoming.team_name}</span>
              <span>
                {formatDhakaTime(upcoming.start_time)} –{' '}
                {formatDhakaTime(upcoming.end_time)} (Asia/Dhaka)
              </span>
            </div>
            {upcomingList.length > 1 && (
              <div style={{ marginTop: '0.5rem' }}>
                <label htmlFor="cm-upcoming-select" style={{ fontSize: '0.78rem', marginRight: '0.4rem' }}>
                  Select upcoming booking:
                </label>
                <select
                  id="cm-upcoming-select"
                  value={upcoming.id}
                  onChange={(e) => setSelectedUpcomingId(Number(e.target.value))}
                  style={{ fontSize: '0.82rem', padding: '0.2rem 0.45rem', borderRadius: '6px' }}
                >
                  {upcomingList.map((u) => (
                    <option key={u.id} value={u.id}>
                      #{u.id} · {u.purpose} ({formatDhakaTime(u.start_time)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="cm-badges">
            <span className="cm-badge cm-badge--extended">
              {getLifecycleStatusLabel(getBookingDisplayStatus(upcoming, syncedNowMs))}
            </span>
            {upcoming.rescheduled_count > 0 && (
              <span className="cm-badge cm-badge--rescheduled">
                Rescheduled
              </span>
            )}
          </div>
        </div>

        <div className="cm-timer-row">
          <div>
            <span className="cm-timer-label">Starts In</span>
            <span className="cm-timer-value cm-timer-value--green">
              {formatCountdown(msUntilStart)}
            </span>
          </div>
          {canActOnTeamBooking(upcoming) && (
            <button
              type="button"
              className="cm-btn cm-btn--success"
              disabled={isBusy || !canStartNow}
              onClick={() => void handleStart(upcoming.id)}
              title={upcoming.start_blocked_reason ?? undefined}
            >
              <Play size={16} aria-hidden="true" />
              {isEarlyStart ? 'Start Early' : 'Start Meeting'}
            </button>
          )}
        </div>

        {isBeforeScheduledStart && (
          <div
            className={`cm-feedback ${canStartNow ? 'cm-feedback--success' : 'cm-feedback--error'}`}
            role="status"
          >
            {canStartNow
              ? 'Meeting room is available. You can start your meeting early.'
              : upcoming.start_blocked_reason ||
                'Early start is unavailable because the room has a conflicting reservation.'}
          </div>
        )}

        {feedback && (
          <div className={`cm-feedback cm-feedback--${feedback.type}`}>
            {feedback.text}
          </div>
        )}
      </section>
      </div>
    )
  }

  // Active meeting view
  const started = Boolean(active?.actual_start_time)
  const remainingAllowance = policies
    ? Math.max(
        0,
        policies.max_cumulative_extension_minutes -
          (active?.cumulative_extension_minutes ?? 0),
      )
    : 0
  const canExtend =
    started &&
    activeRemainingMs > 0 &&
    remainingAllowance > 0 &&
    !active?.pending_extension

  const activeDisplayStatus = active
    ? getBookingDisplayStatus(active, syncedNowMs)
    : 'CONFIRMED'

  return (
    <section
      className={`cm-card cm-card--${started ? urgency : 'green'}`}
      aria-label="Current Meeting"
    >
      <div className="cm-header">
        <div>
          <span className="cm-eyebrow">
            <Clock size={15} aria-hidden="true" />
            {activeDisplayStatus === 'FINISHED'
              ? 'Meeting Time Ended'
              : started
                ? 'Meeting In Progress'
                : 'Ready To Start'}
          </span>
          <h2 className="cm-title">{active?.purpose}</h2>
          <div className="cm-meta">
            <span>{active?.team_name}</span>
            <span>
              Occupied:{' '}
              {active ? formatDhakaTime(active.start_time) : ''} –{' '}
              {active ? formatDhakaTime(active.end_time) : ''} (Asia/Dhaka)
            </span>
            {active?.actual_start_time && (
              <span>
                Actual start: {formatDhakaTime(active.actual_start_time)}
                {typeof active.started_early_minutes === 'number' &&
                active.started_early_minutes > 0
                  ? ` (Started ${formatMinutesCompact(active.started_early_minutes)} early)`
                  : ''}
              </span>
            )}
            {active?.actual_start_time && active.started_by && (
              <span>
                Started by:{' '}
                <strong>{active.started_by.full_name || active.started_by.username}</strong>
              </span>
            )}
            {active?.effective_scheduled_start_time &&
              active.effective_scheduled_start_time !== active.start_time && (
                <span>
                  Scheduled: {formatDhakaTime(active.effective_scheduled_start_time)} –{' '}
                  {formatDhakaTime(active.effective_scheduled_end_time || active.end_time)}
                </span>
              )}
            {active?.original_end_time &&
              active.original_end_time !== active.end_time && (
                <span>
                  Original end: {formatDhakaTime(active.original_end_time)}
                </span>
              )}
          </div>
        </div>

        <div className="cm-badges">
          <span className="cm-badge cm-badge--extended">
            {getLifecycleStatusLabel(activeDisplayStatus)}
          </span>
          {(active?.cumulative_extension_minutes ?? 0) > 0 && (
            <span className="cm-badge cm-badge--extended">
              +{active?.cumulative_extension_minutes}m Extended
            </span>
          )}
          {(active?.rescheduled_count ?? 0) > 0 && (
            <span className="cm-badge cm-badge--rescheduled">
              Rescheduled ({active?.rescheduled_count}x)
            </span>
          )}
          {active?.pending_extension && (
            <span className="cm-badge cm-badge--pending">
              Pending +{active.pending_extension.requested_minutes}m
            </span>
          )}
          <button
            type="button"
            className="cm-btn cm-btn--secondary"
            style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? 'Unmute warning sound' : 'Mute warning sound'}
          >
            {isMuted ? <BellOff size={14} /> : <Bell size={14} />}
            {isMuted ? 'Muted' : 'Sound On'}
          </button>
        </div>
      </div>

      <div className="cm-timer-row">
        <div>
          <span className="cm-timer-label">
            {urgency === 'expired' ? 'Authorized Time' : 'Time Remaining'}
          </span>
          <span className={`cm-timer-value cm-timer-value--${urgency}`}>
            {formatCountdown(activeRemainingMs)}
          </span>
        </div>

        <div className="cm-actions">
          {active &&
            activeDisplayStatus === 'IN_PROGRESS' &&
            (user?.role === 'ADMIN' || user?.team_id === active.team_id) &&
            (active.my_attendance_status === 'PRESENT' ? (
              <span className="cm-attendance-badge is-present">
                <CheckCircle2 size={14} aria-hidden="true" />
                Checked In
              </span>
            ) : (
              <button
                type="button"
                className="cm-btn cm-btn--checkin"
                disabled={isBusy || isCheckingIn}
                onClick={() => void handleCheckIn(active.id)}
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                {isCheckingIn ? 'Checking in...' : 'Check In'}
              </button>
            ))}

          {canActOnTeamBooking(active) && !started && active && (
            <button
              type="button"
              className="cm-btn cm-btn--success"
              disabled={isBusy}
              onClick={() => void handleStart(active.id)}
            >
              <Play size={16} aria-hidden="true" />
              Start Meeting
            </button>
          )}

          {canActOnTeamBooking(active) && started && active && (
            <>
              <button
                type="button"
                className="cm-btn cm-btn--primary"
                disabled={isBusy || !canExtend}
                onClick={() => openExtendModal(false)}
                title={
                  remainingAllowance <= 0
                    ? 'Maximum cumulative extension reached'
                    : undefined
                }
              >
                <PlusCircle size={16} aria-hidden="true" />
                Extend Meeting
              </button>

              <button
                type="button"
                className="cm-btn cm-btn--danger"
                disabled={isBusy}
                onClick={() => void handleFinish(active.id)}
              >
                <Square size={15} aria-hidden="true" />
                {activeRemainingMs > 0 ? 'Finish Early' : 'Finish Meeting'}
              </button>
            </>
          )}
        </div>
      </div>

      {started && (urgency === 'amber' || urgency === 'orange' || urgency === 'red') && (
        <div
          className={`cm-warning-banner ${
            urgency === 'red' ? 'cm-warning-banner--critical' : ''
          }`}
        >
          <AlertTriangle size={17} aria-hidden="true" />
          <span>
            Meeting ending soon ({Math.ceil(activeRemainingMs / 60000)}m left).
            Wrap up or request an extension now.
          </span>
        </div>
      )}

      {started && urgency === 'expired' && (
        <div className="cm-warning-banner cm-warning-banner--critical">
          <AlertTriangle size={17} aria-hidden="true" />
          <span>
            Authorized meeting time has ended. Please finish the meeting so the
            room is released cleanly.
          </span>
        </div>
      )}

      {active?.latest_extension && active.latest_extension.status === 'PENDING' && (
        <div
          className="cm-decision-banner cm-decision-banner--pending"
          role="status"
          aria-live="polite"
        >
          <div className="cm-decision-body">
            <span className="cm-decision-title">
              Extension Request Pending (+
              {active.latest_extension.requested_minutes}m)
            </span>
            <span className="cm-decision-detail">
              Waiting for administrator approval. Proposed end time:{' '}
              {formatDhakaTime(active.latest_extension.proposed_end_time)}.
              {active.latest_extension.note
                ? ` Note: "${active.latest_extension.note}"`
                : ''}
            </span>
          </div>
          <div className="cm-actions">
            <button
              type="button"
              className="cm-btn cm-btn--secondary"
              disabled={isBusy}
              onClick={() => openExtendModal(true)}
            >
              Modify
            </button>
            <button
              type="button"
              className="cm-btn cm-btn--danger"
              disabled={isBusy}
              onClick={() => void handleWithdrawPending()}
            >
              Withdraw
            </button>
          </div>
        </div>
      )}

      {active?.latest_extension && active.latest_extension.status === 'APPROVED' && (
        <div
          className="cm-decision-banner cm-decision-banner--approved"
          role="status"
          aria-live="polite"
        >
          <div className="cm-decision-body">
            <span className="cm-decision-title">
              Extension Request Approved (+
              {active.latest_extension.requested_minutes}m)
            </span>
            <span className="cm-decision-detail">
              Updated authorized meeting end time:{' '}
              <strong>{formatDhakaTime(active.end_time)} (Asia/Dhaka)</strong>.
              {active.latest_extension.decision_note
                ? ` Note: "${active.latest_extension.decision_note}"`
                : ''}
            </span>
          </div>
        </div>
      )}

      {active?.latest_extension && active.latest_extension.status === 'REJECTED' && (
        <div
          className="cm-decision-banner cm-decision-banner--rejected"
          role="status"
          aria-live="polite"
        >
          <div className="cm-decision-body">
            <span className="cm-decision-title">
              Extension Request Rejected (+
              {active.latest_extension.requested_minutes}m)
            </span>
            <span className="cm-decision-detail">
              Reason:{' '}
              <strong>
                {active.latest_extension.decision_note ||
                  'Rejected by administrator.'}
              </strong>{' '}
              · Existing authorized end time (
              {formatDhakaTime(active.end_time)}) remains unchanged.
            </span>
          </div>
        </div>
      )}

      {active?.latest_extension && active.latest_extension.status === 'WITHDRAWN' && (
        <div
          className="cm-decision-banner cm-decision-banner--withdrawn"
          role="status"
          aria-live="polite"
        >
          <div className="cm-decision-body">
            <span className="cm-decision-title">
              Extension Request Withdrawn (+
              {active.latest_extension.requested_minutes}m)
            </span>
            <span className="cm-decision-detail">
              The pending extension request was withdrawn. Authorized end time:{' '}
              {formatDhakaTime(active.end_time)}.
            </span>
          </div>
        </div>
      )}

      {active?.latest_extension && active.latest_extension.status === 'EXPIRED' && (
        <div
          className="cm-decision-banner cm-decision-banner--expired"
          role="status"
          aria-live="polite"
        >
          <div className="cm-decision-body">
            <span className="cm-decision-title">
              Extension Request Expired (+
              {active.latest_extension.requested_minutes}m)
            </span>
            <span className="cm-decision-detail">
              The extension request expired before approval. Authorized end time:{' '}
              {formatDhakaTime(active.end_time)}.
            </span>
          </div>
        </div>
      )}

      {feedback && (
        <div className={`cm-feedback cm-feedback--${feedback.type}`}>
          {feedback.type === 'success' && (
            <CheckCircle2
              size={15}
              style={{ verticalAlign: 'middle', marginRight: '0.35rem' }}
            />
          )}
          {feedback.text}
        </div>
      )}

      {started && active && (
        <MeetingNotesEditor
          key={`${user?.id ?? 'anon'}:${active.id}`}
          bookingId={active.id}
          meetingTitle={active.purpose}
          compact
        />
      )}

      {extendModalOpen && active && policies && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cm-modal">
            <h3>
              {isModifyingPending ? 'Modify Extension Request' : 'Extend Meeting'}
            </h3>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#475569' }}>
              Remaining cumulative allowance: {remainingAllowance} minutes.
              Conflict-free extensions auto-approve immediately.
            </p>

            <form onSubmit={(e) => void handleSubmitExtension(e)}>
              <div className="cm-presets">
                {policies.extension_presets
                  .filter((p) => p <= remainingAllowance)
                  .map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`cm-preset-btn ${
                        requestedMinutes === preset
                          ? 'cm-preset-btn--active'
                          : ''
                      }`}
                      onClick={() => setRequestedMinutes(preset)}
                    >
                      +{preset}m
                    </button>
                  ))}
              </div>

              <div className="cm-field">
                <label htmlFor="ext-minutes">Extension Minutes</label>
                <input
                  id="ext-minutes"
                  type="number"
                  min={1}
                  max={remainingAllowance}
                  value={requestedMinutes}
                  onChange={(e) =>
                    setRequestedMinutes(Math.max(1, Number(e.target.value) || 1))
                  }
                  required
                />
              </div>

              <div className="cm-field">
                <label htmlFor="ext-note">Note (optional)</label>
                <textarea
                  id="ext-note"
                  rows={2}
                  maxLength={500}
                  value={extensionNote}
                  onChange={(e) => setExtensionNote(e.target.value)}
                  placeholder="Reason for extending..."
                />
              </div>

              <div className="cm-modal-actions">
                <button
                  type="button"
                  className="cm-btn cm-btn--secondary"
                  onClick={() => setExtendModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="cm-btn cm-btn--primary"
                  disabled={isBusy}
                >
                  {isModifyingPending ? 'Update Request' : 'Submit Extension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
