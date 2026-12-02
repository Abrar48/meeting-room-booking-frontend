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
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage'
import AdminBookingsPage from '../pages/admin/AdminBookingsPage'
import AdminSchedulePage from '../pages/admin/AdminSchedulePage'
import AdminUsersPage from '../pages/admin/AdminUsersPage'
import PendingQueuePage from '../pages/admin/PendingQueuePage'

import MemberDashboard from '../pages/member/MemberDashboard'
import MyTeamRequestsPage from '../pages/member/MyTeamRequestsPage'
import RoomSchedulePage from '../pages/member/RoomSchedulePage'
import NewRequestPage from '../pages/member/NewRequestPage'
import ProfilePage from '../pages/shared/ProfilePage'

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
                <PendingQueuePage />
              }
            />

            <Route
              path="schedule"
              element={
                <AdminSchedulePage />
              }
            />

            <Route
              path="bookings"
              element={<AdminBookingsPage />}
            />

            <Route
              path="audit-logs"
              element={<AdminAuditLogsPage />}
            />

            <Route
              path="users"
              element={<AdminUsersPage />}
            />

            <Route
              path="profile"
              element={<ProfilePage />}
            />

            <Route
              path="teams-users"
              element={
                <Navigate
                  to={ROUTES.ADMIN_USERS}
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

        {/* Strict User Panel boundary */}
        <Route
          path={ROUTES.USER_PANEL}
          element={<RequireTeamMember />}
        >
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

            {/* Functional Room Schedule */}
            <Route
              path="schedule"
              element={<RoomSchedulePage />}
            />

            {/* Booking form and Quick Book target */}
            <Route
              path="new-request"
              element={<NewRequestPage />}
            />

            <Route
              path="my-requests"
              element={<MyTeamRequestsPage />}
            />

            <Route
              path="profile"
              element={<ProfilePage />}
            />

            <Route
              path="my-team-requests"
              element={
               <Navigate
                 to={ROUTES.MY_TEAM_REQUESTS}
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