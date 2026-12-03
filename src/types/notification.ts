export type NotificationType =
  | 'BOOKING_SUBMITTED'
  | 'BOOKING_APPROVED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CANCELLED'
  | 'BOOKING_REASSIGNED'
  | 'EXTENSION_REQUESTED'
  | 'EXTENSION_APPROVED'
  | 'EXTENSION_REJECTED'
  | 'EXTENSION_WITHDRAWN'
  | 'MEETING_RESCHEDULED'
  | 'BOOKING_EXPIRED'
  | 'BOOKING_RESCHEDULED'

export interface AppNotification {
  id: number
  notification_type: NotificationType
  title: string
  message: string
  booking_id: number | null
  is_read: boolean
  created_at: string
  read_at: string | null
}

export interface NotificationsData {
  count: number
  total_count: number
  unread_count: number
  notifications: AppNotification[]
}
