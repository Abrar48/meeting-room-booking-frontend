import { Suspense } from 'react'
import {
  Navigate,
  Route,
  Routes,
} from 'react-router'

import { lazyWithRetry } from '../utils/lazyWithRetry'
import { RouteErrorBoundary } from '../components/shared/RouteErrorBoundary'
import { RouteLoadingFallback } from '../components/shared/RouteLoadingFallback'

import ProtectedRoute from './ProtectedRoute'
import GuestRoute from './GuestRoute'
import RequireAdmin from './RequireAdmin'
import RequireTeamMember from './RequireTeamMember'

import { ROUTES } from './routePaths'

import '../styles/route-pages.css'

const LandingPage = lazyWithRetry(() => import('../pages/LandingPage'), 'LandingPage')
const HomePage = lazyWithRetry(() => import('../pages/HomePage'), 'HomePage')
const LoginPage = lazyWithRetry(() => import('../pages/LoginPage'), 'LoginPage')
const RegisterPage = lazyWithRetry(() => import('../pages/RegisterPage'), 'RegisterPage')
const NotFoundPage = lazyWithRetry(() => import('../pages/NotFoundPage'), 'NotFoundPage')
const ForbiddenPage = lazyWithRetry(() => import('../pages/ForbiddenPage'), 'ForbiddenPage')

const AdminLayout = lazyWithRetry(() => import('../layouts/AdminLayout'), 'AdminLayout')
const UserLayout = lazyWithRetry(() => import('../layouts/UserLayout'), 'UserLayout')

const AdminDashboard = lazyWithRetry(() => import('../pages/admin/AdminDashboard'), 'AdminDashboard')
const AdminAuditLogsPage = lazyWithRetry(() => import('../pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage')
const AdminAnalyticsPage = lazyWithRetry(() => import('../pages/admin/AdminAnalyticsPage'), 'AdminAnalyticsPage')
const AdminBookingsPage = lazyWithRetry(() => import('../pages/admin/AdminBookingsPage'), 'AdminBookingsPage')
const AdminMeetingNotesPage = lazyWithRetry(() => import('../pages/admin/AdminMeetingNotesPage'), 'AdminMeetingNotesPage')
const AdminSchedulePage = lazyWithRetry(() => import('../pages/admin/AdminSchedulePage'), 'AdminSchedulePage')
const AdminUsersPage = lazyWithRetry(() => import('../pages/admin/AdminUsersPage'), 'AdminUsersPage')
const AdminRegistrationRequestsPage = lazyWithRetry(
  () => import('../pages/admin/AdminRegistrationRequestsPage'),
  'AdminRegistrationRequestsPage',
)
const PendingQueuePage = lazyWithRetry(() => import('../pages/admin/PendingQueuePage'), 'PendingQueuePage')

const MemberDashboard = lazyWithRetry(() => import('../pages/member/MemberDashboard'), 'MemberDashboard')
const MeetingNotesPage = lazyWithRetry(() => import('../pages/member/MeetingNotesPage'), 'MeetingNotesPage')
const MyTeamRequestsPage = lazyWithRetry(() => import('../pages/member/MyTeamRequestsPage'), 'MyTeamRequestsPage')
const RoomSchedulePage = lazyWithRetry(() => import('../pages/member/RoomSchedulePage'), 'RoomSchedulePage')
const NewRequestPage = lazyWithRetry(() => import('../pages/member/NewRequestPage'), 'NewRequestPage')
const ProfilePage = lazyWithRetry(() => import('../pages/shared/ProfilePage'), 'ProfilePage')

export default function AppRoutes() {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
      {/* Public Landing Page */}
      <Route
        path={ROUTES.ROOT}
        element={<LandingPage />}
      />

      {/* Guest-only routes */}
      <Route element={<GuestRoute />}>
        <Route
          path={ROUTES.LOGIN}
          element={<LoginPage />}
        />
        <Route
          path={ROUTES.REGISTER}
          element={<RegisterPage />}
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
              path="registration-requests"
              element={<AdminRegistrationRequestsPage />}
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
              path="bookings/:bookingId/notes"
              element={<AdminMeetingNotesPage />}
            />

            <Route
              path="audit-logs"
              element={<AdminAuditLogsPage />}
            />

            <Route
              path="analytics"
              element={<AdminAnalyticsPage />}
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
              path="bookings/:bookingId/notes"
              element={<MeetingNotesPage />}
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
      </Suspense>
    </RouteErrorBoundary>
  )
}