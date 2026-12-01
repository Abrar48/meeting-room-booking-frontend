import type { BookingStatus } from './booking'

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
  status: BookingStatus
  notes: string
  decision_note: string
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