import type { MeetingNoteEligibility } from './meetingNote'

export type AudioRecordingSource = 'TAB_AND_MIC' | 'MICROPHONE' | 'UPLOAD'

export type AudioTranscriptionStatus =
  | 'NOT_REQUESTED'
  | 'PROCESSING'
  | 'SUCCEEDED'
  | 'FAILED'

export type AudioReviewStatus = 'UNVERIFIED' | 'CONFIRMED'

export interface AudioTranscriptAuthor {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface AudioTranscriptLimits {
  enabled: boolean
  provider: string
  model: string
  max_upload_bytes: number
  max_per_booking_per_member: number
  allowed_extensions: string[]
  allowed_mime_types: string[]
  max_reviewed_text_length: number
}

export interface AudioTranscript {
  id: number
  booking_id: number
  author_id: number
  title: string
  original_filename: string
  content_type: string
  size_bytes: number
  duration_seconds: number | null
  recording_source: AudioRecordingSource
  transcription_status: AudioTranscriptionStatus
  provider: string
  model_name: string
  raw_transcript_text: string
  reviewed_text: string
  review_status: AudioReviewStatus
  confirmed_at: string | null
  revision: number
  last_error_code: string | null
  last_error_message: string | null
  created_at: string
  updated_at: string
  author?: AudioTranscriptAuthor
}

export interface MemberAudioTranscriptsListData {
  booking_id: number
  count: number
  transcripts: AudioTranscript[]
  eligibility: MeetingNoteEligibility
  limits: AudioTranscriptLimits
}

export interface MemberAudioTranscriptMutationData {
  booking_id: number
  transcript: AudioTranscript
  eligibility: MeetingNoteEligibility
}

export interface AdminAudioTranscriptsListData {
  booking_id: number
  count: number
  total_count: number
  transcripts: AudioTranscript[]
}

export interface AudioErrorInfo {
  status: number | null
  errorCode: string | null
  message: string
  currentRevision?: number
  eligibility?: MeetingNoteEligibility
}
