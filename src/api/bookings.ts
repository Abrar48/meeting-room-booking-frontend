
import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  Booking,
  BookingStatus,
  CreateBookingPayload,
  TeamRequestsData,
} from '../types/booking'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid booking datetime.',
)

const bookingSchema = z.object({
  id: z.number().int().positive(),
  team_id: z.number().int(),
  team_name: z.string(),
  requester_id: z.number().int(),
  requester_username: z.string(),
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
    team_id: z.number().int(),
    team_name: z.string(),
    count: z.number().int().nonnegative(),
    requests: z.array(bookingSchema),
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
