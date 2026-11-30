# User Panel Shell and Team Sidebar

## Overview

The dedicated User Panel is available under /app.

It is protected by the existing ProtectedRoute and
RequireTeamMember components.

Only authenticated TEAM_MEMBER users can access the panel.

## Layout

The reusable UserLayout component contains:

- Collapsible desktop sidebar
- Responsive mobile navigation drawer
- Role-specific navigation
- Top bar displaying the authenticated user's team name
- Logout button
- Nested route content rendered using Outlet
- Workspace footer

## Main Files

- src/layouts/UserLayout.tsx
- src/components/layout/UserSidebar.tsx
- src/components/layout/UserTopbar.tsx
- src/styles/user-layout.css
- src/pages/member/MemberDashboard.tsx
- src/pages/member/UserModulePage.tsx

## Routes

| Route | Purpose |
|---|---|
| /app | Redirect to User Dashboard |
| /app/dashboard | User Dashboard |
| /app/schedule | Room Schedule |
| /app/new-request | New Request |
| /app/my-team-requests | My Team Requests |

The previous /member and /member/dashboard routes
redirect to the new User Panel dashboard.

## Security

- Unauthenticated users are redirected to /login.
- ADMIN users are blocked from /app and /app/*.
- TEAM_MEMBER users remain blocked from /admin and /admin/*.
- Existing backend authorization remains authoritative.
- Logout clears authentication through the existing Auth Context.

## Session and Preferences

Authentication tokens continue to use session storage.

The desktop sidebar collapse preference is stored in
local storage using the meeting_room_sidebar_collapsed key.

No authentication tokens are stored by the layout component.

## Theme

The existing charcoal and magenta theme is preserved.

Global design variables are defined in src/styles/theme.css.

## Development Scope

The User Panel layout and navigation are implemented.

Room Schedule, New Request, and My Team Requests currently
have module placeholder pages. Their backend integration
will be implemented in subsequent development tasks.