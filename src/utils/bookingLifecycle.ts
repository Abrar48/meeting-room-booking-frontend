import type { LifecycleDisplayStatus } from '../types/booking'

export interface LifecycleTrackable {
  status: string
  start_time: string
  end_time: string
  original_start_time?: string | null
  original_end_time?: string | null
  actual_start_time?: string | null
  actual_finish_time?: string | null
  scheduled_start_before_early_start?: string | null
  scheduled_end_before_early_finish?: string | null
  released_early?: boolean
  lifecycle_status?: LifecycleDisplayStatus
  effective_scheduled_start_time?: string | null
  effective_scheduled_end_time?: string | null
  effective_completion_time?: string | null
  completion_time_source?: 'RECORDED' | 'SCHEDULED_END' | null
  actual_duration_minutes?: number | null
  time_saved_minutes?: number | null
  started_early_minutes?: number | null
}

export function formatMinutesCompact(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`
}

const dhakaTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

export function formatDhakaClock(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return '—'
  return dhakaTimeFormatter.format(new Date(ms))
}

export function getBookingDisplayStatus(
  item: LifecycleTrackable,
  nowMs = Date.now(),
): LifecycleDisplayStatus {
  if (item.lifecycle_status) {
    return item.lifecycle_status
  }
  if (item.status !== 'APPROVED') {
    return item.status as LifecycleDisplayStatus
  }
  if (item.released_early) {
    return 'EARLY_FINISHED'
  }
  if (item.actual_finish_time) {
    return 'FINISHED'
  }
  const endMs = Date.parse(item.end_time)
  if (item.actual_start_time) {
    return Number.isFinite(endMs) && nowMs >= endMs ? 'FINISHED' : 'IN_PROGRESS'
  }
  if (Number.isFinite(endMs) && nowMs >= endMs) {
    return 'NOT_ATTENDED'
  }
  return 'CONFIRMED'
}

export function getLifecycleStatusLabel(status: string): string {
  switch (status) {
    case 'APPROVED':
    case 'CONFIRMED':
      return 'CONFIRMED'
    case 'IN_PROGRESS':
      return 'IN PROGRESS'
    case 'FINISHED':
      return 'FINISHED'
    case 'EARLY_FINISHED':
      return 'EARLY FINISHED'
    case 'NOT_ATTENDED':
      return 'NOT ATTENDED'
    case 'AWAITING_RESCHEDULE':
      return 'AWAITING RESCHEDULE'
    default:
      return status.replace(/_/g, ' ')
  }
}

export function getLifecycleBadgeModifier(status: string): string {
  switch (status) {
    case 'APPROVED':
    case 'CONFIRMED':
      return 'is-confirmed'
    case 'IN_PROGRESS':
      return 'is-in-progress'
    case 'FINISHED':
      return 'is-finished'
    case 'EARLY_FINISHED':
      return 'is-early-finished'
    case 'NOT_ATTENDED':
      return 'is-not-attended'
    case 'PENDING':
      return 'is-pending'
    case 'REJECTED':
      return 'is-rejected'
    case 'CANCELLED':
      return 'is-cancelled'
    case 'EXPIRED':
      return 'is-expired'
    case 'AWAITING_RESCHEDULE':
      return 'is-awaiting'
    default:
      return 'is-cancelled'
  }
}

export function getLifecycleCalendarClass(status: string): string {
  if (status === 'APPROVED' || status === 'CONFIRMED') return 'status-approved'
  return `status-${status.toLowerCase()}`
}

export function matchesLifecycleFilter(
  item: LifecycleTrackable,
  filterValue: string,
  nowMs = Date.now(),
): boolean {
  if (filterValue === 'ALL') return true
  const displayStatus = getBookingDisplayStatus(item, nowMs)
  if (filterValue === 'APPROVED') {
    return item.status === 'APPROVED'
  }
  return displayStatus === filterValue
}

export function formatLifecycleTimeSummary(item: LifecycleTrackable): string | null {
  const display = getBookingDisplayStatus(item)
  if (display === 'NOT_ATTENDED') {
    return 'Meeting was not started.'
  }
  if (display === 'IN_PROGRESS') {
    if (!item.actual_start_time) return null
    const earlyNote =
      typeof item.started_early_minutes === 'number' && item.started_early_minutes > 0
        ? ` (${formatMinutesCompact(item.started_early_minutes)} early)`
        : ''
    return `Started at ${formatDhakaClock(item.actual_start_time)}${earlyNote}`
  }
  if (display === 'EARLY_FINISHED') {
    const finishText = item.actual_finish_time
      ? `Finished early at ${formatDhakaClock(item.actual_finish_time)}`
      : 'Finished early'
    const saved =
      typeof item.time_saved_minutes === 'number' && item.time_saved_minutes > 0
        ? ` · ${formatMinutesCompact(item.time_saved_minutes)} saved`
        : ''
    const dur =
      typeof item.actual_duration_minutes === 'number'
        ? ` (${formatMinutesCompact(item.actual_duration_minutes)} actual)`
        : ''
    const earlyStart =
      typeof item.started_early_minutes === 'number' && item.started_early_minutes > 0
        ? ` · Started ${formatMinutesCompact(item.started_early_minutes)} early`
        : ''
    return `${finishText}${saved}${dur}${earlyStart}`
  }
  if (display === 'FINISHED') {
    const comp = item.effective_completion_time || item.actual_finish_time || item.end_time
    const prefix =
      item.completion_time_source === 'SCHEDULED_END'
        ? 'Completed at scheduled end'
        : 'Finished at'
    const dur =
      typeof item.actual_duration_minutes === 'number'
        ? ` (${formatMinutesCompact(item.actual_duration_minutes)} actual)`
        : ''
    const earlyStart =
      typeof item.started_early_minutes === 'number' && item.started_early_minutes > 0
        ? ` · Started ${formatMinutesCompact(item.started_early_minutes)} early`
        : ''
    return `${prefix} ${formatDhakaClock(comp)}${dur}${earlyStart}`
  }
  return null
}
