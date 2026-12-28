import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'
import type {
  AdminAudioTranscriptsListData,
  AudioErrorInfo,
  AudioRecordingSource,
  MemberAudioTranscriptMutationData,
  MemberAudioTranscriptsListData,
} from '../types/audioTranscript'
import type { MeetingNoteEligibility } from '../types/meetingNote'

/**
 * Audio transcription timeout (100s) without increasing the global 15s Axios timeout.
 * Matches backend Whisper timeout (90s) + network slack.
 */
export const AUDIO_TRANSCRIBE_TIMEOUT_MS = 100_000
export const ADMIN_AUDIO_DEFAULT_LIMIT = 50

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
  enabled: z.boolean(),
  provider: z.string(),
  model: z.string(),
  max_upload_bytes: z.number().int().positive(),
  max_per_booking_per_member: z.number().int().positive(),
  allowed_extensions: z.array(z.string()),
  allowed_mime_types: z.array(z.string()),
  max_reviewed_text_length: z.number().int().positive(),
})

const authorSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  first_name: z.string(),
  last_name: z.string(),
})

const transcriptSchema = z.object({
  id: z.number().int().positive(),
  booking_id: z.number().int().positive(),
  author_id: z.number().int().positive(),
  title: z.string(),
  original_filename: z.string(),
  content_type: z.string(),
  size_bytes: z.number().int().nonnegative(),
  duration_seconds: z.number().int().nonnegative().nullable(),
  recording_source: z.enum(['TAB_AND_MIC', 'MICROPHONE', 'UPLOAD']),
  transcription_status: z.enum([
    'NOT_REQUESTED',
    'PROCESSING',
    'SUCCEEDED',
    'FAILED',
  ]),
  provider: z.string(),
  model_name: z.string(),
  raw_transcript_text: z.string(),
  reviewed_text: z.string(),
  review_status: z.enum(['UNVERIFIED', 'CONFIRMED']),
  confirmed_at: dateTimeSchema.nullable(),
  revision: z.number().int().positive(),
  last_error_code: z.string().nullable(),
  last_error_message: z.string().nullable(),
  created_at: dateTimeSchema,
  updated_at: dateTimeSchema,
  author: authorSchema.optional(),
})

const memberListSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    count: z.number().int().nonnegative(),
    transcripts: z.array(transcriptSchema),
    eligibility: eligibilitySchema,
    limits: limitsSchema,
  }),
  message: z.string(),
})

const memberMutationSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    transcript: transcriptSchema,
    eligibility: eligibilitySchema,
  }),
  message: z.string(),
})

const memberDeleteSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    deleted_transcript_id: z.number().int().positive(),
  }),
  message: z.string(),
})

const adminListSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    booking_id: z.number().int().positive(),
    count: z.number().int().nonnegative(),
    total_count: z.number().int().nonnegative(),
    transcripts: z.array(transcriptSchema),
  }),
  message: z.string(),
})

export function parseAudioError(
  error: unknown,
  fallback = 'Unable to complete the audio transcript request.',
): AudioErrorInfo {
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
          ? 'The transcription request timed out. Please try a shorter recording or retry.'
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
          audio?: unknown
        }
      }
    | undefined

  const errorCode =
    typeof body?.data?.error_code === 'string' ? body.data.error_code : null

  const fieldMsg =
    (Array.isArray(body?.data?.reviewed_text) &&
      typeof body.data.reviewed_text[0] === 'string' &&
      body.data.reviewed_text[0]) ||
    (Array.isArray(body?.data?.audio) &&
      typeof body.data.audio[0] === 'string' &&
      body.data.audio[0]) ||
    null

  let message =
    fieldMsg ||
    (typeof body?.message === 'string' && body.message.trim()
      ? body.message.trim()
      : fallback)

  if (httpStatus === 403 && !body?.message) {
    message = 'You do not have permission to access audio transcripts for this booking.'
  } else if (httpStatus === 404 && !body?.message) {
    message = 'Audio transcript not found.'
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

export const audioTranscriptsApi = {
  async listAudioTranscripts(
    bookingId: number,
    signal?: AbortSignal,
  ): Promise<MemberAudioTranscriptsListData> {
    const response = await apiClient.get<unknown>(
      `/bookings/${bookingId}/audio-transcripts/`,
      { signal },
    )
    const parsed = memberListSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify audio transcripts response.')
    }
    return parsed.data.data
  },

  async transcribeAudioFile(
    bookingId: number,
    file: File,
    options?: {
      title?: string
      duration_seconds?: number
      recording_source?: AudioRecordingSource
    },
    signal?: AbortSignal,
  ): Promise<MemberAudioTranscriptMutationData> {
    const formData = new FormData()
    formData.append('audio', file)
    if (options?.title?.trim()) {
      formData.append('title', options.title.trim())
    }
    if (typeof options?.duration_seconds === 'number') {
      formData.append('duration_seconds', String(Math.max(0, Math.round(options.duration_seconds))))
    }
    if (options?.recording_source) {
      formData.append('recording_source', options.recording_source)
    }

    const response = await apiClient.post<unknown>(
      `/bookings/${bookingId}/audio-transcripts/transcribe/`,
      formData,
      {
        signal,
        timeout: AUDIO_TRANSCRIBE_TIMEOUT_MS,
        headers: { 'Content-Type': 'multipart/form-data' },
      },
    )
    const parsed = memberMutationSchema.safeParse(response.data)
    if (response.status !== 201 || !parsed.success) {
      throw new Error('Unable to verify audio transcription response.')
    }
    return parsed.data.data
  },

  async reviewAudioTranscript(
    bookingId: number,
    transcriptId: number,
    payload: {
      reviewed_text: string
      confirm: boolean
      expected_revision?: number
    },
    signal?: AbortSignal,
  ): Promise<MemberAudioTranscriptMutationData> {
    const response = await apiClient.patch<unknown>(
      `/bookings/${bookingId}/audio-transcripts/${transcriptId}/review/`,
      payload,
      { signal },
    )
    const parsed = memberMutationSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify reviewed audio transcript response.')
    }
    return parsed.data.data
  },

  async deleteAudioTranscript(
    bookingId: number,
    transcriptId: number,
    signal?: AbortSignal,
  ): Promise<{ booking_id: number; deleted_transcript_id: number }> {
    const response = await apiClient.delete<unknown>(
      `/bookings/${bookingId}/audio-transcripts/${transcriptId}/`,
      { signal },
    )
    const parsed = memberDeleteSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify audio transcript deletion response.')
    }
    return parsed.data.data
  },

  async listAdminAudioTranscripts(
    bookingId: number,
    options?: { limit?: number; offset?: number },
    signal?: AbortSignal,
  ): Promise<AdminAudioTranscriptsListData> {
    const response = await apiClient.get<unknown>(
      `/admin/bookings/${bookingId}/audio-transcripts/`,
      {
        params: {
          limit: options?.limit ?? ADMIN_AUDIO_DEFAULT_LIMIT,
          offset: options?.offset ?? 0,
        },
        signal,
      },
    )
    const parsed = adminListSchema.safeParse(response.data)
    if (response.status !== 200 || !parsed.success) {
      throw new Error('Unable to verify admin audio transcripts response.')
    }
    return parsed.data.data
  },
}
