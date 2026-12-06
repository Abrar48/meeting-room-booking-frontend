import { z } from 'zod'

import apiClient from './client'
import { getAdminBookingErrorMessage } from './adminBookings'

import type {
  AdminAuditLogQueryParams,
  AdminAuditLogsData,
} from '../types/auditLog'

const actorSchema = z
  .object({
    id: z.number().int().positive(),
    username: z.string(),
    first_name: z.string(),
    last_name: z.string(),
  })
  .nullable()

const auditLogSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  booking_purpose: z.string().nullable(),
  booking_team_name: z.string().nullable(),
  actor: actorSchema,
  action: z.enum([
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'REASSIGNED',
    'STARTED',
    'FINISHED',
    'EARLY_FINISHED',
    'EXTENSION_REQUESTED',
    'EXTENSION_AUTO_APPROVED',
    'EXTENSION_ADMIN_APPROVED',
    'EXTENSION_REJECTED',
    'EXTENSION_WITHDRAWN',
    'RESCHEDULED',
    'EXPIRED',
    'PENDING_RESCHEDULED',
    'RESCHEDULE_REQUESTED',
    'RESCHEDULE_MODIFIED',
    'RESCHEDULE_WITHDRAWN',
    'RESCHEDULE_APPROVED',
    'RESCHEDULE_REJECTED',
    'ADMIN_DIRECT_RESCHEDULED',
    'PRIORITY_OVERRIDE',
    'CONFLICT_SHIFTED',
    'CONFLICT_CANCELLED',
    'CONFLICT_POSTPONED',
    'AWAITING_RESCHEDULE_ASSIGNED',
    'RESCHEDULE_SUPERSEDED',
    'RESCHEDULE_EXPIRED',
  ]),
  previous_status: z.string(),
  new_status: z.string(),
  previous_start_time: z.string().nullable().optional().default(null),
  previous_end_time: z.string().nullable().optional().default(null),
  updated_start_time: z.string().nullable().optional().default(null),
  updated_end_time: z.string().nullable().optional().default(null),
  original_start_time: z.string().nullable().optional().default(null),
  original_end_time: z.string().nullable().optional().default(null),
  duration_delta_minutes: z.number().int().nullable().optional().default(null),
  extension_request_id: z.number().int().nullable().optional().default(null),
  reason: z.string(),
  created_at: z.string(),
})

const auditLogsResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    count: z.number().int().nonnegative(),
    total_count: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
    audit_logs: z.array(auditLogSchema),
  }),
  message: z.string(),
})

export const adminAuditLogApi = {
  async getAuditLogs(
    params: AdminAuditLogQueryParams,
    signal?: AbortSignal,
  ): Promise<AdminAuditLogsData> {
    const query: Record<string, string | number> = {}

    if (params.action && params.action !== 'ALL') {
      query.action = params.action
    }
    if (params.actor_id !== undefined) {
      query.actor_id = params.actor_id
    }
    if (params.start_date) {
      query.start_date = params.start_date
    }
    if (params.end_date) {
      query.end_date = params.end_date
    }
    if (params.search && params.search.trim()) {
      query.search = params.search.trim()
    }
    if (params.limit !== undefined) {
      query.limit = params.limit
    }
    if (params.offset !== undefined) {
      query.offset = params.offset
    }

    const response = await apiClient.get<unknown>(
      '/admin/audit-logs/',
      {
        params: query,
        signal,
      },
    )

    const result =
      auditLogsResponseSchema.safeParse(response.data)

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.count !==
        result.data.data.audit_logs.length
    ) {
      throw new Error(
        'Unable to verify audit logs response.',
      )
    }

    return result.data.data
  },
}

export function getAuditLogErrorMessage(
  error: unknown,
  fallback: string,
): string {
  return getAdminBookingErrorMessage(error, fallback)
}
