import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'
import type {
  MeetingSummaryPayloadData,
  ParsedSummaryError,
} from '../types/meetingSummary'

/**
 * Generation-specific client timeout (65s).
 * Backend provider timeout is 30s, backend overall request deadline is 45s,
 * and Render Gunicorn worker timeout is 60s. Keeping 65s here avoids cutting
 * off legitimate generation responses without raising the global 15s timeout.
 */
export const SUMMARY_GENERATE_TIMEOUT_MS = 65_000

const dateTimeSchema = z.string().refine(
  (value) =>
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value)),
  'Invalid datetime value.',
)

const actionItemSchema = z.object({
  id: z.string(),
  task: z.string(),
  owner: z.string(),
  deadline: z.string(),
})

const summarySectionSchema = z.object({
  overview: z.string(),
  key_decisions: z.array(z.string()),
  action_items: z.array(actionItemSchema),
  unresolved_issues: z.array(z.string()),
  next_meeting: z.string(),
  conflicts_needing_review: z.array(z.string()),
})

const metadataSchema = z.object({
  provider: z.string(),
  model_name: z.string(),
  prompt_version: z.string(),
  schema_version: z.string(),
  source_note_count: z.number().int().nonnegative(),
  source_fingerprint: z.string(),
  source_manifest: z.array(
    z.object({
      source_label: z.string().optional(),
      note_id: z.number().int().optional(),
      revision: z.number().int().optional(),
      char_length: z.number().int().optional(),
    }),
  ),
  usage: z
    .object({
      prompt_tokens: z.number().nullable().optional(),
      completion_tokens: z.number().nullable().optional(),
      total_tokens: z.number().nullable().optional(),
      latency_ms: z.number().nullable().optional(),
      retries_used: z.number().nullable().optional(),
      estimated_input_tokens: z.number().nullable().optional(),
    })
    .passthrough(),
  completed_at: dateTimeSchema.nullable(),
  attempt_started_at: dateTimeSchema.nullable(),
  attempt_completed_at: dateTimeSchema.nullable(),
  last_error_code: z.string().nullable(),
  last_error_message: z.string().nullable(),
})

const eligibilitySchema = z.object({
  eligible: z.boolean(),
  reason_code: z.string().nullable(),
  reason: z.string().nullable(),
  lifecycle_status: z.string(),
  note_phase: z.string(),
  source_note_count: z.number().int().nonnegative(),
  edit_window_ends_at: dateTimeSchema.nullable(),
})

const summaryResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    status: z.enum(['NOT_GENERATED', 'GENERATING', 'COMPLETED', 'FAILED']),
    has_summary: z.boolean(),
    is_stale: z.boolean(),
    cached: z.boolean(),
    is_ai_generated: z.boolean(),
    summary: z
      .object({
        bengali: summarySectionSchema,
        english: summarySectionSchema,
      })
      .nullable(),
    metadata: metadataSchema.nullable(),
    eligibility: eligibilitySchema,
  }),
  message: z.string(),
})

export function parseSummaryError(
  error: unknown,
  fallback = 'Unable to process AI summary request.',
): ParsedSummaryError {
  if (!axios.isAxiosError(error)) {
    return {
      status: null,
      errorCode: null,
      message: fallback,
      isAmbiguous: false,
    }
  }

  if (!error.response) {
    const isTimeout = error.code === 'ECONNABORTED'
    return {
      status: null,
      errorCode: isTimeout ? 'CLIENT_TIMEOUT' : 'NETWORK_ERROR',
      message: isTimeout
        ? 'The summary request took longer than expected to respond. The server may still be finishing generation—check status before retrying.'
        : 'Unable to reach the server. Check your connection and check the current summary status before retrying.',
      isAmbiguous: true,
    }
  }

  const httpStatus = error.response.status
  const body = error.response.data as
    | {
        message?: unknown
        data?: { error_code?: unknown }
      }
    | undefined
  const errorCode =
    typeof body?.data?.error_code === 'string' && body.data.error_code.trim()
      ? body.data.error_code.trim()
      : null
  const serverMsg =
    typeof body?.message === 'string' && body.message.trim()
      ? body.message.trim()
      : null

  if (httpStatus === 401) {
    return {
      status: 401,
      errorCode,
      message: serverMsg || 'Your session has expired. Please log in again.',
      isAmbiguous: false,
    }
  }
  if (httpStatus === 403) {
    return {
      status: 403,
      errorCode,
      message:
        serverMsg ||
        'Administrator permission is required to access AI meeting summaries.',
      isAmbiguous: false,
    }
  }
  if (httpStatus === 404) {
    return {
      status: 404,
      errorCode,
      message: serverMsg || 'Booking not found.',
      isAmbiguous: false,
    }
  }
  if (httpStatus === 504 || errorCode === 'PROVIDER_TIMEOUT') {
    return {
      status: httpStatus,
      errorCode: errorCode || 'PROVIDER_TIMEOUT',
      message:
        serverMsg ||
        'The AI provider timed out. Check the current summary status before trying again.',
      isAmbiguous: true,
    }
  }

  return {
    status: httpStatus,
    errorCode,
    message: serverMsg || fallback,
    isAmbiguous: false,
  }
}

export const meetingSummariesApi = {
  async getBookingSummary(
    bookingId: number,
    signal?: AbortSignal,
  ): Promise<MeetingSummaryPayloadData> {
    const response = await apiClient.get<unknown>(
      `/admin/bookings/${bookingId}/summary/`,
      { signal },
    )
    const parsed = summaryResponseSchema.safeParse(response.data)
    if (
      response.status !== 200 ||
      !parsed.success ||
      parsed.data.data.booking_id !== bookingId
    ) {
      throw new Error('Unable to verify AI meeting summary response.')
    }
    return parsed.data.data
  },

  async generateBookingSummary(
    bookingId: number,
    signal?: AbortSignal,
  ): Promise<MeetingSummaryPayloadData> {
    const response = await apiClient.post<unknown>(
      `/admin/bookings/${bookingId}/summary/generate/`,
      {},
      {
        signal,
        timeout: SUMMARY_GENERATE_TIMEOUT_MS,
      },
    )
    const parsed = summaryResponseSchema.safeParse(response.data)
    if (
      (response.status !== 200 && response.status !== 201) ||
      !parsed.success ||
      parsed.data.data.booking_id !== bookingId
    ) {
      throw new Error('Unable to verify generated AI meeting summary response.')
    }
    return parsed.data.data
  },
}
