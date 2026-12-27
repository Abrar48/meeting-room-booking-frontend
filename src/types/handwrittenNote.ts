import type { MeetingNoteEligibility } from './meetingNote'

export type HandwrittenReviewStatus = 'UNVERIFIED' | 'CONFIRMED'

export type HandwrittenOcrStatus =
  | 'NOT_REQUESTED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'

export interface HandwrittenNoteAuthor {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface HandwrittenNoteLimits {
  max_upload_bytes: number
  max_stored_bytes: number
  max_pixels: number
  max_pages_per_member: number
  max_reviewed_text_length: number
}

export interface HandwrittenNote {
  id: number
  booking_id: number
  author_id: number
  page_number: number
  content_type: string
  original_filename: string
  size_bytes: number
  width: number
  height: number
  ocr_draft_text: string
  reviewed_text: string
  review_status: HandwrittenReviewStatus
  revision: number
  confirmed_at: string | null
  ocr_status: HandwrittenOcrStatus
  ocr_attempt_started_at: string | null
  ocr_attempt_completed_at: string | null
  ocr_provider: string
  ocr_model_name: string
  ocr_prompt_version: string
  ocr_usage_metadata: Record<string, unknown>
  ocr_last_error_code: string | null
  ocr_last_error_message: string | null
  created_at: string
  updated_at: string
  author?: HandwrittenNoteAuthor
}

export interface MemberHandwrittenNotesListData {
  booking_id: number
  count: number
  notes: HandwrittenNote[]
  eligibility: MeetingNoteEligibility
  limits: HandwrittenNoteLimits
}

export interface MemberHandwrittenNoteMutationData {
  booking_id: number
  note: HandwrittenNote
  eligibility: MeetingNoteEligibility
}

export interface AdminHandwrittenNotesListData {
  booking_id: number
  count: number
  total_count: number
  notes: HandwrittenNote[]
}

export interface HandwrittenErrorInfo {
  status: number | null
  errorCode: string | null
  message: string
  currentRevision?: number
  eligibility?: MeetingNoteEligibility
}
