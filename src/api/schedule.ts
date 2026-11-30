import { z } from 'zod'

import apiClient from './client'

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
    start_date: z.string(),
    end_date: z.string(),
    count: z.number().int().nonnegative(),
    bookings: z.array(bookingSchema),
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
  ): Promise<ScheduleData> {
    const response = await apiClient.get<unknown>(
      '/bookings/schedule/',
      {
        params: {
          start_date: range.startDate,
          end_date: range.endDate,
        },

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