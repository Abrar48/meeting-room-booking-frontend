import axios from 'axios'
import apiClient from './client'

import type {
  ApiResponse,
  ChangePasswordPayload,
  LoginCredentials,
  LoginData,
  ProfileData,
  UpdateProfilePayload,
  UserProfile,
} from '../types/auth'

export interface ProfileApiError {
  message: string
  fieldErrors: Record<string, string>
}

export const authApi = {
  async login(
    credentials: LoginCredentials,
  ): Promise<LoginData> {
    const response = await apiClient.post<
      ApiResponse<LoginData>
    >('/auth/login/', credentials)

    return response.data.data
  },

  async getProfile(
    signal?: AbortSignal,
  ): Promise<UserProfile> {
    const response = await apiClient.get<
      ApiResponse<ProfileData>
    >('/auth/me/', { signal })

    return response.data.data.user
  },

  async updateProfile(
    payload: UpdateProfilePayload,
  ): Promise<UserProfile> {
    const response = await apiClient.patch<
      ApiResponse<ProfileData>
    >('/auth/me/', payload)

    return response.data.data.user
  },

  async changePassword(
    payload: ChangePasswordPayload,
  ): Promise<string> {
    const response = await apiClient.post<
      ApiResponse<Record<string, never>>
    >('/auth/change-password/', payload)

    return response.data.message
  },
}

function extractFirstError(
  value: unknown,
): string | null {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = extractFirstError(item)
      if (text) {
        return text
      }
    }
  }
  return null
}

export function getProfileApiError(
  error: unknown,
  fallback: string,
): ProfileApiError {
  if (!axios.isAxiosError(error) || !error.response) {
    return {
      message: fallback,
      fieldErrors: {},
    }
  }

  const body = error.response.data as
    | {
        message?: unknown
        data?: Record<string, unknown>
      }
    | undefined

  const fieldErrors: Record<string, string> = {}
  if (body?.data && typeof body.data === 'object') {
    for (const [key, val] of Object.entries(
      body.data,
    )) {
      const text = extractFirstError(val)
      if (text) {
        fieldErrors[key] = text
      }
    }
  }

  const firstField = Object.values(fieldErrors)[0]
  const rawMessage =
    typeof body?.message === 'string'
      ? body.message
      : ''

  const message =
    rawMessage === 'Validation failed.' && firstField
      ? firstField
      : rawMessage || fallback

  return { message, fieldErrors }
}

export function getAuthErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<ApiResponse<unknown>>(error)) {
    return fallback
  }

  if (
    error.code === 'ECONNABORTED' ||
    error.code === 'ETIMEDOUT'
  ) {
    return 'The request timed out. Please try again.'
  }

  if (!error.response) {
    return 'Unable to connect to the server. Please try again.'
  }

  switch (error.response.status) {
    case 400:
      return 'Unable to sign in. Please check your credentials.'

    case 401:
      return 'Invalid username or password. Please try again.'

    case 403:
      return 'Unable to sign in. Please contact your administrator.'

    case 429:
      return 'Too many requests. Please try again later.'

    case 500:
    case 502:
    case 503:
    case 504:
      return 'The server is temporarily unavailable. Please try again.'

    default:
      return fallback
  }
}