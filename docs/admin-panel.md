# Admin Panel Shell and Admin Sidebar

## Overview

The dedicated Admin Panel is available under /admin.

It is protected by the existing ProtectedRoute and
RequireAdmin components.

Only authenticated ADMIN users can access this panel.

## Layout

The reusable AdminLayout component contains:

- Dedicated administrator sidebar
- Collapsible desktop navigation
- Responsive mobile navigation drawer
- Active navigation highlighting
- Admin badge in the header
- Authenticated administrator profile information
- Logout button
- Nested route content rendered using Outlet
- Administration footer

## Main Files

- src/layouts/AdminLayout.tsx
- src/components/layout/AdminSidebar.tsx
- src/components/layout/AdminTopbar.tsx
- src/pages/admin/AdminDashboard.tsx
- src/pages/admin/AdminModulePage.tsx
- src/styles/admin-layout.css

## Routes

| Route | Purpose |
|---|---|
| /admin | Redirect to Admin Dashboard |
| /admin/dashboard | Dashboard Overview |
| /admin/pending-queue | Pending Queue |
| /admin/schedule | Master Room Schedule |
| /admin/bookings | All Bookings |
| /admin/teams-users | Teams and Users |

## Security

- Unauthenticated users are redirected to /login.
- TEAM_MEMBER users are blocked from /admin and /admin/*.
- ADMIN users remain blocked from /app and /app/*.
- Existing backend authorization remains authoritative.
- Logout clears authentication through the existing Auth Context.

## Sidebar Preferences

The Admin Panel sidebar preference is stored in local storage
using the meeting_room_admin_sidebar_collapsed key.

This preference is independent of the User Panel sidebar
preference.

No authentication tokens are stored by the layout component.

## Theme

The Admin Panel uses the existing charcoal and magenta theme.

Shared layout styles are reused from:

src/styles/user-layout.css

Admin-specific styles are defined in:

src/styles/admin-layout.css

Global design tokens are defined in:

src/styles/theme.css

## Development Scope

The Admin Panel layout and navigation are implemented.

The Pending Queue, Master Room Schedule, All Bookings,
and Teams and Users pages currently contain module
placeholders.

Actual booking data, approval actions, calendar integration,
and team and user management functionality will be implemented
in subsequent development tasks.