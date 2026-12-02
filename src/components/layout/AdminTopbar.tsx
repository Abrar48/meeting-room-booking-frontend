import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
} from 'lucide-react'

import { Link } from 'react-router'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'
import NotificationBell from './NotificationBell'

interface AdminTopbarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapse: () => void
  onOpenMobile: () => void
}

export default function AdminTopbar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onOpenMobile,
}: AdminTopbarProps) {
  const { user, role, logout } = useAuth()

  const fullName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const displayName =
    fullName || user?.username || 'Administrator'

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name.charAt(0).toUpperCase())
    .join('')

  return (
    <header className="user-topbar admin-topbar">
      <div className="user-topbar-left">
        <button
          type="button"
          className="user-icon-button user-desktop-toggle"
          onClick={onToggleCollapse}
          aria-label={
            collapsed
              ? 'Expand admin sidebar'
              : 'Collapse admin sidebar'
          }
          aria-controls="admin-panel-sidebar"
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
          aria-label="Open admin navigation"
          aria-controls="admin-panel-sidebar"
          aria-expanded={mobileOpen}
        >
          <Menu size={24} aria-hidden="true" />
        </button>

        <div className="user-topbar-title">
          <strong>Admin Panel</strong>
          <span>Workspace Administration</span>
        </div>
      </div>

      <div className="user-topbar-right">
        <NotificationBell />

        {role === 'ADMIN' && (
          <div className="admin-header-badge">
            <ShieldCheck
              size={18}
              aria-hidden="true"
            />

            <span>ADMIN</span>
          </div>
        )}

        <Link
          to={ROUTES.ADMIN_PROFILE}
          className="admin-account-info topbar-profile-link"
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

          <div className="admin-account-text">
            <strong title={displayName}>
              {displayName}
            </strong>

            <span>My Profile</span>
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