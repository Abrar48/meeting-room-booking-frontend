import {
  useEffect,
  useState,
} from 'react'

import { Outlet } from 'react-router'

import AdminSidebar from '../components/layout/AdminSidebar'
import AdminTopbar from '../components/layout/AdminTopbar'
import { AdminSilkMeshBackground } from '../components/admin/AdminSilkMeshBackground'

import '../styles/user-layout.css'
import '../styles/admin-layout.css'

const ADMIN_SIDEBAR_STORAGE_KEY =
  'meeting_room_admin_sidebar_collapsed'

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(
    () =>
      localStorage.getItem(
        ADMIN_SIDEBAR_STORAGE_KEY,
      ) === 'true',
  )

  const [mobileOpen, setMobileOpen] =
    useState(false)

  useEffect(() => {
    localStorage.setItem(
      ADMIN_SIDEBAR_STORAGE_KEY,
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

    window.addEventListener(
      'keydown',
      handleKeyDown,
    )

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
          ? 'user-layout admin-layout is-sidebar-collapsed'
          : 'user-layout admin-layout'
      }
    >
      {mobileOpen && (
        <button
          type="button"
          className="user-sidebar-overlay"
          onClick={closeMobile}
          aria-label="Close admin navigation"
          tabIndex={-1}
        />
      )}

      <AdminSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={closeMobile}
      />

      <div
        className="user-layout-main"
        inert={mobileOpen}
      >
        <AdminSilkMeshBackground />
        <AdminTopbar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapse={toggleCollapse}
          onOpenMobile={() =>
            setMobileOpen(true)
          }
        />

        <main
          id="admin-panel-content"
          className="user-layout-content admin-layout-content"
        >
          <Outlet />
        </main>

        <footer className="user-layout-footer">
          <span>Meeting Room Booking System</span>
          <span>Administration Panel</span>
        </footer>
      </div>
    </div>
  )
}