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
  | 'RESCHEDULE_REQUESTED'
  | 'RESCHEDULE_MODIFIED'
  | 'RESCHEDULE_WITHDRAWN'
  | 'RESCHEDULE_APPROVED'
  | 'RESCHEDULE_REJECTED'
  | 'RESCHEDULE_SUPERSEDED'
  | 'RESCHEDULE_EXPIRED'
  | 'BOOKING_DIRECT_RESCHEDULED'
  | 'BOOKING_POSTPONED'
  | 'AWAITING_RESCHEDULE_ASSIGNED'
  | 'REGISTRATION_SUBMITTED'
  | 'REGISTRATION_APPROVED'
  | 'REGISTRATION_REJECTED'

export interface AppNotification {
  id: number
  notification_type: NotificationType
  title: string
  message: string
  booking_id: number | null
  registration_request_id: number | null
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
