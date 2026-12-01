
import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  AdminBooking,
  AdminBookingsData,
  AdminBookingDecision,
  AdminCancelPayload,
  AdminDecisionPayload,
  AdminReassignData,
  AdminReassignPayload,
} from '../types/adminBooking'

import type { BookingStatus } from '../types/booking'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid booking datetime.',
)

const requesterSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  email: z.string(),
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
  status: z.enum([
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
  ]),
  notes: z.string(),
  decision_note: z.string(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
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
