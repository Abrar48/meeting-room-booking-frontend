export type AuditAction =
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REASSIGNED'
  | 'STARTED'
  | 'FINISHED'
  | 'EARLY_FINISHED'
  | 'EXTENSION_REQUESTED'
  | 'EXTENSION_AUTO_APPROVED'
  | 'EXTENSION_ADMIN_APPROVED'
  | 'EXTENSION_REJECTED'
  | 'EXTENSION_WITHDRAWN'
  | 'RESCHEDULED'
  | 'EXPIRED'
  | 'PENDING_RESCHEDULED'
  | 'RESCHEDULE_REQUESTED'
  | 'RESCHEDULE_MODIFIED'
  | 'RESCHEDULE_WITHDRAWN'
  | 'RESCHEDULE_APPROVED'
  | 'RESCHEDULE_REJECTED'
  | 'ADMIN_DIRECT_RESCHEDULED'
  | 'PRIORITY_OVERRIDE'
  | 'CONFLICT_SHIFTED'
  | 'CONFLICT_CANCELLED'
  | 'CONFLICT_POSTPONED'
  | 'AWAITING_RESCHEDULE_ASSIGNED'
  | 'RESCHEDULE_SUPERSEDED'
  | 'RESCHEDULE_EXPIRED'

export interface AuditLogActor {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface AdminAuditLog {
  id: number
  booking_id: number
  booking_purpose: string | null
  booking_team_name: string | null
  actor: AuditLogActor | null
  action: AuditAction
  previous_status: string
  new_status: string
  previous_start_time: string | null
  previous_end_time: string | null
  updated_start_time: string | null
  updated_end_time: string | null
  original_start_time: string | null
  original_end_time: string | null
  duration_delta_minutes: number | null
  extension_request_id: number | null
  reason: string
  created_at: string
}

export interface AdminAuditLogsData {
  count: number
  total_count: number
  limit: number
  offset: number
  audit_logs: AdminAuditLog[]
}

export interface AdminAuditLogQueryParams {
  action?: AuditAction | 'ALL'
  actor_id?: number
  start_date?: string
  end_date?: string
  search?: string
  limit?: number
  offset?: number
}
