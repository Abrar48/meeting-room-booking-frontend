import type {
  BookingLifecycleState,
  BookingStatus,
  ExtensionApprovalMode,
  ExtensionRequestStatus,
  MeetingExtensionRequest,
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
  released_early: boolean
  cumulative_extension_minutes: number
  rescheduled_count: number
  lifecycle_state: BookingLifecycleState
  pending_extension: MeetingExtensionRequest | null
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