export type AnalyticsPreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'custom'

export interface AnalyticsSummary {
  total_booking_requests: number
  confirmed_bookings: number
  pending_bookings: number
  rejected_bookings: number
  cancelled_bookings: number
  expired_bookings: number
  awaiting_reschedule_bookings: number
  scheduled_reserved_hours: number
  recorded_actual_hours: number | null
  bookings_with_actual_usage: number
  confirmed_missing_actual_data: number
  cancellation_rate_pct: number
  extension_count: number
  extension_minutes: number
  unique_rescheduled_bookings: number
  reschedule_events: number
  priority_override_count: number
  conflict_shifted_count: number
  conflict_cancelled_count: number
  conflict_postponed_count: number
  early_finish_count: number
  released_minutes: number
  completed_lifecycle_count: number
}

export interface ReportingPolicyData {
  is_configured: boolean
  office_open_time: string | null
  office_close_time: string | null
  working_days: number[]
  holidays: string[]
}

export interface AnalyticsReport {
  filters: {
    preset: string
    start_date: string
    end_date: string
    team_id: number | null
    team_name: string
    timezone: string
  }
  summary: AnalyticsSummary
  utilization: {
    configured: boolean
    message: string | null
    available_capacity_hours: number | null
    reserved_utilization_pct: number | null
    actual_utilization_pct: number | null
    policy: ReportingPolicyData
    trend: Array<{
      date: string
      available_hours: number
      reserved_utilization_pct: number
      actual_utilization_pct: number | null
    }>
  }
  status_distribution: Array<{ status: string; count: number }>
  lifecycle_distribution?: Array<{ status: string; count: number }>
  team_breakdown: Array<{
    team_id: number
    team_name: string
    total_requests: number
    confirmed: number
    cancelled: number
    rejected: number
    awaiting_reschedule: number
    scheduled_hours: number
    actual_hours: number | null
  }>
  daily_trends: Array<{
    date: string
    total: number
    confirmed: number
    cancelled: number
    scheduled_minutes: number
  }>
  peak_hours: Array<{ hour: number; label: string; booking_count: number }>
  metric_definitions: Record<string, string>
}

export interface EmailSettingsData {
  reminders_enabled: boolean
  lead_minutes: number[]
  allowed_lead_minutes: number[]
  catchup_window_minutes: number
}

export interface EmailDeliveryStatusData {
  counts: Record<string, number>
  total_jobs: number
  recent_failures: Array<{
    id: number
    event_type: string
    attempts: number
    last_error: string
    updated_at: string
  }>
}
