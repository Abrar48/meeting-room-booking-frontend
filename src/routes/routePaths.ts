import type { UserRole } from '../types/auth'

export const ROUTES = {
  ROOT: '/',
  LOGIN: '/login',

  ADMIN_DASHBOARD: '/admin/dashboard',

  USER_PANEL: '/app',
  MEMBER_DASHBOARD: '/app/dashboard',
  ROOM_SCHEDULE: '/app/schedule',
  NEW_REQUEST: '/app/new-request',
  MY_TEAM_REQUESTS: '/app/my-team-requests',

  LEGACY_MEMBER_PANEL: '/member',
  LEGACY_MEMBER_DASHBOARD: '/member/dashboard',

  SESSION_CHECK: '/session-check',
  FORBIDDEN: '/403',
} as const

export function getDashboardPath(
  role: UserRole | null,
): string {
  switch (role) {
    case 'ADMIN':
      return ROUTES.ADMIN_DASHBOARD

    case 'TEAM_MEMBER':
      return ROUTES.MEMBER_DASHBOARD

    default:
      return ROUTES.FORBIDDEN
  }
}