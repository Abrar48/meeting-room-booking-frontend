import {
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react'

import { Link, NavLink } from 'react-router'

import { ROUTES } from '../../routes/routePaths'

interface UserSidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onCloseMobile: () => void
}

const navigationItems = [
  {
    label: 'Dashboard',
    path: ROUTES.MEMBER_DASHBOARD,
    icon: LayoutDashboard,
  },
  {
    label: 'Room Schedule',
    path: ROUTES.ROOM_SCHEDULE,
    icon: CalendarDays,
  },
  {
    label: 'New Request',
    path: ROUTES.NEW_REQUEST,
    icon: CalendarPlus,
  },
  {
    label: 'My Team Requests',
    path: ROUTES.MY_TEAM_REQUESTS,
    icon: ClipboardList,
  },
]

export default function UserSidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: UserSidebarProps) {
  const sidebarClassName = [
    'user-sidebar',
    collapsed ? 'is-collapsed' : '',
    mobileOpen ? 'is-mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <aside
      id="user-panel-sidebar"
      className={sidebarClassName}
      aria-label="User panel sidebar"
    >
      <div className="user-sidebar-header">
        <Link
          to={ROUTES.MEMBER_DASHBOARD}
          className="user-sidebar-brand"
          aria-label="Meeting Room dashboard"
          onClick={onCloseMobile}
        >
          <div className="user-brand-icon">
            <CalendarDays
              size={25}
              aria-hidden="true"
            />
          </div>

          <div className="user-brand-text">
            <strong>Meeting Room</strong>
            <span>Booking System</span>
          </div>
        </Link>

        <button
          type="button"
          className="user-mobile-close"
          onClick={onCloseMobile}
          aria-label="Close navigation"
        >
          <X size={22} aria-hidden="true" />
        </button>
      </div>

      <div className="user-sidebar-divider" />

      <div className="user-sidebar-content">
        <p className="user-nav-heading">
          TEAM WORKSPACE
        </p>

        <nav
          className="user-sidebar-nav"
          aria-label="Team workspace navigation"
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
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="user-sidebar-footer">
        <button
          type="button"
          className="user-collapse-button"
          aria-label={
            collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'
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
            Collapse sidebar
          </span>
        </button>

        <p className="user-sidebar-caption">
          Workspace Management
        </p>
      </div>
    </aside>
  )
}