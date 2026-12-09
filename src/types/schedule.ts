import type {
  Booking,
  BookingLifecycleState,
  LifecycleDisplayStatus,
} from './booking'

export interface ScheduleBooking {
  id: number
  team_id: number
  team_name: string
  purpose: string
  start_time: string
  end_time: string
  original_start_time: string | null
  original_end_time: string | null
  actual_start_time: string | null
  actual_finish_time: string | null
  scheduled_start_before_early_start?: string | null
  scheduled_end_before_early_finish?: string | null
  released_early: boolean
  cumulative_extension_minutes: number
  rescheduled_count: number
  lifecycle_state: BookingLifecycleState
  lifecycle_status?: LifecycleDisplayStatus
  effective_scheduled_start_time?: string | null
  effective_scheduled_end_time?: string | null
  effective_completion_time?: string | null
  completion_time_source?: 'RECORDED' | 'SCHEDULED_END' | null
  actual_duration_minutes?: number | null
  time_saved_minutes?: number | null
  started_early_minutes?: number | null
  has_pending_extension: boolean
  status: 'APPROVED'
}

export interface ScheduleData {
  server_time?: string
  start_date: string
  end_date: string
  count: number
  bookings: ScheduleBooking[]
  own_team_requests?: Booking[]
}

export type ScheduleView = 'day' | 'week'

export interface ScheduleDateRange {
  startDate: string
  endDate: string
}

export interface AvailableSlot {
  type: 'available'
  start: number
  end: number
}

export interface BookedSlot {
  type: 'booked'
  start: number
  end: number
  booking: ScheduleBooking
}

export type ScheduleSlot =
  | AvailableSlot
  | BookedSlot