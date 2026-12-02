import type { UserRole } from './auth'

export interface AdminTeam {
  id: number
  name: string
  description: string
  member_count?: number
}

export interface AdminTeamsData {
  count: number
  teams: AdminTeam[]
}

export interface AdminUsersData {
  count: number
  users: AdminUserRecord[]
}

export interface AdminTeamCreatePayload {
  name: string
  description?: string
}

export interface AdminUserRecord {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
  role: UserRole | null
  team_id: number | null
  team_name: string | null
  is_active?: boolean
}

export interface AdminUserCreatePayload {
  username: string
  email: string
  password: string
  first_name?: string
  last_name?: string
  role: UserRole
  team_id?: number | null
}

export interface AdminUserUpdatePayload {
  user_id: number
  email?: string
  password?: string
  first_name?: string
  last_name?: string
  role?: UserRole
  team_id?: number | null
  is_active?: boolean
}
