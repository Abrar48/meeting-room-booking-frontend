import { useEffect, useState } from 'react'
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  History,
  LayoutDashboard,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'

import { Link, NavLink } from 'react-router'

import {
  REGISTRATION_COUNT_UPDATED_EVENT,
  registrationApi,
} from '../../api/registration'
import { ROUTES } from '../../routes/routePaths'

interface AdminSidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onCloseMobile: () => void
}

const navigationItems = [
  {
    label: 'Dashboard',
    path: ROUTES.ADMIN_DASHBOARD,
    icon: LayoutDashboard,
  },
  {
    label: 'Pending Queue',
    path: ROUTES.ADMIN_PENDING_QUEUE,
    icon: ListChecks,
  },
  {
    label: 'Master Room Schedule',
    path: ROUTES.ADMIN_SCHEDULE,
    icon: CalendarDays,
  },
  {
    label: 'All Bookings',
    path: ROUTES.ADMIN_BOOKINGS,
    icon: ClipboardList,
  },
  {
    label: 'Audit Logs',
    path: ROUTES.ADMIN_AUDIT_LOGS,
    icon: History,
  },
  {
    label: 'Analytics & Reports',
    path: ROUTES.ADMIN_ANALYTICS,
    icon: BarChart3,
  },
  {
    label: 'Teams & Users',
    path: ROUTES.ADMIN_USERS,
    icon: UsersRound,
  },
  {
    label: 'Registration Requests',
    path: ROUTES.ADMIN_REGISTRATION_REQUESTS,
    icon: UserPlus,
  },
]

export default function AdminSidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: AdminSidebarProps) {
  const [pendingRegCount, setPendingRegCount] = useState(0)

  useEffect(() => {
    let active = true
    const fetchCount = async () => {
      try {
        const res = await registrationApi.adminListRequests({
          status: 'PENDING',
          limit: 1,
        })
        if (active) {
          setPendingRegCount(res.counts.pending)
        }
      } catch {
        // Keep existing badge count on transient errors
      }
    }

    void fetchCount()
    const timer = window.setInterval(() => void fetchCount(), 30_000)
    const onUpdated = () => void fetchCount()
    window.addEventListener(REGISTRATION_COUNT_UPDATED_EVENT, onUpdated)

    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener(REGISTRATION_COUNT_UPDATED_EVENT, onUpdated)
    }
  }, [])

  const sidebarClassName = [
    'user-sidebar',
    'admin-sidebar',
    collapsed ? 'is-collapsed' : '',
    mobileOpen ? 'is-mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <aside
      id="admin-panel-sidebar"
      className={sidebarClassName}
      aria-label="Admin panel sidebar"
    >
      <div className="user-sidebar-header">
        <Link
          to={ROUTES.ADMIN_DASHBOARD}
          className="user-sidebar-brand"
          aria-label="Admin dashboard"
          onClick={onCloseMobile}
        >
          <div className="user-brand-icon">
            <ShieldCheck
              size={25}
              aria-hidden="true"
            />
          </div>

          <div className="user-brand-text">
            <strong>Meeting Room</strong>
            <span>Administration</span>
          </div>
        </Link>

        <button
          type="button"
          className="user-mobile-close"
          onClick={onCloseMobile}
          aria-label="Close admin navigation"
        >
          <X size={22} aria-hidden="true" />
        </button>
      </div>

      <div className="user-sidebar-divider" />

      <div className="user-sidebar-content">
        <p className="user-nav-heading">
          ADMIN WORKSPACE
        </p>

        <nav
          className="user-sidebar-nav"
          aria-label="Admin workspace navigation"
        >
          {navigationItems.map((item) => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end
                title={item.label}
                aria-label={item.label}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  isActive
                    ? 'user-nav-link is-active'
                    : 'user-nav-link'
                }
              >
                <Icon
                  size={21}
                  aria-hidden="true"
                />

                <span className="user-nav-label">
                  {item.label}
                </span>

                {item.path === ROUTES.ADMIN_REGISTRATION_REQUESTS &&
                  pendingRegCount > 0 && (
                    <span
                      className="reg-sidebar-badge"
                      aria-label={`${pendingRegCount} pending registration requests`}
                      style={{
                        marginLeft: 'auto',
                        minWidth: 20,
                        height: 20,
                        padding: '0 6px',
                        borderRadius: 999,
                        background: '#e11d74',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {pendingRegCount}
                    </span>
                  )}
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="user-sidebar-footer">
        <div className="admin-sidebar-access">
          <ShieldCheck
            size={17}
            aria-hidden="true"
          />

          <span>Administrator Access</span>
        </div>

        <button
          type="button"
          className="user-collapse-button"
          aria-label={
            collapsed
              ? 'Expand admin sidebar'
              : 'Collapse admin sidebar'
          }
          aria-expanded={!collapsed}
          onClick={onToggleCollapse}
          title={
            collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'
          }
        >
          {collapsed ? (
            <PanelLeftOpen
              size={21}
              aria-hidden="true"
            />
          ) : (
            <PanelLeftClose
              size={21}
              aria-hidden="true"
            />
          )}

          <span className="user-nav-label">
            {collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'}
          </span>
        </button>

        <p className="user-sidebar-caption">
          Administration Panel
        </p>
      </div>
    </aside>
  )
}