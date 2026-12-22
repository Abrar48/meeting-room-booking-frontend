export type MeetingNotePhase =
  | 'IN_PROGRESS'
  | 'GRACE_PERIOD'
  | 'CLOSED'
  | 'NOT_STARTED'
  | 'NOT_ELIGIBLE'

export interface MeetingNote {
  id: number
  booking_id: number
  author_id: number
  author_username: string
  content: string
  revision: number
  created_at: string
  updated_at: string
}

export interface MeetingNoteEligibility {
  can_edit: boolean
  phase: MeetingNotePhase
  lifecycle_status: string
  edit_window_ends_at: string | null
  grace_minutes: number
  blocked_reason: string | null
  max_content_length: number
}

export interface MeetingNotePayloadData {
  booking_id: number
  note: MeetingNote | null
  eligibility: MeetingNoteEligibility
}

export interface MeetingNoteConflictInfo {
  kind: 'REVISION_CONFLICT' | 'ELIGIBILITY_CONFLICT'
  message: string
  currentRevision?: number
  eligibility?: MeetingNoteEligibility
}

export interface AdminMeetingNoteAuthor {
  id: number
  username: string
  first_name: string
  last_name: string
}

export interface AdminMeetingNote {
  id: number
  booking_id: number
  author: AdminMeetingNoteAuthor
  content: string
  revision: number
  created_at: string
  updated_at: string
}

export interface AdminBookingNotesData {
  booking_id: number
  count: number
  total_count: number
  notes: AdminMeetingNote[]
}
