export interface ScheduleBooking {
  id: number
  team_id: number
  team_name: string
  purpose: string
  start_time: string
  end_time: string
  status: 'APPROVED'
}

export interface ScheduleData {
  start_date: string
  end_date: string
  count: number
  bookings: ScheduleBooking[]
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