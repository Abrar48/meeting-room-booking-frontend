import { z } from 'zod'

import apiClient from './client'

import type {
  AppNotification,
  NotificationsData,
} from '../types/notification'

const notificationSchema = z.object({
  id: z.number().int().positive(),
  notification_type: z.enum([
    'BOOKING_SUBMITTED',
    'BOOKING_APPROVED',
    'BOOKING_REJECTED',
    'BOOKING_CANCELLED',
    'BOOKING_REASSIGNED',
    'EXTENSION_REQUESTED',
    'EXTENSION_APPROVED',
    'EXTENSION_REJECTED',
    'EXTENSION_WITHDRAWN',
    'MEETING_RESCHEDULED',
    'BOOKING_EXPIRED',
    'BOOKING_RESCHEDULED',
    'RESCHEDULE_REQUESTED',
    'RESCHEDULE_MODIFIED',
    'RESCHEDULE_WITHDRAWN',
    'RESCHEDULE_APPROVED',
    'RESCHEDULE_REJECTED',
    'RESCHEDULE_SUPERSEDED',
    'RESCHEDULE_EXPIRED',
    'BOOKING_DIRECT_RESCHEDULED',
    'BOOKING_POSTPONED',
    'AWAITING_RESCHEDULE_ASSIGNED',
    'REGISTRATION_SUBMITTED',
    'REGISTRATION_APPROVED',
    'REGISTRATION_REJECTED',
  ]),
  title: z.string(),
  message: z.string(),
  booking_id: z.number().int().positive().nullable(),
  registration_request_id: z.number().int().positive().nullable().optional().default(null),
  is_read: z.boolean(),
  created_at: z.string(),
  read_at: z.string().nullable(),
})

const listResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    count: z.number().int().nonnegative(),
    total_count: z.number().int().nonnegative(),
    unread_count: z.number().int().nonnegative(),
    notifications: z.array(notificationSchema),
  }),
  message: z.string(),
})

const markReadResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    notification: notificationSchema,
    unread_count: z.number().int().nonnegative(),
  }),
  message: z.string(),
})

const markAllResponseSchema = z.object({
  status: z.literal('success'),
  data: z.object({
    updated_count: z.number().int().nonnegative(),
    unread_count: z.number().int().nonnegative(),
  }),
  message: z.string(),
})

export const notificationApi = {
  async getNotifications(
    limit = 20,
    offset = 0,
    signal?: AbortSignal,
  ): Promise<NotificationsData> {
    const response = await apiClient.get<unknown>(
      '/notifications/',
      {
        params: { limit, offset },
        signal,
      },
    )

    const result = listResponseSchema.safeParse(
      response.data,
    )

    if (response.status !== 200 || !result.success) {
      throw new Error(
        'Unable to verify notifications response.',
      )
    }

    return result.data.data
  },

  async markAsRead(
    notificationId: number,
  ): Promise<{
    notification: AppNotification
    unread_count: number
  }> {
    const response = await apiClient.patch<unknown>(
      `/notifications/${notificationId}/read/`,
    )

    const result = markReadResponseSchema.safeParse(
      response.data,
    )

    if (response.status !== 200 || !result.success) {
      throw new Error(
        'Unable to mark notification as read.',
      )
    }

    return result.data.data
  },

  async markAllAsRead(): Promise<{
    updated_count: number
    unread_count: number
  }> {
    const response = await apiClient.patch<unknown>(
      '/notifications/read-all/',
    )

    const result = markAllResponseSchema.safeParse(
      response.data,
    )

    if (response.status !== 200 || !result.success) {
      throw new Error(
        'Unable to mark all notifications as read.',
      )
    }

    return result.data.data
  },
}
