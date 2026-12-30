export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'AWAITING_RESCHEDULE'

export type RescheduleRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'SUPERSEDED'
  | 'EXPIRED'

export interface MeetingRescheduleRequest {
  id: number
  booking_id: number
  requested_by_id: number
  requested_by_username: string
  original_start_time: string
  original_end_time: string
  requested_start_time: string
  requested_end_time: string
  reason: string
  priority_requested: boolean
  version: number
  status: RescheduleRequestStatus
  approved_start_time: string | null
  approved_end_time: string | null
  decided_by_id: number | null
  decided_by_username: string | null
  decision_note: string
  decided_at: string | null
  created_at: string
  updated_at: string
}

export interface RescheduleConflictItem {
  booking_id: number
  team_id: number
  team_name: string
  start_time: string
  end_time: string
  duration_minutes: number
  is_protected: boolean
  protection_reason: string
  purpose?: string
  requester_username?: string
}

export interface RescheduleAlternativeSlot {
  start_time: string
  end_time: string
  duration_minutes: number
}

export interface RescheduleAvailabilityData {
  is_available: boolean
  has_protected_conflict: boolean
  target_start_time: string
  target_end_time: string
  duration_minutes: number
  conflicts: RescheduleConflictItem[]
  alternatives: RescheduleAlternativeSlot[]
  preview_hash: string
}

export type BookingLifecycleState =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'ENDING_SOON'
  | 'TIME_EXPIRED'
  | 'FINISHED'

export type LifecycleDisplayStatus =
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'EARLY_FINISHED'
  | 'NOT_ATTENDED'
  | 'PENDING'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'AWAITING_RESCHEDULE'

export type ExtensionRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED'

export type ExtensionApprovalMode = 'NONE' | 'AUTO' | 'ADMIN'

export interface MeetingExtensionRequest {
  id: number
  booking_id: number
  requested_by_id: number
  requested_by_username: string
  requested_minutes: number
  note: string
  status: ExtensionRequestStatus
  approval_mode: ExtensionApprovalMode
  auto_approved: boolean
  previous_end_time: string
  proposed_end_time: string
  decided_by_id: number | null
  decided_by_username: string | null
  decision_note: string
  decided_at: string | null
  created_at: string
  updated_at: string
}

export interface LifecyclePolicies {
  extension_presets: number[]
  max_cumulative_extension_minutes: number
  max_reschedule_delay_minutes: number
  ending_soon_minutes: number
  reschedule_same_local_day: boolean
}

export type BookingStatusFilter =
  | 'ALL'
  | BookingStatus
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'FINISHED'
  | 'EARLY_FINISHED'
  | 'NOT_ATTENDED'

export interface CreateBookingPayload {
  purpose: string
  start_time: string
  end_time: string
  notes?: string
}

export interface Booking {
  id: number
  team_id: number
  team_name: string
  requester_id: number
  requester_username: string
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
  can_start?: boolean
  is_early_start?: boolean
  start_blocked_reason?: string | null
  my_attendance_status?: AttendanceStatus | null
  started_by?: LifecycleActor | null
  finished_by?: LifecycleActor | null
  latest_extension_requested_by?: LifecycleActor | null
  pending_extension: MeetingExtensionRequest | null
  latest_extension?: MeetingExtensionRequest | null
  pending_reschedule?: MeetingRescheduleRequest | null
  latest_reschedule?: MeetingRescheduleRequest | null
  expired_at?: string | null
  status: BookingStatus
  notes: string
  decision_note: string
  created_at: string
  updated_at: string
}

export type GlobalRoomStatusCode = 'IN_PROGRESS' | 'RESERVED' | 'AVAILABLE'

export interface GlobalRoomStatus {
  status: GlobalRoomStatusCode
  is_occupied: boolean
  team_name: string | null
  is_own_team: boolean
  start_time: string | null
  end_time: string | null
  lifecycle_status: GlobalRoomStatusCode
  remaining_seconds: number | null
}

export interface CurrentMeetingData {
  server_time: string
  active_meeting: Booking | null
  upcoming_meeting: Booking | null
  upcoming_meetings?: Booking[]
  room_status?: GlobalRoomStatus
  policies: LifecyclePolicies
}

export interface ExtensionRescheduleShift {
  booking_id: number
  team_id: number
  team_name: string
  purpose: string
  old_start_time: string
  old_end_time: string
  new_start_time: string
  new_end_time: string
  delay_minutes: number
}

export interface ExtensionImpactPreview {
  is_conflict_free: boolean
  is_feasible: boolean
  block_reason: string | null
  previous_end_time: string
  proposed_end_time: string
  affected_count: number
  max_delay_minutes: number
  preview_hash: string
  affected_bookings: ExtensionRescheduleShift[]
}

export interface CreateBookingData {
  booking: Booking
}

export interface TeamRequestsData {
  server_time?: string
  team_id: number
  team_name: string
  count: number
  requests: Booking[]
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT'

export interface AttendanceActor {
  id: number
  username: string
  full_name: string
}

export interface LifecycleActor {
  id: number | null
  username: string
  full_name: string
}

export interface AttendanceRecord {
  id: number
  booking_id: number
  user_id: number | null
  username: string
  full_name: string
  status: AttendanceStatus
  checked_in_at: string | null
  marked_by: AttendanceActor | null
  updated_at: string | null
}

export interface AdminBookingAttendanceData {
  booking_id: number
  team_id: number
  team_name: string
  count: number
  attendances: AttendanceRecord[]
}