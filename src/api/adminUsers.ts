import axios from 'axios'
import { z } from 'zod'

import apiClient from './client'

import type {
  AdminTeam,
  AdminTeamCreatePayload,
  AdminTeamsData,
  AdminUserCreatePayload,
  AdminUserRecord,
  AdminUsersData,
  AdminUserUpdatePayload,
} from '../types/adminUser'

const teamSchema = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  description: z.string().optional().default(''),
  member_count: z.number().int().nonnegative().optional(),
})

const teamsListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    count: z.number().int().nonnegative(),
    teams: z.array(teamSchema),
  }),
  message: z.string(),
})

const teamCreateResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    team: teamSchema,
  }),
  message: z.string(),
})

const userSchema = z.object({
  id: z.number().int().positive(),
  username: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  role: z.enum(['ADMIN', 'TEAM_MEMBER']),
  team_id: z.number().int().positive().nullable(),
  team_name: z.string().nullable(),
  is_active: z.boolean().optional(),
})

const userCreateResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    user: userSchema,
  }),
  message: z.string(),
})

const usersListResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    count: z.number().int().nonnegative(),
    users: z.array(userSchema),
  }),
  message: z.string(),
})

const userDeleteResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    deleted_user_id: z.number().int().positive(),
    deleted_username: z.string(),
  }),
  message: z.string(),
})

const errorResponseSchema = z.object({
  status: z.literal('error'),
  message: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
})

export interface AdminUserApiError {
  message: string
  fieldErrors: Record<string, string>
}

export const adminUsersApi = {
  async getTeams(
    signal?: AbortSignal,
  ): Promise<AdminTeamsData> {
    const response = await apiClient.get<unknown>(
      '/admin/teams/',
      { signal },
    )

    const result =
      teamsListResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.count !==
        result.data.data.teams.length
    ) {
      throw new Error(
        'Unable to verify the teams directory response.',
      )
    }

    return result.data.data
  },

  async getUsers(
    signal?: AbortSignal,
  ): Promise<AdminUsersData> {
    const response = await apiClient.get<unknown>(
      '/admin/users/',
      { signal },
    )

    const result =
      usersListResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.count !==
        result.data.data.users.length
    ) {
      throw new Error(
        'Unable to verify the users directory response.',
      )
    }

    return result.data.data
  },

  async createTeam(
    payload: AdminTeamCreatePayload,
  ): Promise<AdminTeam> {
    const response = await apiClient.post<unknown>(
      '/admin/teams/',
      payload,
    )

    const result =
      teamCreateResponseSchema.safeParse(
        response.data,
      )

    if (
      (response.status !== 201 &&
        response.status !== 200) ||
      !result.success
    ) {
      throw new Error(
        'Unable to verify the created team response.',
      )
    }

    return result.data.data.team
  },

  async createUser(
    payload: AdminUserCreatePayload,
  ): Promise<AdminUserRecord> {
    const response = await apiClient.post<unknown>(
      '/admin/users/',
      payload,
    )

    const result =
      userCreateResponseSchema.safeParse(
        response.data,
      )

    if (
      (response.status !== 201 &&
        response.status !== 200) ||
      !result.success
    ) {
      throw new Error(
        'Unable to verify the created user response.',
      )
    }

    return result.data.data.user
  },

  async updateUser(
    payload: AdminUserUpdatePayload,
  ): Promise<AdminUserRecord> {
    const response = await apiClient.post<unknown>(
      '/admin/users/',
      payload,
    )

    const result =
      userCreateResponseSchema.safeParse(
        response.data,
      )

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.user.id !== payload.user_id
    ) {
      throw new Error(
        'Unable to verify the updated user response.',
      )
    }

    return result.data.data.user
  },

  async deleteUser(
    userId: number,
  ): Promise<{ deleted_user_id: number; deleted_username: string; message: string }> {
    const response = await apiClient.delete<unknown>(
      `/admin/users/${userId}/`,
    )

    const result = userDeleteResponseSchema.safeParse(response.data)

    if (
      response.status !== 200 ||
      !result.success ||
      result.data.data.deleted_user_id !== userId
    ) {
      throw new Error('Unable to verify the deleted user response.')
    }

    return {
      ...result.data.data,
      message: result.data.message,
    }
  },
}

function extractFirstErrorText(
  value: unknown,
): string | null {
  if (typeof value === 'string' && value.trim()) {
    return value.trim()
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = extractFirstErrorText(item)
      if (text) {
        return text
      }
    }
  }

  return null
}

export function getAdminUserApiError(
  error: unknown,
  fallback: string,
): AdminUserApiError {
  if (!axios.isAxiosError(error)) {
    return {
      message: fallback,
      fieldErrors: {},
    }
  }

  if (!error.response) {
    return {
      message:
        'Unable to reach the server. Check your connection and try again.',
      fieldErrors: {},
    }
  }

  const status = error.response.status

  if (status === 401) {
    return {
      message:
        'Your session has expired. Please log in again.',
      fieldErrors: {},
    }
  }

  if (status === 403) {
    return {
      message:
        'Administrator permission is required.',
      fieldErrors: {},
    }
  }

  const parsed = errorResponseSchema.safeParse(
    error.response.data,
  )

  if (!parsed.success) {
    return {
      message: fallback,
      fieldErrors: {},
    }
  }

  const fieldErrors: Record<string, string> = {}
  const data = parsed.data.data ?? {}

  for (const [key, value] of Object.entries(data)) {
    const text = extractFirstErrorText(value)
    if (text) {
      fieldErrors[key] = text
    }
  }

  const firstFieldMessage =
    Object.values(fieldErrors)[0]

  const message =
    parsed.data.message === 'Validation failed.' &&
    firstFieldMessage
      ? firstFieldMessage
      : parsed.data.message || fallback

  return {
    message,
    fieldErrors,
  }
}
