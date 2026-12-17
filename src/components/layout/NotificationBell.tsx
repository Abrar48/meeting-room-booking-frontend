import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  ArrowLeftRight,
  Ban,
  Bell,
  CalendarPlus,
  CheckCheck,
  CheckCircle2,
  LoaderCircle,
  UserCheck,
  UserPlus,
  UserX,
  XCircle,
} from 'lucide-react'

import { useNavigate } from 'react-router'

import { notificationApi } from '../../api/notifications'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import type {
  AppNotification,
  NotificationType,
} from '../../types/notification'

import '../../styles/notifications.css'

const POLL_INTERVAL_MS = 15_000

const dhakaTimestampFormatter =
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })

function formatTimestamp(value: string): string {
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) {
    return ''
  }
  return dhakaTimestampFormatter.format(
    new Date(parsed),
  )
}

function NotificationTypeIcon({
  type,
}: {
  type: NotificationType
}) {
  switch (type) {
    case 'BOOKING_SUBMITTED':
      return (
        <span className="notif-item-icon is-submitted">
          <CalendarPlus
            size={16}
            aria-hidden="true"
          />
        </span>
      )

    case 'REGISTRATION_SUBMITTED':
      return (
        <span className="notif-item-icon is-submitted">
          <UserPlus size={16} aria-hidden="true" />
        </span>
      )

    case 'REGISTRATION_APPROVED':
      return (
        <span className="notif-item-icon is-approved">
          <UserCheck size={16} aria-hidden="true" />
        </span>
      )

    case 'REGISTRATION_REJECTED':
      return (
        <span className="notif-item-icon is-rejected">
          <UserX size={16} aria-hidden="true" />
        </span>
      )

    case 'BOOKING_APPROVED':
      return (
        <span className="notif-item-icon is-approved">
          <CheckCircle2
            size={16}
            aria-hidden="true"
          />
        </span>
      )

    case 'BOOKING_REJECTED':
      return (
        <span className="notif-item-icon is-rejected">
          <XCircle
            size={16}
            aria-hidden="true"
          />
        </span>
      )

    case 'BOOKING_CANCELLED':
    case 'BOOKING_EXPIRED':
      return (
        <span className="notif-item-icon is-cancelled">
          <Ban size={16} aria-hidden="true" />
        </span>
      )

    case 'BOOKING_REASSIGNED':
    case 'BOOKING_RESCHEDULED':
    default:
      return (
        <span className="notif-item-icon is-reassigned">
          <ArrowLeftRight
            size={16}
            aria-hidden="true"
          />
        </span>
      )
  }
}

export default function NotificationBell() {
  const { status, user, role } = useAuth()
  const navigate = useNavigate()

  const userId =
    status === 'authenticated' && user
      ? user.id
      : null

  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] =
    useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [hasLoadedOnce, setHasLoadedOnce] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)
  const [isMarkingAll, setIsMarkingAll] =
    useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const inFlightRef = useRef(false)
  const abortControllerRef =
    useRef<AbortController | null>(null)
  const hasLoadedRef = useRef(false)

  const fetchNotifications = useCallback(
    async (mode: 'initial' | 'poll' | 'manual') => {
      if (!userId || inFlightRef.current) {
        return
      }

      inFlightRef.current = true
      const controller = new AbortController()
      abortControllerRef.current = controller

      try {
        const data =
          await notificationApi.getNotifications(
            20,
            0,
            controller.signal,
          )

        if (controller.signal.aborted) {
          return
        }

        hasLoadedRef.current = true
        setHasLoadedOnce(true)
        setNotifications(data.notifications)
        setUnreadCount(data.unread_count)
        setErrorMessage(null)
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === 'AbortError'
        ) {
          return
        }
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ERR_CANCELED'
        ) {
          return
        }

        // Preserve last valid state during transient background polling failures
        if (!hasLoadedRef.current || mode === 'manual') {
          setErrorMessage(
            'Unable to load notifications.',
          )
        }
      } finally {
        inFlightRef.current = false
      }
    },
    [userId],
  )

  useEffect(() => {
    abortControllerRef.current?.abort()
    inFlightRef.current = false
    hasLoadedRef.current = false

    const resetTimer = window.setTimeout(() => {
      setIsOpen(false)
      setNotifications([])
      setUnreadCount(0)
      setHasLoadedOnce(false)
      setErrorMessage(null)
      if (userId) {
        void fetchNotifications('initial')
      }
    }, 0)

    if (!userId) {
      return () => {
        window.clearTimeout(resetTimer)
      }
    }

    const intervalId = window.setInterval(() => {
      void fetchNotifications('poll')
    }, POLL_INTERVAL_MS)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void fetchNotifications('poll')
      }
    }

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange,
    )

    return () => {
      window.clearTimeout(resetTimer)
      window.clearInterval(intervalId)
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange,
      )
      abortControllerRef.current?.abort()
      inFlightRef.current = false
    }
  }, [userId, fetchNotifications])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(
          event.target as Node,
        )
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener(
      'mousedown',
      handlePointerDown,
    )
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener(
        'mousedown',
        handlePointerDown,
      )
      window.removeEventListener(
        'keydown',
        handleKeyDown,
      )
    }
  }, [isOpen])

  if (!userId) {
    return null
  }

  function handleToggleDropdown() {
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (nextOpen) {
      void fetchNotifications('manual')
    }
  }

  function getTargetRoute(
    notification: AppNotification,
  ): string {
    if (role === 'ADMIN') {
      if (notification.notification_type === 'REGISTRATION_SUBMITTED') {
        return notification.registration_request_id
          ? `${ROUTES.ADMIN_REGISTRATION_REQUESTS}?request=${notification.registration_request_id}`
          : ROUTES.ADMIN_REGISTRATION_REQUESTS
      }
      return notification.notification_type ===
        'BOOKING_SUBMITTED'
        ? ROUTES.ADMIN_PENDING_QUEUE
        : ROUTES.ADMIN_BOOKINGS
    }
    if (notification.notification_type === 'REGISTRATION_APPROVED') {
      return ROUTES.MEMBER_DASHBOARD
    }
    return ROUTES.MY_TEAM_REQUESTS
  }

  async function handleNotificationClick(
    notification: AppNotification,
  ) {
    if (!notification.is_read) {
      try {
        const result =
          await notificationApi.markAsRead(
            notification.id,
          )
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id
              ? result.notification
              : item,
          ),
        )
        setUnreadCount(result.unread_count)
      } catch {
        // Keep navigation functional even if mark-read fails transiently
      }
    }

    setIsOpen(false)
    void navigate(getTargetRoute(notification))
  }

  async function handleMarkAllRead() {
    if (isMarkingAll || unreadCount === 0) {
      return
    }

    setIsMarkingAll(true)
    try {
      const result =
        await notificationApi.markAllAsRead()
      const nowIso = new Date().toISOString()
      setNotifications((prev) =>
        prev.map((item) =>
          item.is_read
            ? item
            : {
                ...item,
                is_read: true,
                read_at: nowIso,
              },
        ),
      )
      setUnreadCount(result.unread_count)
      setErrorMessage(null)
    } catch {
      setErrorMessage(
        'Unable to mark all notifications as read.',
      )
    } finally {
      setIsMarkingAll(false)
    }
  }

  const badgeText =
    unreadCount > 99 ? '99+' : String(unreadCount)

  return (
    <div
      className="notif-bell-container"
      ref={containerRef}
    >
      <button
        type="button"
        className="user-icon-button notif-bell-button"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={handleToggleDropdown}
      >
        <Bell size={20} aria-hidden="true" />

        {unreadCount > 0 && (
          <span
            className="notif-unread-badge"
            aria-hidden="true"
          >
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          className="notif-dropdown"
          aria-label="Notifications"
        >
          <header className="notif-dropdown-header">
            <div>
              <h2>Notifications</h2>
              <span>
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : 'All caught up'}
              </span>
            </div>

            <button
              type="button"
              className="notif-mark-all-btn"
              disabled={
                unreadCount === 0 || isMarkingAll
              }
              onClick={() => void handleMarkAllRead()}
            >
              <CheckCheck
                size={14}
                aria-hidden="true"
              />
              {isMarkingAll
                ? 'Marking...'
                : 'Mark all read'}
            </button>
          </header>

          <div className="notif-dropdown-body">
            {!hasLoadedOnce && !errorMessage ? (
              <div
                className="notif-state-box"
                role="status"
              >
                <LoaderCircle
                  size={24}
                  className="notif-spin"
                  aria-hidden="true"
                />
                <span>Loading notifications...</span>
              </div>
            ) : errorMessage &&
              notifications.length === 0 ? (
              <div
                className="notif-state-box is-error"
                role="alert"
              >
                <AlertCircle
                  size={24}
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
                <button
                  type="button"
                  className="notif-retry-btn"
                  onClick={() =>
                    void fetchNotifications('manual')
                  }
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="notif-state-box">
                <Bell size={24} aria-hidden="true" />
                <span>No notifications yet.</span>
              </div>
            ) : (
              <ul className="notif-list">
                {notifications.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={
                        'notif-item-button' +
                        (item.is_read
                          ? ' is-read'
                          : ' is-unread')
                      }
                      onClick={() =>
                        void handleNotificationClick(
                          item,
                        )
                      }
                    >
                      <NotificationTypeIcon
                        type={item.notification_type}
                      />

                      <div className="notif-item-content">
                        <div className="notif-item-top">
                          <strong>{item.title}</strong>
                          {!item.is_read && (
                            <span
                              className="notif-unread-dot"
                              aria-label="Unread"
                            />
                          )}
                        </div>

                        <p>{item.message}</p>

                        <time dateTime={item.created_at}>
                          {formatTimestamp(
                            item.created_at,
                          )}
                        </time>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
