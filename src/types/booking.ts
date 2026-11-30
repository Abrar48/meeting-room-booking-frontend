export type BookingStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'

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
  status: BookingStatus
  notes: string
  decision_note: string
  created_at: string
  updated_at: string
}

export interface CreateBookingData {
  booking: Booking
}

export interface TeamRequestsData {
  team_id: number
  team_name: string
  count: number
  requests: Booking[]
}