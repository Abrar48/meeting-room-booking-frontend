import type { UserRole } from '../types/auth'

export const ROUTES = {
  ROOT: '/',
  LOGIN: '/login',
  REGISTER: '/register',

  ADMIN_PANEL: '/admin',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_PENDING_QUEUE: '/admin/pending-queue',
  ADMIN_REGISTRATION_REQUESTS: '/admin/registration-requests',
  ADMIN_SCHEDULE: '/admin/schedule',
  ADMIN_BOOKINGS: '/admin/bookings',
  ADMIN_BOOKING_NOTES: '/admin/bookings/:bookingId/notes',
  ADMIN_AUDIT_LOGS: '/admin/audit-logs',
  ADMIN_ANALYTICS: '/admin/analytics',
  ADMIN_USERS: '/admin/users',
  ADMIN_PROFILE: '/admin/profile',
  ADMIN_TEAMS_USERS: '/admin/teams-users',

  USER_PANEL: '/app',
  MEMBER_DASHBOARD: '/app/dashboard',
  ROOM_SCHEDULE: '/app/schedule',
  NEW_REQUEST: '/app/new-request',
  MY_TEAM_REQUESTS: '/app/my-requests',
  MEMBER_MEETING_NOTES: '/app/bookings/:bookingId/notes',
  MEMBER_PROFILE: '/app/profile',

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