export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'

export type BookingLifecycleState =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'ENDING_SOON'
  | 'TIME_EXPIRED'
  | 'FINISHED'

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
  released_early: boolean
  cumulative_extension_minutes: number
  rescheduled_count: number
  lifecycle_state: BookingLifecycleState
  pending_extension: MeetingExtensionRequest | null
  latest_extension?: MeetingExtensionRequest | null
  expired_at?: string | null
  status: BookingStatus
  notes: string
  decision_note: string
  created_at: string
  updated_at: string
}

export interface CurrentMeetingData {
  server_time: string
  active_meeting: Booking | null
  upcoming_meeting: Booking | null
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