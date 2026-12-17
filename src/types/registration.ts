export type RegistrationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface RegistrationTeam {
  id: number
  name: string
}

export interface RegistrationSubmitPayload {
  full_name: string
  username: string
  email: string
  team_id: number
  password: string
  confirm_password: string
}

export interface RegistrationSubmitResult {
  id: number
  full_name: string
  username: string
  email: string
  requested_team_id: number
  requested_team_name: string
  status: RegistrationStatus
  submitted_at: string
}

export interface AdminRegistrationCounts {
  pending: number
  approved: number
  rejected: number
  total: number
}

export interface AdminRegistrationRequest {
  id: number
  user_id: number
  full_name: string
  username: string
  email: string
  user_is_active: boolean
  user_role: string
  requested_team_id: number
  requested_team_name: string
  approved_team_id: number | null
  approved_team_name: string | null
  status: RegistrationStatus
  submitted_at: string
  reviewed_by_username: string | null
  reviewed_at: string | null
  decision_note: string
}

export interface AdminRegistrationAuditLog {
  id: number
  action: 'SUBMITTED' | 'APPROVED' | 'REJECTED'
  previous_status: string
  new_status: string
  actor_username: string | null
  requested_team_name: string | null
  approved_team_name: string | null
  reason: string
  created_at: string
}

export interface AdminRegistrationListResponse {
  count: number
  total_count: number
  counts: AdminRegistrationCounts
  requests: AdminRegistrationRequest[]
}

export interface AdminRegistrationDetailResponse {
  request: AdminRegistrationRequest
  audit_logs: AdminRegistrationAuditLog[]
}
