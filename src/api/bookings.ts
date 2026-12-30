
import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  AttendanceRecord,
  Booking,
  BookingStatus,
  CreateBookingPayload,
  CurrentMeetingData,
  ExtensionImpactPreview,
  MeetingExtensionRequest,
  MeetingRescheduleRequest,
  RescheduleAvailabilityData,
  TeamRequestsData,
} from '../types/booking'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid booking datetime.',
)

const extensionRequestSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  requested_by_id: z.number().int(),
  requested_by_username: z.string(),
  requested_minutes: z.number().int().positive(),
  note: z.string(),
  status: z.enum([
    'PENDING',
    'APPROVED',
    'REJECTED',
    'WITHDRAWN',
    'EXPIRED',
  ]),
  approval_mode: z.enum(['NONE', 'AUTO', 'ADMIN']),
  auto_approved: z.boolean(),
  previous_end_time: dateTimeSchema,
  proposed_end_time: dateTimeSchema,
  decided_by_id: z.number().int().nullable(),
  decided_by_username: z.string().nullable(),
  decision_note: z.string(),
  decided_at: dateTimeSchema.nullable(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
})

const rescheduleRequestSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  requested_by_id: z.number().int(),
  requested_by_username: z.string(),
  original_start_time: dateTimeSchema,
  original_end_time: dateTimeSchema,
  requested_start_time: dateTimeSchema,
  requested_end_time: dateTimeSchema,
  reason: z.string(),
  priority_requested: z.boolean(),
  version: z.number().int().positive(),
  status: z.enum([
    'PENDING',
    'APPROVED',
    'REJECTED',
    'WITHDRAWN',
    'SUPERSEDED',
    'EXPIRED',
  ]),
  approved_start_time: dateTimeSchema.nullable(),
  approved_end_time: dateTimeSchema.nullable(),
  decided_by_id: z.number().int().nullable(),
  decided_by_username: z.string().nullable(),
  decision_note: z.string(),
  decided_at: dateTimeSchema.nullable(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
})

const rescheduleAvailabilitySchema = z.object({
  is_available: z.boolean(),
  has_protected_conflict: z.boolean(),
  target_start_time: dateTimeSchema,
  target_end_time: dateTimeSchema,
  duration_minutes: z.number().int().positive(),
  conflicts: z.array(
    z.object({
      booking_id: z.number().int().positive(),
      team_id: z.number().int().positive(),
      team_name: z.string(),
      start_time: dateTimeSchema,
      end_time: dateTimeSchema,
      duration_minutes: z.number().int().positive(),
      is_protected: z.boolean(),
      protection_reason: z.string(),
      purpose: z.string().optional(),
      requester_username: z.string().optional(),
    }),
  ),
  alternatives: z.array(
    z.object({
      start_time: dateTimeSchema,
      end_time: dateTimeSchema,
      duration_minutes: z.number().int().positive(),
    }),
  ),
  preview_hash: z.string(),
})

const lifecycleActorSchema = z.object({
  id: z.number().int().positive().nullable(),
  username: z.string(),
  full_name: z.string(),
})

export const bookingSchema = z.object({
  id: z.number().int().positive(),
  team_id: z.number().int(),
  team_name: z.string(),
  requester_id: z.number().int(),
  requester_username: z.string(),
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
  can_start: z.boolean().optional(),
  is_early_start: z.boolean().optional(),
  start_blocked_reason: z.string().nullable().optional(),
  my_attendance_status: z.enum(['PRESENT', 'ABSENT']).nullable().optional(),
  started_by: lifecycleActorSchema.nullable().optional(),
  finished_by: lifecycleActorSchema.nullable().optional(),
  latest_extension_requested_by: lifecycleActorSchema.nullable().optional(),
  pending_extension: extensionRequestSchema.nullable(),
  latest_extension: extensionRequestSchema.nullable().optional().default(null),
  pending_reschedule: rescheduleRequestSchema.nullable().optional().default(null),
  latest_reschedule: rescheduleRequestSchema.nullable().optional().default(null),
  expired_at: dateTimeSchema.nullable().optional().default(null),
  status: z.enum([
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
    'EXPIRED',
    'AWAITING_RESCHEDULE',
  ]),
  notes: z.string(),
  decision_note: z.string(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
})

const bookingResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking: bookingSchema,
  }),
  message: z.string(),
})

const teamRequestsResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema.optional(),
    team_id: z.number().int(),
    team_name: z.string(),
    count: z.number().int().nonnegative(),
    requests: z.array(bookingSchema),
  }),
  message: z.string(),
})

const policiesSchema = z.object({
  extension_presets: z.array(z.number().int().positive()),
  max_cumulative_extension_minutes: z.number().int().nonnegative(),
  max_reschedule_delay_minutes: z.number().int().nonnegative(),
  ending_soon_minutes: z.number().int().nonnegative(),
  reschedule_same_local_day: z.boolean(),
})

const globalRoomStatusSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'RESERVED', 'AVAILABLE']),
  is_occupied: z.boolean(),
  team_name: z.string().nullable(),
  is_own_team: z.boolean(),
  start_time: dateTimeSchema.nullable(),
  end_time: dateTimeSchema.nullable(),
  lifecycle_status: z.enum(['IN_PROGRESS', 'RESERVED', 'AVAILABLE']),
  remaining_seconds: z.number().int().nonnegative().nullable(),
})

const currentMeetingResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    active_meeting: bookingSchema.nullable(),
    upcoming_meeting: bookingSchema.nullable(),
    upcoming_meetings: z.array(bookingSchema).optional(),
    room_status: globalRoomStatusSchema.optional(),
    policies: policiesSchema,
  }),
  message: z.string(),
})

const impactPreviewSchema = z.object({
  is_conflict_free: z.boolean(),
  is_feasible: z.boolean(),
  block_reason: z.string().nullable(),
  previous_end_time: dateTimeSchema,
  proposed_end_time: dateTimeSchema,
  affected_count: z.number().int().nonnegative(),
  max_delay_minutes: z.number().int().nonnegative(),
  preview_hash: z.string(),
  affected_bookings: z.array(
    z.object({
      booking_id: z.number().int().positive(),
      team_id: z.number().int().positive(),
      team_name: z.string(),
      purpose: z.string(),
      old_start_time: dateTimeSchema,
      old_end_time: dateTimeSchema,
      new_start_time: dateTimeSchema,
      new_end_time: dateTimeSchema,
      delay_minutes: z.number().int().nonnegative(),
    }),
  ),
})

const extensionMutationResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    auto_approved: z.boolean(),
    extension: extensionRequestSchema,
    booking: bookingSchema,
    impact_preview: impactPreviewSchema,
  }),
  message: z.string(),
})

const withdrawExtensionResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    extension: extensionRequestSchema,
  }),
  message: z.string(),
})

const errorResponseSchema = z.object({
  status: z.literal('error'),
  message: z.string(),
  data: z.record(z.string(), z.unknown()),
})

const fieldLabels: Record<string, string> = {
  purpose: 'Meeting Purpose',
  start_time: 'Start Time',
  end_time: 'End Time',
  notes: 'Private Notes',
  team_id: 'Requesting Team',
}

export const bookingApi = {
  async createBooking(
    payload: CreateBookingPayload,
  ): Promise<Booking> {
    const response = await apiClient.post<unknown>(
      '/bookings/',
      payload,
    )

    const result =
      bookingResponseSchema.safeParse(response.data)

    if (
      response.status !== 201 ||
      !result.success
    ) {
      throw new Error(
        'The booking result could not be verified. ' +
        'Contact your administrator before submitting again.',
      )
    }

    return result.data.data.booking
  },

  async getTeamRequests(
    status?: BookingStatus,
    signal?: AbortSignal,
  ): Promise<TeamRequestsData> {
    const response = await apiClient.get<unknown>(
      '/bookings/my-requests/',
      {
        params: status ? { status } : undefined,
        signal,
      },
    )

    const result =
      teamRequestsResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success
    ) {
      throw new Error(
        'Unable to verify the team requests response.',
      )
    }

    return result.data.data
  },

  async cancelBooking(
    bookingId: number,
  ): Promise<Booking> {
    const response = await apiClient.patch<unknown>(
      `/bookings/${bookingId}/cancel/`,
    )

    const result =
      bookingResponseSchema.safeParse(response.data)

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.booking.id !== bookingId ||
      result.data.data.booking.status !== 'CANCELLED'
    ) {
      throw new Error(
        'Unable to verify the cancellation result.',
      )
    }

    return result.data.data.booking
  },

  async getCurrentMeeting(
    signal?: AbortSignal,
  ): Promise<CurrentMeetingData> {
    const response = await apiClient.get<unknown>(
      '/bookings/current-meeting/',
      { signal },
    )
    const result = currentMeetingResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify current meeting status.')
    }
    return result.data.data
  },

  async startMeeting(bookingId: number): Promise<Booking> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/start/`,
    )
    const result = bookingResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify meeting start response.')
    }
    return result.data.data.booking
  },

  async finishMeeting(bookingId: number): Promise<Booking> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/finish/`,
    )
    const result = bookingResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify meeting finish response.')
    }
    return result.data.data.booking
  },

  async requestExtension(
    bookingId: number,
    payload: { requested_minutes: number; note?: string },
  ): Promise<{
    auto_approved: boolean
    extension: MeetingExtensionRequest
    booking: Booking
    impact_preview: ExtensionImpactPreview
  }> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/extensions/`,
      payload,
    )
    const result = extensionMutationResponseSchema.safeParse(response.data)
    if (response.status !== 201 || !result.success) {
      throw new Error('Unable to verify extension request response.')
    }
    return result.data.data
  },

  async modifyExtension(
    bookingId: number,
    extensionId: number,
    payload: { requested_minutes: number; note?: string },
  ): Promise<{
    auto_approved: boolean
    extension: MeetingExtensionRequest
    booking: Booking
    impact_preview: ExtensionImpactPreview
  }> {
    const response = await apiClient.patch<unknown>(
      `/bookings/${bookingId}/extensions/${extensionId}/`,
      payload,
    )
    const result = extensionMutationResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension update response.')
    }
    return result.data.data
  },

  async withdrawExtension(
    bookingId: number,
    extensionId: number,
  ): Promise<MeetingExtensionRequest> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/extensions/${extensionId}/withdraw/`,
    )
    const result = withdrawExtensionResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension withdrawal response.')
    }
    return result.data.data.extension
  },

  async checkRescheduleAvailability(
    bookingId: number,
    payload: { start_time: string; end_time: string },
    signal?: AbortSignal,
  ): Promise<RescheduleAvailabilityData> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/reschedule-availability/`,
      payload,
      { signal },
    )
    const schema = z.object({
      status: z.literal('success'),
      data: z.object({
        server_time: dateTimeSchema,
        availability: rescheduleAvailabilitySchema,
      }),
      message: z.string(),
    })
    const result = schema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify reschedule availability.')
    }
    return result.data.data.availability
  },

  async createRescheduleRequest(
    bookingId: number,
    payload: {
      requested_start_time: string
      requested_end_time: string
      reason: string
      priority_requested?: boolean
    },
  ): Promise<{
    reschedule_request: MeetingRescheduleRequest
    booking: Booking
    availability: RescheduleAvailabilityData
  }> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/reschedule-requests/`,
      payload,
    )
    const schema = z.object({
      status: z.literal('success'),
      data: z.object({
        server_time: dateTimeSchema,
        reschedule_request: rescheduleRequestSchema,
        booking: bookingSchema,
        availability: rescheduleAvailabilitySchema,
      }),
      message: z.string(),
    })
    const result = schema.safeParse(response.data)
    if (response.status !== 201 || !result.success) {
      throw new Error('Unable to verify reschedule request submission.')
    }
    return result.data.data
  },

  async modifyRescheduleRequest(
    bookingId: number,
    requestId: number,
    payload: {
      requested_start_time: string
      requested_end_time: string
      reason?: string
      priority_requested?: boolean
    },
  ): Promise<{
    reschedule_request: MeetingRescheduleRequest
    booking: Booking
    availability: RescheduleAvailabilityData
  }> {
    const response = await apiClient.patch<unknown>(
      `/bookings/${bookingId}/reschedule-requests/${requestId}/`,
      payload,
    )
    const schema = z.object({
      status: z.literal('success'),
      data: z.object({
        server_time: dateTimeSchema,
        reschedule_request: rescheduleRequestSchema,
        booking: bookingSchema,
        availability: rescheduleAvailabilitySchema,
      }),
      message: z.string(),
    })
    const result = schema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify reschedule request update.')
    }
    return result.data.data
  },

  async withdrawRescheduleRequest(
    bookingId: number,
    requestId: number,
  ): Promise<MeetingRescheduleRequest> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/reschedule-requests/${requestId}/withdraw/`,
    )
    const schema = z.object({
      status: z.literal('success'),
      data: z.object({
        server_time: dateTimeSchema,
        reschedule_request: rescheduleRequestSchema,
      }),
      message: z.string(),
    })
    const result = schema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify reschedule withdrawal.')
    }
    return result.data.data.reschedule_request
  },
}

export function getBookingErrorMessage(
  error: unknown,
): string {
  if (!axios.isAxiosError(error)) {
    return (
      'The booking result could not be verified. ' +
      'Contact your administrator before submitting again.'
    )
  }

  if (!error.response) {
    return (
      'Unable to verify whether your request was submitted. ' +
      'Check your connection and confirm with your administrator ' +
      'before submitting again.'
    )
  }

  const status = error.response.status

  if (status === 401) {
    return 'Your session has expired. Please log in again.'
  }

  const result = errorResponseSchema.safeParse(
    error.response.data,
  )

  if (result.success && status < 500) {
    const messages: string[] = []

    for (const [field, value] of Object.entries(
      result.data.data,
    )) {
      if (field === 'detail') {
        continue
      }

      const label = fieldLabels[field] ?? field

      if (Array.isArray(value)) {
        for (const message of value) {
          if (typeof message === 'string') {
            messages.push(`${label}: ${message}`)
          }
        }
      } else if (typeof value === 'string') {
        messages.push(`${label}: ${value}`)
      }
    }

    if (messages.length > 0) {
      return messages.join(' ')
    }

    return result.data.message
  }

  if (status === 403) {
    return 'You do not have permission to submit this request.'
  }

  if (status === 409) {
    return (
      'This time slot overlaps with a confirmed booking. ' +
      'Please select another time.'
    )
  }

  if (status >= 500) {
    return (
      'A server error occurred. The submission result is uncertain. ' +
      'Contact your administrator before submitting again.'
    )
  }

  return 'Unable to submit the booking request.'
}

export function getTeamRequestsErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError(error)) {
    return fallback
  }

  if (!error.response) {
    return (
      'Unable to connect to the server. ' +
      'Please check your connection and refresh the requests.'
    )
  }

  if (error.response.status === 401) {
    return 'Your session has expired. Please log in again.'
  }

  const result = errorResponseSchema.safeParse(
    error.response.data,
  )

  if (
    result.success &&
    error.response.status < 500
  ) {
    return result.data.message
  }

  if (error.response.status === 403) {
    return 'You do not have permission to perform this action.'
  }

  if (error.response.status === 404) {
    return 'The booking request could not be found.'
  }

  return fallback
}

const attendanceActorSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  full_name: z.string(),
})

const attendanceRecordSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  user_id: z.number().int().positive().nullable(),
  username: z.string(),
  full_name: z.string(),
  status: z.enum(['PRESENT', 'ABSENT']),
  checked_in_at: dateTimeSchema.nullable(),
  marked_by: attendanceActorSchema.nullable(),
  updated_at: dateTimeSchema.nullable(),
})

const checkInResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    attendance: attendanceRecordSchema,
  }),
  message: z.string(),
})

export async function checkInBooking(
  bookingId: number,
): Promise<AttendanceRecord> {
  const response = await apiClient.post<unknown>(
    `/bookings/${bookingId}/check-in/`,
  )
  const result = checkInResponseSchema.safeParse(response.data)
  if (response.status !== 200 || !result.success) {
    throw new Error('Unable to verify check-in response.')
  }
  return result.data.data.attendance
}
