import axios from 'axios'

import apiClient from './client'
import type { ApiResponse } from '../types/auth'
import type {
  AdminRegistrationDetailResponse,
  AdminRegistrationListResponse,
  AdminRegistrationRequest,
  RegistrationStatus,
  RegistrationSubmitPayload,
  RegistrationSubmitResult,
  RegistrationTeam,
} from '../types/registration'

export const REGISTRATION_COUNT_UPDATED_EVENT =
  'auth:registration-count-updated'

export function notifyRegistrationCountUpdated() {
  window.dispatchEvent(
    new CustomEvent(REGISTRATION_COUNT_UPDATED_EVENT),
  )
}

export function getRegistrationFieldErrors(
  error: unknown,
): Record<string, string> {
  if (!axios.isAxiosError(error) || !error.response) {
    return {}
  }

  const body = error.response.data as
    | { data?: unknown }
    | undefined

  if (
    !body?.data ||
    typeof body.data !== 'object' ||
    Array.isArray(body.data)
  ) {
    return {}
  }

  const result: Record<string, string> = {}
  for (const [key, val] of Object.entries(
    body.data as Record<string, unknown>,
  )) {
    if (Array.isArray(val) && typeof val[0] === 'string') {
      result[key] = val[0]
    } else if (typeof val === 'string') {
      result[key] = val
    }
  }
  return result
}

export function getRegistrationErrorMessage(
  error: unknown,
  fallback = 'Unable to complete the request. Please try again.',
): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Unable to reach the server. Please check your connection and try again.'
    }
    const body = error.response.data as
      | { message?: unknown; data?: unknown }
      | undefined
    if (
      typeof body?.message === 'string' &&
      body.message.trim() &&
      body.message !== 'Validation failed.'
    ) {
      return body.message
    }
    const fieldErrors = getRegistrationFieldErrors(error)
    const firstFieldError = Object.values(fieldErrors)[0]
    if (firstFieldError) {
      return firstFieldError
    }
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message
    }
  }
  return fallback
}

export const registrationApi = {
  async getPublicTeams(
    signal?: AbortSignal,
  ): Promise<RegistrationTeam[]> {
    const res = await apiClient.get<
      ApiResponse<{ teams: RegistrationTeam[] }>
    >('/auth/registration-teams/', {
      signal,
      timeout: 25000,
    })
    return res.data.data.teams
  },

  async submitRegistration(
    payload: RegistrationSubmitPayload,
  ): Promise<{
    message: string
    registration: RegistrationSubmitResult
  }> {
    const res = await apiClient.post<
      ApiResponse<{ registration: RegistrationSubmitResult }>
    >('/auth/register/', payload, {
      timeout: 25000,
    })
    return {
      message: res.data.message,
      registration: res.data.data.registration,
    }
  },

  async adminListRequests(
    params?: {
      status?: RegistrationStatus | 'ALL'
      search?: string
      team_id?: number | ''
      limit?: number
      offset?: number
    },
    signal?: AbortSignal,
  ): Promise<AdminRegistrationListResponse> {
    const query = new URLSearchParams()
    if (params?.status) {
      query.set('status', params.status)
    }
    if (params?.search?.trim()) {
      query.set('search', params.search.trim())
    }
    if (typeof params?.team_id === 'number') {
      query.set('team_id', String(params.team_id))
    }
    if (typeof params?.limit === 'number') {
      query.set('limit', String(params.limit))
    }
    if (typeof params?.offset === 'number') {
      query.set('offset', String(params.offset))
    }

    const qs = query.toString()
    const url = qs
      ? `/admin/registration-requests/?${qs}`
      : '/admin/registration-requests/'

    const res = await apiClient.get<
      ApiResponse<AdminRegistrationListResponse>
    >(url, { signal })
    return res.data.data
  },

  async adminGetRequest(
    requestId: number,
    signal?: AbortSignal,
  ): Promise<AdminRegistrationDetailResponse> {
    const res = await apiClient.get<
      ApiResponse<AdminRegistrationDetailResponse>
    >(`/admin/registration-requests/${requestId}/`, { signal })
    return res.data.data
  },

  async adminApproveRequest(
    requestId: number,
    payload: { team_id?: number; decision_note?: string },
  ): Promise<AdminRegistrationRequest> {
    const res = await apiClient.post<
      ApiResponse<{ request: AdminRegistrationRequest }>
    >(`/admin/registration-requests/${requestId}/approve/`, payload)
    notifyRegistrationCountUpdated()
    return res.data.data.request
  },

  async adminRejectRequest(
    requestId: number,
    payload: { decision_note?: string },
  ): Promise<AdminRegistrationRequest> {
    const res = await apiClient.post<
      ApiResponse<{ request: AdminRegistrationRequest }>
    >(`/admin/registration-requests/${requestId}/reject/`, payload)
    notifyRegistrationCountUpdated()
    return res.data.data.request
  },
}
