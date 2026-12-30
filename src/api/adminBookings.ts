
import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  AdminBooking,
  AdminBookingsData,
  AdminBookingDecision,
  AdminCancelPayload,
  AdminDecisionPayload,
  AdminExtensionRequest,
  AdminPendingReschedulePayload,
  AdminReassignData,
  AdminReassignPayload,
  AdminRescheduleRequest,
  ConflictResolutionItem,
} from '../types/adminBooking'

import type {
  AdminBookingAttendanceData,
  AttendanceRecord,
  AttendanceStatus,
  BookingStatus,
  ExtensionImpactPreview,
  ExtensionRequestStatus,
  RescheduleAvailabilityData,
  RescheduleRequestStatus,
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

const requesterSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
})

const adminExtensionActorSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
})

const adminBookingSchema = z.object({
  id: z.number().int().positive(),
  team_id: z.number().int().positive(),
  team_name: z.string(),
  requester: requesterSchema,
  purpose: z.string(),
  start_time: dateTimeSchema,
  end_time: dateTimeSchema,
  original_start_time: dateTimeSchema.nullable(),
  original_end_time: dateTimeSchema.nullable(),
  actual_start_time: dateTimeSchema.nullable(),
  actual_finish_time: dateTimeSchema.nullable(),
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
  pending_extension: extensionRequestSchema.nullable(),
  pending_reschedule: z
    .object({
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
    .nullable()
    .optional()
    .default(null),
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

const adminExtensionRequestSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  booking: adminBookingSchema,
  requested_by: adminExtensionActorSchema,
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
  decided_by: adminExtensionActorSchema.nullable(),
  decision_note: z.string(),
  decided_at: dateTimeSchema.nullable(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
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

const adminExtensionListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    count: z.number().int().nonnegative(),
    extension_requests: z.array(adminExtensionRequestSchema),
  }),
  message: z.string(),
})

const adminExtensionPreviewResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    extension_request: adminExtensionRequestSchema,
    impact_preview: impactPreviewSchema,
  }),
  message: z.string(),
})

const adminExtensionApproveResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    extension_request: adminExtensionRequestSchema,
    booking: adminBookingSchema,
    rescheduled_bookings: z.array(adminBookingSchema),
  }),
  message: z.string(),
})

const adminExtensionRejectResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    server_time: dateTimeSchema,
    extension_request: adminExtensionRequestSchema,
  }),
  message: z.string(),
})

const bookingsResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    count: z.number().int().nonnegative(),
    bookings: z.array(adminBookingSchema),
  }),
  message: z.string(),
})

const decisionResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking: adminBookingSchema,
  }),
  message: z.string(),
})

const reassignResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    cancelled_booking: adminBookingSchema,
    approved_booking: adminBookingSchema,
  }),
  message: z.string(),
})

const errorResponseSchema = z.object({
  status: z.literal('error'),
  message: z.string(),
  data: z.record(z.string(), z.unknown()),
})

export const adminBookingApi = {
  async getBookings(
    status?: BookingStatus,
    signal?: AbortSignal,
  ): Promise<AdminBookingsData> {
    const response = await apiClient.get<unknown>(
      '/admin/bookings/',
      {
        params: status ? { status } : undefined,
        signal,
      },
    )

    const result =
      bookingsResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success
    ) {
      throw new Error(
        'Unable to verify the admin booking response.',
      )
    }

    const data = result.data.data

    if (
      data.count !== data.bookings.length ||
      (
        status !== undefined &&
        data.bookings.some(
          (booking) => booking.status !== status,
        )
      )
    ) {
      throw new Error(
        'The booking list contains unexpected data.',
      )
    }

    return data
  },

  async decideBooking(
    bookingId: number,
    decision: AdminBookingDecision,
    payload: AdminDecisionPayload,
  ): Promise<AdminBooking> {
    const response = await apiClient.patch<unknown>(
      `/admin/bookings/${bookingId}/${decision}/`,
      payload,
    )

    const result =
      decisionResponseSchema.safeParse(
        response.data,
      )

    const expectedStatus =
      decision === 'approve'
        ? 'APPROVED'
        : 'REJECTED'

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.booking.id !== bookingId ||
      result.data.data.booking.status !== expectedStatus
    ) {
      throw new Error(
        'Unable to verify the booking decision.',
      )
    }

    return result.data.data.booking
  },

  async cancelBooking(
    bookingId: number,
    payload: AdminCancelPayload,
  ): Promise<AdminBooking> {
    const response = await apiClient.patch<unknown>(
      `/admin/bookings/${bookingId}/admin-cancel/`,
      payload,
    )

    const result =
      decisionResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.booking.id !== bookingId ||
      result.data.data.booking.status !== 'CANCELLED'
    ) {
      throw new Error(
        'Unable to verify the booking cancellation.',
      )
    }

    return result.data.data.booking
  },

  async reassignBooking(
    bookingId: number,
    payload: AdminReassignPayload,
  ): Promise<AdminReassignData> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/reassign/`,
      payload,
    )

    const result =
      reassignResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.cancelled_booking.id !== bookingId ||
      result.data.data.cancelled_booking.status !== 'CANCELLED' ||
      result.data.data.approved_booking.id !==
        payload.target_booking_id ||
      result.data.data.approved_booking.status !== 'APPROVED'
    ) {
      throw new Error(
        'Unable to verify the booking reassignment.',
      )
    }

    return result.data.data
  },

  async getExtensionRequests(
    statusFilter?: ExtensionRequestStatus,
    signal?: AbortSignal,
  ): Promise<AdminExtensionRequest[]> {
    const response = await apiClient.get<unknown>(
      '/admin/extension-requests/',
      {
        params: statusFilter ? { status: statusFilter } : undefined,
        signal,
      },
    )
    const result = adminExtensionListResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension requests response.')
    }
    return result.data.data.extension_requests
  },

  async previewExtensionRequest(
    extensionId: number,
    signal?: AbortSignal,
  ): Promise<{
    extension_request: AdminExtensionRequest
    impact_preview: ExtensionImpactPreview
  }> {
    const response = await apiClient.get<unknown>(
      `/admin/extension-requests/${extensionId}/preview/`,
      { signal },
    )
    const result = adminExtensionPreviewResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension preview response.')
    }
    return result.data.data
  },

  async approveExtensionRequest(
    extensionId: number,
    payload: { decision_note?: string; preview_hash?: string },
  ): Promise<{
    extension_request: AdminExtensionRequest
    booking: AdminBooking
    rescheduled_bookings: AdminBooking[]
  }> {
    const response = await apiClient.post<unknown>(
      `/admin/extension-requests/${extensionId}/approve/`,
      payload,
    )
    const result = adminExtensionApproveResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension approval response.')
    }
    return result.data.data
  },

  async rejectExtensionRequest(
    extensionId: number,
    decision_note: string,
  ): Promise<AdminExtensionRequest> {
    const response = await apiClient.post<unknown>(
      `/admin/extension-requests/${extensionId}/reject/`,
      { decision_note },
    )
    const result = adminExtensionRejectResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify extension rejection response.')
    }
    return result.data.data.extension_request
  },

  async rescheduleApproveBooking(
    bookingId: number,
    payload: AdminPendingReschedulePayload,
  ): Promise<AdminBooking> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/reschedule-approve/`,
      payload,
    )
    const result = decisionResponseSchema.safeParse(response.data)
    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.booking.id !== bookingId ||
      result.data.data.booking.status !== 'APPROVED'
    ) {
      throw new Error('Unable to verify the rescheduled booking.')
    }
    return result.data.data.booking
  },

  async getRescheduleRequests(
    statusFilter?: RescheduleRequestStatus,
    signal?: AbortSignal,
  ): Promise<AdminRescheduleRequest[]> {
    const response = await apiClient.get<unknown>('/admin/reschedule-requests/', {
      params: statusFilter ? { status: statusFilter } : undefined,
      signal,
    })
    const reqSchema = z.object({
      id: z.number().int().positive(),
      booking_id: z.number().int().positive(),
      booking: adminBookingSchema,
      requested_by: adminExtensionActorSchema,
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
      decided_by: adminExtensionActorSchema.nullable(),
      decision_note: z.string(),
      decided_at: dateTimeSchema.nullable(),
      created_at: dateTimeSchema,
      updated_at: dateTimeSchema,
    })
    const schema = z.object({
      status: z.literal('success'),
      data: z.object({
        server_time: dateTimeSchema,
        count: z.number().int().nonnegative(),
        reschedule_requests: z.array(reqSchema),
      }),
      message: z.string(),
    })
    const result = schema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify reschedule requests response.')
    }
    return result.data.data.reschedule_requests
  },

  async previewRescheduleRequest(
    requestId: number,
    payload?: { target_start_time?: string; target_end_time?: string },
  ): Promise<{
    reschedule_request: AdminRescheduleRequest
    availability: RescheduleAvailabilityData
  }> {
    const response = await apiClient.post<unknown>(
      `/admin/reschedule-requests/${requestId}/preview/`,
      payload ?? {},
    )
    const body = response.data as {
      status: string
      data: {
        reschedule_request: AdminRescheduleRequest
        availability: RescheduleAvailabilityData
      }
    }
    if (response.status !== 200 || body?.status !== 'success') {
      throw new Error('Unable to verify reschedule conflict preview.')
    }
    return body.data
  },

  async approveRescheduleRequest(
    requestId: number,
    payload: {
      target_start_time?: string
      target_end_time?: string
      reason?: string
      preview_hash?: string
      expected_version?: number
      resolutions?: ConflictResolutionItem[]
    },
  ): Promise<{
    reschedule_request: AdminRescheduleRequest
    booking: AdminBooking
    displaced_bookings: AdminBooking[]
  }> {
    const response = await apiClient.post<unknown>(
      `/admin/reschedule-requests/${requestId}/approve/`,
      payload,
    )
    const body = response.data as {
      status: string
      data: {
        reschedule_request: AdminRescheduleRequest
        booking: AdminBooking
        displaced_bookings: AdminBooking[]
      }
    }
    if (response.status !== 200 || body?.status !== 'success') {
      throw new Error('Unable to verify reschedule approval.')
    }
    return body.data
  },

  async rejectRescheduleRequest(
    requestId: number,
    decision_note: string,
  ): Promise<AdminRescheduleRequest> {
    const response = await apiClient.post<unknown>(
      `/admin/reschedule-requests/${requestId}/reject/`,
      { decision_note },
    )
    const body = response.data as {
      status: string
      data: { reschedule_request: AdminRescheduleRequest }
    }
    if (response.status !== 200 || body?.status !== 'success') {
      throw new Error('Unable to verify reschedule rejection.')
    }
    return body.data.reschedule_request
  },

  async previewDirectReschedule(
    bookingId: number,
    payload: { start_time: string; end_time: string },
  ): Promise<{
    booking: AdminBooking
    availability: RescheduleAvailabilityData
  }> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/direct-reschedule/preview/`,
      payload,
    )
    const body = response.data as {
      status: string
      data: {
        booking: AdminBooking
        availability: RescheduleAvailabilityData
      }
    }
    if (response.status !== 200 || body?.status !== 'success') {
      throw new Error('Unable to verify direct reschedule preview.')
    }
    return body.data
  },

  async directRescheduleBooking(
    bookingId: number,
    payload: {
      target_start_time: string
      target_end_time: string
      reason: string
      preview_hash?: string
      resolutions?: ConflictResolutionItem[]
    },
  ): Promise<{
    booking: AdminBooking
    displaced_bookings: AdminBooking[]
  }> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/direct-reschedule/`,
      payload,
    )
    const body = response.data as {
      status: string
      data: {
        booking: AdminBooking
        displaced_bookings: AdminBooking[]
      }
    }
    if (response.status !== 200 || body?.status !== 'success') {
      throw new Error('Unable to verify direct reschedule.')
    }
    return body.data
  },

  async assignAwaitingSlot(
    bookingId: number,
    payload: { new_start_time: string; new_end_time: string; reason: string },
  ): Promise<AdminBooking> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/assign-slot/`,
      payload,
    )
    const result = decisionResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify assigned slot.')
    }
    return result.data.data.booking
  },

  async cancelAwaitingBooking(
    bookingId: number,
    reason: string,
  ): Promise<AdminBooking> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/cancel-awaiting/`,
      { reason },
    )
    const result = decisionResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !result.success) {
      throw new Error('Unable to verify cancellation.')
    }
    return result.data.data.booking
  },
}

export function getAdminBookingErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError(error)) {
    return fallback
  }

  if (!error.response) {
    return (
      'Unable to verify the server response. ' +
      'Check your connection and refresh the queue.'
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
    return result.data.message
  }

  if (status === 403) {
    return 'Administrator permission is required.'
  }

  if (status === 404) {
    return 'The booking request could not be found.'
  }

  if (status === 409) {
    return (
      'This booking overlaps with an existing ' +
      'confirmed booking and cannot be approved.'
    )
  }

  return fallback
}

const adminAttendanceActorSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  full_name: z.string(),
})

const adminAttendanceRecordSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  user_id: z.number().int().positive().nullable(),
  username: z.string(),
  full_name: z.string(),
  status: z.enum(['PRESENT', 'ABSENT']),
  checked_in_at: dateTimeSchema.nullable(),
  marked_by: adminAttendanceActorSchema.nullable(),
  updated_at: dateTimeSchema.nullable(),
})

const adminAttendanceListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    team_id: z.number().int().positive(),
    team_name: z.string(),
    count: z.number().int().nonnegative(),
    attendances: z.array(adminAttendanceRecordSchema),
  }),
  message: z.string(),
})

const adminAttendanceUpdateResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    attendance: adminAttendanceRecordSchema,
  }),
  message: z.string(),
})

export async function getAdminBookingAttendance(
  bookingId: number,
  signal?: AbortSignal,
): Promise<AdminBookingAttendanceData> {
  const response = await apiClient.get<unknown>(
    `/admin/bookings/${bookingId}/attendance/`,
    { signal },
  )
  const result = adminAttendanceListResponseSchema.safeParse(response.data)
  if (response.status !== 200 || !result.success) {
    throw new Error('Unable to verify attendance list response.')
  }
  return result.data.data
}

export async function updateAdminBookingAttendance(
  bookingId: number,
  userId: number,
  status: AttendanceStatus,
): Promise<AttendanceRecord> {
  const response = await apiClient.patch<unknown>(
    `/admin/bookings/${bookingId}/attendance/${userId}/`,
    { status },
  )
  const result = adminAttendanceUpdateResponseSchema.safeParse(response.data)
  if (response.status !== 200 || !result.success) {
    throw new Error('Unable to verify attendance update response.')
  }
  return result.data.data.attendance
}
