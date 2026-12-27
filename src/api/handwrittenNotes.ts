import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'
import type {
  AdminHandwrittenNotesListData,
  HandwrittenErrorInfo,
  MemberHandwrittenNoteMutationData,
  MemberHandwrittenNotesListData,
} from '../types/handwrittenNote'
import type { MeetingNoteEligibility } from '../types/meetingNote'

/**
 * OCR-specific client timeout (65s) without raising the global 15s Axios timeout.
 * Matches backend request deadline (45s) + provider/network slack.
 */
export const OCR_REQUEST_TIMEOUT_MS = 65_000
export const ADMIN_HANDWRITTEN_DEFAULT_LIMIT = 50

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid datetime value.',
)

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

const limitsSchema = z.object({
  max_upload_bytes: z.number().int().positive(),
  max_stored_bytes: z.number().int().positive(),
  max_pixels: z.number().int().positive(),
  max_pages_per_member: z.number().int().positive(),
  max_reviewed_text_length: z.number().int().positive(),
})

const authorSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
})

const handwrittenNoteSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  author_id: z.number().int().positive(),
  page_number: z.number().int().positive(),
  content_type: z.string(),
  original_filename: z.string(),
  size_bytes: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  ocr_draft_text: z.string(),
  reviewed_text: z.string(),
  review_status: z.enum(['UNVERIFIED', 'CONFIRMED']),
  revision: z.number().int().positive(),
  confirmed_at: dateTimeSchema.nullable(),
  ocr_status: z.enum(['NOT_REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED']),
  ocr_attempt_started_at: dateTimeSchema.nullable(),
  ocr_attempt_completed_at: dateTimeSchema.nullable(),
  ocr_provider: z.string(),
  ocr_model_name: z.string(),
  ocr_prompt_version: z.string(),
  ocr_usage_metadata: z.record(z.string(), z.unknown()),
  ocr_last_error_code: z.string().nullable(),
  ocr_last_error_message: z.string().nullable(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
  author: authorSchema.optional(),
})

const memberListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    count: z.number().int().nonnegative(),
    notes: z.array(handwrittenNoteSchema),
    eligibility: eligibilitySchema,
    limits: limitsSchema,
  }),
  message: z.string(),
})

const memberMutationResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    note: handwrittenNoteSchema,
    eligibility: eligibilitySchema,
  }),
  message: z.string(),
})

const memberDeleteResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    deleted_note_id: z.number().int().positive(),
    page_number: z.number().int().positive(),
  }),
  message: z.string(),
})

const adminListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    count: z.number().int().nonnegative(),
    total_count: z.number().int().nonnegative(),
    notes: z.array(handwrittenNoteSchema),
  }),
  message: z.string(),
})

export function parseHandwrittenError(
  error: unknown,
  fallback = 'Unable to complete the handwritten note request.',
): HandwrittenErrorInfo {
  if (!axios.isAxiosError(error)) {
    return {
      status: null,
      errorCode: null,
      message: error instanceof Error && error.message ? error.message : fallback,
    }
  }

  if (!error.response) {
    return {
      status: null,
      errorCode: error.code === 'ECONNABORTED' ? 'CLIENT_TIMEOUT' : 'NETWORK_ERROR',
      message:
        error.code === 'ECONNABORTED'
          ? 'The request timed out before the server responded. Please check the status and retry.'
          : 'Unable to reach the server. Please check your connection and try again.',
    }
  }

  const httpStatus = error.response.status
  const body = error.response.data as
    | {
        message?: unknown
        data?: {
          error_code?: unknown
          current_revision?: unknown
          eligibility?: unknown
          reviewed_text?: unknown
          image?: unknown
        }
      }
    | undefined

  const errorCode =
    typeof body?.data?.error_code === 'string' ? body.data.error_code : null

  const fieldMsg =
    (Array.isArray(body?.data?.reviewed_text) &&
      typeof body.data.reviewed_text[0] === 'string' &&
      body.data.reviewed_text[0]) ||
    (Array.isArray(body?.data?.image) &&
      typeof body.data.image[0] === 'string' &&
      body.data.image[0]) ||
    null

  let message =
    fieldMsg ||
    (typeof body?.message === 'string' && body.message.trim()
      ? body.message.trim()
      : fallback)

  if (httpStatus === 403 && !body?.message) {
    message = 'You do not have permission to access handwritten notes for this booking.'
  } else if (httpStatus === 404 && !body?.message) {
    message = 'Handwritten note not found.'
  }

  const parsedElig = eligibilitySchema.safeParse(body?.data?.eligibility)
  return {
    status: httpStatus,
    errorCode,
    message,
    currentRevision:
      typeof body?.data?.current_revision === 'number'
        ? body.data.current_revision
        : undefined,
    eligibility: parsedElig.success
      ? (parsedElig.data as MeetingNoteEligibility)
      : undefined,
  }
}

export const handwrittenNotesApi = {
  async listMemberNotes(
    bookingId: number,
    signal?: AbortSignal,
  ): Promise<MemberHandwrittenNotesListData> {
    const response = await apiClient.get<unknown>(
      `/bookings/${bookingId}/handwritten-notes/`,
      { signal },
    )
    const parsed = memberListResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify handwritten notes response.')
    }
    return parsed.data.data
  },

  async uploadMemberNote(
    bookingId: number,
    file: File,
    signal?: AbortSignal,
  ): Promise<MemberHandwrittenNoteMutationData> {
    const formData = new FormData()
    formData.append('image', file)
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/handwritten-notes/`,
      formData,
      {
        signal,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    const parsed = memberMutationResponseSchema.safeParse(response.data)
    if (response.status !== 201 || !parsed.success) {
      throw new Error('Unable to verify uploaded handwritten note response.')
    }
    return parsed.data.data
  },

  async fetchMemberImageBlob(
    bookingId: number,
    noteId: number,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/bookings/${bookingId}/handwritten-notes/${noteId}/image/`,
      {
        responseType: 'blob',
        signal,
        headers: { Accept: 'image/jpeg, image/png, */*' },
      },
    )
    if (response.status !== 200 || !(response.data instanceof Blob)) {
      throw new Error('Unable to load private handwritten note image.')
    }
    return response.data
  },

  async runMemberOcr(
    bookingId: number,
    noteId: number,
    signal?: AbortSignal,
  ): Promise<MemberHandwrittenNoteMutationData> {
    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/handwritten-notes/${noteId}/ocr/`,
      {},
      {
        signal,
        timeout: OCR_REQUEST_TIMEOUT_MS,
      },
    )
    const parsed = memberMutationResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify OCR extraction response.')
    }
    return parsed.data.data
  },

  async reviewMemberNote(
    bookingId: number,
    noteId: number,
    payload: {
      reviewed_text: string
      confirm: boolean
      expected_revision: number
    },
    signal?: AbortSignal,
  ): Promise<MemberHandwrittenNoteMutationData> {
    const response = await apiClient.put<unknown>(
      `/bookings/${bookingId}/handwritten-notes/${noteId}/review/`,
      payload,
      { signal },
    )
    const parsed = memberMutationResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify reviewed handwritten note response.')
    }
    return parsed.data.data
  },

  async deleteHandwrittenNote(
    bookingId: number,
    noteId: number,
    signal?: AbortSignal,
  ): Promise<{ booking_id: number; deleted_note_id: number; page_number: number }> {
    const response = await apiClient.delete<unknown>(
      `/bookings/${bookingId}/handwritten-notes/${noteId}/`,
      { signal },
    )
    const parsed = memberDeleteResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify handwritten note deletion response.')
    }
    return parsed.data.data
  },

  async replaceHandwrittenNoteImage(
    bookingId: number,
    noteId: number,
    file: File,
    expectedRevision?: number,
    signal?: AbortSignal,
  ): Promise<MemberHandwrittenNoteMutationData> {
    const formData = new FormData()
    formData.append('image', file)
    if (expectedRevision !== undefined) {
      formData.append('expected_revision', String(expectedRevision))
    }
    const response = await apiClient.put<unknown>(
      `/bookings/${bookingId}/handwritten-notes/${noteId}/image/`,
      formData,
      {
        signal,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    const parsed = memberMutationResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify replaced handwritten note response.')
    }
    return parsed.data.data
  },

  async listAdminNotes(
    bookingId: number,
    options?: { limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<AdminHandwrittenNotesListData> {
    const response = await apiClient.get<unknown>(
      `/admin/bookings/${bookingId}/handwritten-notes/`,
      {
        params: {
          limit: options?.limit ?? ADMIN_HANDWRITTEN_DEFAULT_LIMIT,
          offset: options?.offset ?? 0,
        },
        signal,
      },
    )
    const parsed = adminListResponseSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify admin handwritten notes response.')
    }
    return parsed.data.data
  },

  async fetchAdminImageBlob(
    bookingId: number,
    noteId: number,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/admin/bookings/${bookingId}/handwritten-notes/${noteId}/image/`,
      {
        responseType: 'blob',
        signal,
        headers: { Accept: 'image/jpeg, image/png, */*' },
      },
    )
    if (response.status !== 200 || !(response.data instanceof Blob)) {
      throw new Error('Unable to load private handwritten note image.')
    }
    return response.data
  },
}
