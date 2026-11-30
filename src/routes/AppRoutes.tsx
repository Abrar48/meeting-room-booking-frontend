import {
  Navigate,
  Route,
  Routes,
} from 'react-router'

import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import NotFoundPage from '../pages/NotFoundPage'
import ForbiddenPage from '../pages/ForbiddenPage'

import AdminDashboard from '../pages/admin/AdminDashboard'
import AdminModulePage from '../pages/admin/AdminModulePage'

import MemberDashboard from '../pages/member/MemberDashboard'
import UserModulePage from '../pages/member/UserModulePage'

import AdminLayout from '../layouts/AdminLayout'
import UserLayout from '../layouts/UserLayout'

import ProtectedRoute from './ProtectedRoute'
import GuestRoute from './GuestRoute'
import RoleRedirect from './RoleRedirect'
import RequireAdmin from './RequireAdmin'
import RequireTeamMember from './RequireTeamMember'

import { ROUTES } from './routePaths'

import '../styles/route-pages.css'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Application entry */}
      <Route
        path={ROUTES.ROOT}
        element={<RoleRedirect />}
      />

      {/* Guest-only routes */}
      <Route element={<GuestRoute />}>
        <Route
          path={ROUTES.LOGIN}
          element={<LoginPage />}
        />
      </Route>

      {/* Authentication-protected routes */}
      <Route element={<ProtectedRoute />}>
        {/* Shared authenticated routes */}
        <Route
          path={ROUTES.SESSION_CHECK}
          element={<HomePage />}
        />

        <Route
          path={ROUTES.FORBIDDEN}
          element={<ForbiddenPage />}
        />

        {/* Strict Admin Panel boundary */}
        <Route
          path={ROUTES.ADMIN_PANEL}
          element={<RequireAdmin />}
        >
          {/* Persistent Admin Panel layout */}
          <Route element={<AdminLayout />}>
            <Route
              index
              element={
                <Navigate
                  to={ROUTES.ADMIN_DASHBOARD}
                  replace
                />
              }
            />

            <Route
              path="dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="pending-queue"
              element={
                <AdminModulePage module="pending-queue" />
              }
            />

            <Route
              path="schedule"
              element={
                <AdminModulePage module="schedule" />
              }
            />

            <Route
              path="bookings"
              element={
                <AdminModulePage module="bookings" />
              }
            />

            <Route
              path="teams-users"
              element={
                <AdminModulePage module="teams-users" />
              }
            />

            <Route
              path="*"
              element={<NotFoundPage />}
            />
          </Route>
        </Route>

        {/* Strict User Panel boundary */}
        <Route
          path={ROUTES.USER_PANEL}
          element={<RequireTeamMember />}
        >
          {/* Persistent User Panel layout */}
          <Route element={<UserLayout />}>
            <Route
              index
              element={
                <Navigate
                  to={ROUTES.MEMBER_DASHBOARD}
                  replace
                />
              }
            />

            <Route
              path="dashboard"
              element={<MemberDashboard />}
            />

            <Route
              path="schedule"
              element={
                <UserModulePage module="schedule" />
              }
            />

            <Route
              path="new-request"
              element={
                <UserModulePage module="new-request" />
              }
            />

            <Route
              path="my-team-requests"
              element={
                <UserModulePage module="team-requests" />
              }
            />

            <Route
              path="*"
              element={<NotFoundPage />}
            />
          </Route>
        </Route>

        {/* Backward-compatible Member Panel routes */}
        <Route
          path={ROUTES.LEGACY_MEMBER_PANEL}
          element={<RequireTeamMember />}
        >
          <Route
            index
            element={
              <Navigate
                to={ROUTES.MEMBER_DASHBOARD}
                replace
              />
            }
          />

          <Route
            path="dashboard"
            element={
              <Navigate
                to={ROUTES.MEMBER_DASHBOARD}
                replace
              />
            }
          />

          <Route
            path="*"
            element={<NotFoundPage />}
          />
        </Route>
      </Route>

      {/* Unknown public routes */}
      <Route
        path="*"
        element={<NotFoundPage />}
      />
    </Routes>
  )
}