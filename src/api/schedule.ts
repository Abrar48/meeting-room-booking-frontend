import { z } from 'zod'

import apiClient from './client'
import { bookingSchema as ownTeamBookingSchema } from './bookings'

import type {
  ScheduleData,
  ScheduleDateRange,
} from '../types/schedule'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid timezone-aware datetime.',
)

const bookingSchema = z.object({
  id: z.number().int(),
  team_id: z.number().int(),
  team_name: z.string(),
  purpose: z.string(),
  start_time: dateTimeSchema,
  end_time: dateTimeSchema,
  original_start_time: dateTimeSchema.nullable(),
  original_end_time: dateTimeSchema.nullable(),
  actual_start_time: dateTimeSchema.nullable(),
  actual_finish_time: dateTimeSchema.nullable(),
  scheduled_start_before_early_start: dateTimeSchema.nullable().optional().default(null),
  scheduled_end_before_early_finish: dateTimeSchema.nullable().optional().default(null),
  released_early: z.boolean(),
  cumulative_extension_minutes: z.number().int().nonnegative(),
  rescheduled_count: z.number().int().nonnegative(),
  lifecycle_state: z.enum([
    'NOT_STARTED',
    'IN_PROGRESS',
    'ENDING_SOON',
    'TIME_EXPIRED',
    'FINISHED',
  ]),
  lifecycle_status: z
    .enum([
      'CONFIRMED',
      'IN_PROGRESS',
      'FINISHED',
      'EARLY_FINISHED',
      'NOT_ATTENDED',
      'PENDING',
      'REJECTED',
      'CANCELLED',
      'EXPIRED',
      'AWAITING_RESCHEDULE',
    ])
    .optional(),
  effective_scheduled_start_time: dateTimeSchema.nullable().optional(),
  effective_scheduled_end_time: dateTimeSchema.nullable().optional(),
  effective_completion_time: dateTimeSchema.nullable().optional(),
  completion_time_source: z.enum(['RECORDED', 'SCHEDULED_END']).nullable().optional(),
  actual_duration_minutes: z.number().int().nonnegative().nullable().optional(),
  time_saved_minutes: z.number().int().nonnegative().nullable().optional(),
  started_early_minutes: z.number().int().nonnegative().nullable().optional(),
  has_pending_extension: z.boolean(),
  status: z.literal('APPROVED'),
}).refine(
  (booking) =>
    Date.parse(booking.end_time) >
    Date.parse(booking.start_time),
  'Invalid booking time range.',
)

const scheduleResponseSchema = z.object({
  status: z.literal('success'),

  data: z.object({
    server_time: dateTimeSchema.optional(),
    start_date: z.string(),
    end_date: z.string(),
    count: z.number().int().nonnegative(),
    bookings: z.array(bookingSchema),
    own_team_requests: z.array(ownTeamBookingSchema).optional(),
  }).refine(
    (data) => data.count === data.bookings.length,
    'Incomplete schedule response.',
  ),

  message: z.string(),
})

export const scheduleApi = {
  async getSchedule(
    range: ScheduleDateRange,
    signal?: AbortSignal,
    options?: { includeOwnTeam?: boolean; tz?: string },
  ): Promise<ScheduleData> {
    const params: Record<string, string> = {
      start_date: range.startDate,
      end_date: range.endDate,
    }
    if (options?.includeOwnTeam) {
      params.include_own_team = 'true'
    }
    if (options?.tz) {
      params.tz = options.tz
    }

    const response = await apiClient.get<unknown>(
      '/bookings/schedule/',
      {
        params,
        signal,
      },
    )

    const result = scheduleResponseSchema.parse(
      response.data,
    )

    if (
      result.data.start_date !== range.startDate ||
      result.data.end_date !== range.endDate
    ) {
      throw new Error('Unexpected schedule date range.')
    }

    return result.data
  },
}