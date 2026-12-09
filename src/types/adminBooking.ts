import type {
  BookingLifecycleState,
  BookingStatus,
  ExtensionApprovalMode,
  ExtensionRequestStatus,
  LifecycleDisplayStatus,
  MeetingExtensionRequest,
  MeetingRescheduleRequest,
  RescheduleRequestStatus,
} from './booking'

export interface AdminBookingRequester {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
}

export interface AdminBooking {
  id: number
  team_id: number
  team_name: string
  requester: AdminBookingRequester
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
  pending_extension: MeetingExtensionRequest | null
  pending_reschedule?: MeetingRescheduleRequest | null
  expired_at?: string | null
  status: BookingStatus
  notes: string
  decision_note: string
  created_at: string
  updated_at: string
}

export interface AdminExtensionActor {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface AdminExtensionRequest {
  id: number
  booking_id: number
  booking: AdminBooking
  requested_by: AdminExtensionActor
  requested_minutes: number
  note: string
  status: ExtensionRequestStatus
  approval_mode: ExtensionApprovalMode
  auto_approved: boolean
  previous_end_time: string
  proposed_end_time: string
  decided_by: AdminExtensionActor | null
  decision_note: string
  decided_at: string | null
  created_at: string
  updated_at: string
}

export interface AdminBookingsData {
  count: number
  bookings: AdminBooking[]
}

export type AdminBookingDecision =
  | 'approve'
  | 'reject'

export interface AdminDecisionPayload {
  decision_note: string
}

export interface AdminCancelPayload {
  reason: string
}

export interface AdminReassignPayload {
  target_booking_id: number
  reason: string
  decision_note?: string
}

export interface AdminReassignData {
  cancelled_booking: AdminBooking
  approved_booking: AdminBooking
}

export interface AdminPendingReschedulePayload {
  new_start_time: string
  new_end_time: string
  reason: string
  decision_note?: string
}

export type ConflictResolutionAction = 'SHIFT' | 'CANCEL' | 'POSTPONE'

export interface ConflictResolutionItem {
  booking_id: number
  action: ConflictResolutionAction
  new_start_time?: string
  new_end_time?: string
  reason?: string
}

export interface AdminRescheduleRequest {
  id: number
  booking_id: number
  booking: AdminBooking
  requested_by: AdminExtensionActor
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
  decided_by: AdminExtensionActor | null
  decision_note: string
  decided_at: string | null
  created_at: string
  updated_at: string
}