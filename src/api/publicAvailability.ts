import { z } from 'zod'
import apiClient from './client'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid timezone-aware datetime.',
)

const publicCurrentMeetingSchema = z.object({
  start_time: dateTimeSchema,
  end_time: dateTimeSchema,
  effective_scheduled_start_time: dateTimeSchema,
  effective_scheduled_end_time: dateTimeSchema,
  actual_start_time: dateTimeSchema.nullable(),
  started_early_minutes: z.number().int().nonnegative().nullable(),
  cumulative_extension_minutes: z.number().int().nonnegative(),
  lifecycle_status: z.enum(['IN_PROGRESS', 'RESERVED']),
  remaining_seconds: z.number().int().nonnegative().nullable(),
})

const publicNextMeetingSchema = z.object({
  start_time: dateTimeSchema,
  end_time: dateTimeSchema,
  lifecycle_status: z.literal('CONFIRMED'),
})

const publicAvailableSlotSchema = z.object({
  start_time: dateTimeSchema,
  end_time: dateTimeSchema,
  duration_minutes: z.number().int().nonnegative(),
})

const publicAvailabilityResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    timezone: z.string(),
    local_date: z.string(),
    window_start: dateTimeSchema,
    window_end: dateTimeSchema,
    room_status: z.enum(['IN_PROGRESS', 'RESERVED', 'AVAILABLE']),
    current_meeting: publicCurrentMeetingSchema.nullable(),
    next_meeting: publicNextMeetingSchema.nullable(),
    available_slots: z.array(publicAvailableSlotSchema),
    has_meetings_today: z.boolean(),
    last_updated_at: dateTimeSchema,
  }),
  message: z.string(),
})

export type PublicCurrentMeeting = z.infer<typeof publicCurrentMeetingSchema>
export type PublicNextMeeting = z.infer<typeof publicNextMeetingSchema>
export type PublicAvailableSlot = z.infer<typeof publicAvailableSlotSchema>
export type PublicRoomAvailability = z.infer<
  typeof publicAvailabilityResponseSchema
>['data']

export const publicAvailabilityApi = {
  async getRoomAvailability(
    signal?: AbortSignal,
  ): Promise<PublicRoomAvailability> {
    const response = await apiClient.get('/public/room-availability/', {
      signal,
      timeout: 25000,
    })
    const parsed = publicAvailabilityResponseSchema.safeParse(response.data)
    if (!parsed.success) {
      throw new Error('Unexpected response format from public room availability API.')
    }
    return parsed.data.data
  },
}
