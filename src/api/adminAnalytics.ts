import apiClient from './client'
import type {
  AnalyticsPreset,
  AnalyticsReport,
  EmailDeliveryStatusData,
  EmailSettingsData,
  ReportingPolicyData,
} from '../types/analytics'

export interface AnalyticsQuery {
  preset: AnalyticsPreset
  startDate?: string
  endDate?: string
  teamId?: number | null
}

function buildParams(q: AnalyticsQuery): Record<string, string> {
  const params: Record<string, string> = { preset: q.preset }
  if (q.preset === 'custom') {
    if (q.startDate) params.start_date = q.startDate
    if (q.endDate) params.end_date = q.endDate
  }
  if (q.teamId) {
    params.team_id = String(q.teamId)
  }
  return params
}

export const adminAnalyticsApi = {
  async getReport(query: AnalyticsQuery, signal?: AbortSignal): Promise<AnalyticsReport> {
    const res = await apiClient.get<{ status: string; data: AnalyticsReport }>(
      '/admin/analytics/',
      { params: buildParams(query), signal },
    )
    return res.data.data
  },

  async savePolicy(payload: {
    office_open_time: string
    office_close_time: string
    working_days: number[]
    holidays: string[]
  }): Promise<ReportingPolicyData> {
    const res = await apiClient.put<{ status: string; data: ReportingPolicyData }>(
      '/admin/analytics/policy/',
      payload,
    )
    return res.data.data
  },

  async downloadExport(
    query: AnalyticsQuery,
    exportFormat: 'csv' | 'xlsx' | 'pdf',
  ): Promise<void> {
    const params = { ...buildParams(query), export_format: exportFormat }
    const res = await apiClient.get<Blob>('/admin/analytics/export/', {
      params,
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(res.data)
    const link = document.createElement('a')
    link.href = url
    link.download = `meeting_room_analytics.${exportFormat}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },

  async getEmailSettings(signal?: AbortSignal): Promise<EmailSettingsData> {
    const res = await apiClient.get<{ status: string; data: EmailSettingsData }>(
      '/admin/email-settings/',
      { signal },
    )
    return res.data.data
  },

  async saveEmailSettings(payload: Partial<EmailSettingsData>): Promise<EmailSettingsData> {
    const res = await apiClient.put<{ status: string; data: EmailSettingsData }>(
      '/admin/email-settings/',
      payload,
    )
    return res.data.data
  },

  async getEmailStatus(signal?: AbortSignal): Promise<EmailDeliveryStatusData> {
    const res = await apiClient.get<{ status: string; data: EmailDeliveryStatusData }>(
      '/admin/email-status/',
      { signal },
    )
    return res.data.data
  },
}
