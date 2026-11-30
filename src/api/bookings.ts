import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  Booking,
  CreateBookingPayload,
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

const createBookingResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking: bookingSchema,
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
      createBookingResponseSchema.safeParse(
        response.data,
      )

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