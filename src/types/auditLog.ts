export type AuditAction =
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'REASSIGNED'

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
