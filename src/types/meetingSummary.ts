export type MeetingSummaryStatus =
  | 'NOT_GENERATED'
  | 'GENERATING'
  | 'COMPLETED'
  | 'FAILED'

export interface MeetingSummaryActionItem {
  id: string
  task: string
  owner: string
  deadline: string
}

export interface MeetingSummarySection {
  overview: string
  key_decisions: string[]
  action_items: MeetingSummaryActionItem[]
  unresolved_issues: string[]
  next_meeting: string
  conflicts_needing_review: string[]
}

export interface MeetingSummaryContent {
  bengali: MeetingSummarySection
  english: MeetingSummarySection
}

export interface MeetingSummarySourceManifestItem {
  source_label?: string
  note_id?: number
  revision?: number
  char_length?: number
}

export interface MeetingSummaryUsage {
  prompt_tokens?: number | null
  completion_tokens?: number | null
  total_tokens?: number | null
  latency_ms?: number | null
  retries_used?: number | null
  estimated_input_tokens?: number | null
}

export interface MeetingSummaryMetadata {
  provider: string
  model_name: string
  prompt_version: string
  schema_version: string
  source_note_count: number
  source_fingerprint: string
  source_manifest: MeetingSummarySourceManifestItem[]
  usage: MeetingSummaryUsage
  completed_at: string | null
  attempt_started_at: string | null
  attempt_completed_at: string | null
  last_error_code: string | null
  last_error_message: string | null
}

export interface MeetingSummaryEligibility {
  eligible: boolean
  reason_code: string | null
  reason: string | null
  lifecycle_status: string
  note_phase: string
  source_note_count: number
  edit_window_ends_at: string | null
}

export interface MeetingSummaryPayloadData {
  booking_id: number
  status: MeetingSummaryStatus
  has_summary: boolean
  is_stale: boolean
  cached: boolean
  is_ai_generated: boolean
  summary: MeetingSummaryContent | null
  metadata: MeetingSummaryMetadata | null
  eligibility: MeetingSummaryEligibility
}

export interface ParsedSummaryError {
  status: number | null
  errorCode: string | null
  message: string
  isAmbiguous: boolean
}
