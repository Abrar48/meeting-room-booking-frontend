import {
  useEffect,
  useState,
} from 'react'

import { Outlet } from 'react-router'

import UserSidebar from '../components/layout/UserSidebar'
import UserTopbar from '../components/layout/UserTopbar'
import { AdminSilkMeshBackground } from '../components/admin/AdminSilkMeshBackground'

import '../styles/user-layout.css'

const SIDEBAR_STORAGE_KEY =
  'meeting_room_sidebar_collapsed'

export default function UserLayout() {
  const [collapsed, setCollapsed] = useState(
    () =>
      localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true',
  )

  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      String(collapsed),
    )
  }, [collapsed])

  useEffect(() => {
    if (!mobileOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    const desktopMedia = window.matchMedia(
      '(min-width: 901px)',
    )

    function handleViewportChange(
      event: MediaQueryListEvent,
    ) {
      if (event.matches) {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    desktopMedia.addEventListener(
      'change',
      handleViewportChange,
    )

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown,
      )

      desktopMedia.removeEventListener(
        'change',
        handleViewportChange,
      )
    }
  }, [mobileOpen])

  function toggleCollapse() {
    setCollapsed((previous) => !previous)
  }

  function closeMobile() {
    setMobileOpen(false)
  }

  return (
    <div
      className={
        collapsed
          ? 'user-layout is-sidebar-collapsed'
          : 'user-layout'
      }
    >
      {mobileOpen && (
        <button
          type="button"
          className="user-sidebar-overlay"
          onClick={closeMobile}
          aria-label="Close navigation sidebar"
          tabIndex={-1}
        />
      )}

      <UserSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={closeMobile}
      />

      <div className="user-layout-main">
        <AdminSilkMeshBackground />
        <UserTopbar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapse={toggleCollapse}
          onOpenMobile={() =>
            setMobileOpen((previous) => !previous)
          }
        />

        <main
          id="user-panel-content"
          className="user-layout-content"
        >
          <Outlet />
        </main>

        <footer className="user-layout-footer">
          <span>Meeting Room Booking System</span>
          <span>Team Workspace</span>
        </footer>
      </div>
    </div>
  )
}