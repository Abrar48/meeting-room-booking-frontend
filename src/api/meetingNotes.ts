import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'
import type {
  MeetingNoteConflictInfo,
  MeetingNoteEligibility,
  MeetingNotePayloadData,
} from '../types/meetingNote'

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid datetime value.',
)

const meetingNoteSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  author_id: z.number().int().positive(),
  author_username: z.string(),
  content: z.string(),
  revision: z.number().int().positive(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
})

const eligibilitySchema = z.object({
  can_edit: z.boolean(),
  phase: z.enum([
    'IN_PROGRESS',
    'GRACE_PERIOD',
    'CLOSED',
    'NOT_STARTED',
    'NOT_ELIGIBLE',
  ]),
  lifecycle_status: z.string(),
  edit_window_ends_at: dateTimeSchema.nullable(),
  grace_minutes: z.number().int().nonnegative(),
  blocked_reason: z.string().nullable(),
  max_content_length: z.number().int().positive(),
})

const noteResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    note: meetingNoteSchema.nullable(),
    eligibility: eligibilitySchema,
  }),
  message: z.string(),
})

export function parseMeetingNoteConflict(
  error: unknown,
): MeetingNoteConflictInfo | null {
  if (!axios.isAxiosError(error) || error.response?.status !== 409) {
    return null
  }
  const body = error.response.data as
    | {
        message?: unknown
        data?: {
          current_revision?: unknown
          eligibility?: unknown
        }
      }
    | undefined

  const msg =
    typeof body?.message === 'string' && body.message.trim()
      ? body.message.trim()
      : 'Unable to save meeting note due to a conflict.'

  if (typeof body?.data?.current_revision === 'number') {
    return {
      kind: 'REVISION_CONFLICT',
      message: msg,
      currentRevision: body.data.current_revision,
    }
  }

  const parsedElig = eligibilitySchema.safeParse(body?.data?.eligibility)
  return {
    kind: 'ELIGIBILITY_CONFLICT',
    message: msg,
    eligibility: parsedElig.success
      ? (parsedElig.data as MeetingNoteEligibility)
      : undefined,
  }
}

export function getMeetingNoteErrorMessage(
  error: unknown,
  fallback = 'Unable to save your meeting note.',
): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Unable to reach the server. Your unsaved changes are preserved in memory.'
    }
    const body = error.response.data as
      | {
          message?: unknown
          data?: Record<string, unknown>
        }
      | undefined
    if (error.response.status === 403) {
      return (
        (typeof body?.message === 'string' && body.message.trim()) ||
        'You do not have permission to access notes for this booking.'
      )
    }
    if (error.response.status === 404) {
      return 'Booking not found.'
    }
    const contentErr = body?.data?.content
    if (Array.isArray(contentErr) && typeof contentErr[0] === 'string') {
      return contentErr[0]
    }
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message.trim()
    }
  }
  return fallback
}

export const meetingNotesApi = {
  async getMyNote(
    bookingId: number,
    signal?: AbortSignal,
  ): Promise<MeetingNotePayloadData> {
    const response = await apiClient.get<unknown>(
      `/bookings/${bookingId}/notes/me/`,
      { signal },
    )
    const parsed = noteResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify meeting note response.')
    }
    return parsed.data.data
  },

  async saveMyNote(
    bookingId: number,
    payload: { content: string; expected_revision: number },
    signal?: AbortSignal,
  ): Promise<MeetingNotePayloadData> {
    const response = await apiClient.put<unknown>(
      `/bookings/${bookingId}/notes/me/`,
      payload,
      { signal },
    )
    const parsed = noteResponseSchema.safeParse(response.data)
    if (
      (response.status !== 200 && response.status !== 201) ||
      !parsed.success
    ) {
      throw new Error('Unable to verify saved meeting note response.')
    }
    return parsed.data.data
  },
}
