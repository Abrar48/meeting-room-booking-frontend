import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UsersRound,
} from 'lucide-react'

import { Link } from 'react-router'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'
import NotificationBell from './NotificationBell'

interface UserTopbarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onOpenMobile: () => void
}

export default function UserTopbar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onOpenMobile,
}: UserTopbarProps) {
  const { user, logout } = useAuth()

  const teamName =
    user?.team_name?.trim() || 'No team assigned'

  const fullName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const displayName =
    fullName || user?.username || 'Team Member'

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name.charAt(0).toUpperCase())
    .join('')

  return (
    <header className="user-topbar">
      <div className="user-topbar-left">
        <button
          type="button"
          className="user-icon-button user-desktop-toggle"
          onClick={onToggleCollapse}
          aria-label={
            collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'
          }
          aria-controls="user-panel-sidebar"
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen
              size={23}
              aria-hidden="true"
            />
          ) : (
            <PanelLeftClose
              size={23}
              aria-hidden="true"
            />
          )}
        </button>

        <button
          type="button"
          className="user-icon-button user-mobile-toggle"
          onClick={onOpenMobile}
          aria-label="Open navigation"
          aria-controls="user-panel-sidebar"
          aria-expanded={mobileOpen}
        >
          <Menu size={24} aria-hidden="true" />
        </button>

        <div className="user-topbar-title">
          <strong>User Panel</strong>
          <span>Meeting Room Workspace</span>
        </div>
      </div>

      <div className="user-topbar-right">
        <NotificationBell />

        <div className="user-team-info">
          <div className="user-team-icon">
            <UsersRound
              size={21}
              aria-hidden="true"
            />
          </div>

          <div className="user-team-text">
            <span>Your Team</span>
            <strong title={teamName}>
              {teamName}
            </strong>
          </div>
        </div>

        <Link
          to={ROUTES.MEMBER_PROFILE}
          className="topbar-profile-link"
          title="My Profile"
          aria-label="My Profile"
        >
          <div
            className="user-topbar-avatar"
            title={displayName}
            aria-hidden="true"
          >
            {initials}
          </div>
        </Link>

        <button
          type="button"
          className="user-logout-button"
          onClick={logout}
          aria-label="Logout"
        >
          <LogOut size={18} aria-hidden="true" />

          <span>Logout</span>
        </button>
      </div>
    </header>
  )
}