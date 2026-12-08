# Meeting Room Booking System — Frontend

A React and TypeScript frontend for the Meeting Room Booking System.

## Technology Stack

- React
- TypeScript
- Vite
- React Router
- Axios
- React Context API
- React Hook Form
- Zod
- Lucide React
- ESLint

## Getting Started

Install dependencies:

```bash
npm install
```

Create a `.env` file using `.env.example` as a template.

```env
VITE_API_URL=/api
```

Start the Django backend at:

http://127.0.0.1:8000

Start the frontend development server:

```bash
npm run dev
```

Open:

http://localhost:5173

## API Configuration

The Axios client is configured in `src/api/client.ts`.

The API base URL is loaded from `VITE_API_URL`.

The Vite development proxy forwards `/api` requests to Django.

The request interceptor automatically attaches JWT Bearer
authorization headers to authenticated API requests.

The response interceptor handles authenticated 401 responses
by clearing the current session and notifying the AuthProvider.

## Authentication

Global authentication state is managed using React Context.

Main authentication files:

- `src/context/AuthContext.ts`
- `src/context/AuthProvider.tsx`
- `src/hooks/useAuth.ts`
- `src/api/auth.ts`
- `src/types/auth.ts`
- `src/utils/tokenStorage.ts`

The authentication context exposes:

- User profile
- User role
- Team ID
- Authentication status
- Admin and team member flags
- Login and logout methods
- Session restoration and retry

## Session Persistence

Access tokens are stored in session storage.

On page reload, the application verifies the stored access
token using GET /api/auth/me/ and restores the user profile.

A 401 response from an authenticated request automatically
clears the current session.

Network errors and other HTTP errors do not automatically
invalidate an existing session.

This implementation uses auto-logout rather than token refresh
because the backend does not currently expose a refresh endpoint.

Session storage is accessible to JavaScript and does not
provide complete protection against XSS attacks.

Never commit credentials, access tokens, or environment secrets.

## Login Page

The login interface includes:

- Responsive corporate layout
- React Hook Form integration
- Zod client-side validation
- Required username and password fields
- Inline field validation messages
- Password visibility toggle
- Loading states and submission button disabling
- Invalid credentials error banner
- Network and server error handling
- Accessible labels and error messages
- Existing session restoration support

The validation schema is located at:

`src/schemas/loginSchema.ts`

Login page files:

- `src/pages/LoginPage.tsx`
- `src/pages/LoginPage.css`

## Application Theme

The application uses a charcoal and magenta design theme.

Global design tokens are defined in:

`src/styles/theme.css`

Primary brand colors:

- Magenta: #D81B60
- Dark Magenta: #AD1457
- Charcoal: #242426
- Background: #F5F5F7
- Surface: #FFFFFF

## Protected Routes and Role-Based Access

Route guards:

- `ProtectedRoute.tsx`: Authentication protection
- `RoleRoute.tsx`: Role-based access control
- `GuestRoute.tsx`: Guest-only access
- `RoleRedirect.tsx`: Automatic role-based redirection

Centralized route paths:

`src/routes/routePaths.ts`

Authenticated roles:

- ADMIN
- TEAM_MEMBER

Frontend route guards control UI access only.
Backend authentication and authorization remain authoritative.

## Routes

| Route | Access | Description |
|---|---|---|
| `/` | Authenticated | Automatic role-based redirect |
| `/login` | Guest only | Login form with `429` cooldown countdown |
| `/admin/dashboard` | `ADMIN` | Admin overview & priority pending queue |
| `/admin/pending-queue` | `ADMIN` | Pending bookings (same-day Reschedule & Approve), Extension Requests, Reschedule Requests queue, & Awaiting Reschedule queue (`Assign New Slot` / `Cancel`) |
| `/admin/schedule` | `ADMIN` | Master Room Schedule (Day/Week/Month + conflicts + `Reschedule Meeting`) |
| `/admin/bookings` | `ADMIN` | All Bookings table, filters, View Details, `Reschedule Meeting`, Cancel & Reassign modals |
| `/admin/audit-logs` | `ADMIN` | Read-only Audit Logs with filters, correlation/reschedule actions, & pagination |
| `/admin/analytics` | `ADMIN` | Lazy-loaded Analytics & Reports, Office Hours Policy, Email Outbox Status, & CSV/XLSX/PDF exports |
| `/admin/users` | `ADMIN` | Teams & Users directory, Create/Edit/Activate/Deactivate |
| `/admin/profile` | `ADMIN` | Personal info update & Change Password |
| `/app/dashboard` | `TEAM_MEMBER` | Member dashboard, live Current Meeting countdown, authoritative extension decision feedback (7s pending / 30s idle poll + focus revalidation), Start/Finish Early, and Extend Meeting workflow |
| `/app/schedule` | `TEAM_MEMBER` | Advanced Member Meeting Room Calendar (Day/Week/Month views in `Asia/Dhaka`, status filters incl. `EXPIRED` & `AWAITING_RESCHEDULE`, Quick Book on available future slots, own-team requests + public confirmed schedule) |
| `/app/new-request` | `TEAM_MEMBER` | New booking request form |
| `/app/my-requests` | `TEAM_MEMBER` | Team requests, own pending cancellation, & Request/Modify/Withdraw Reschedule workflows |
| `/app/profile` | `TEAM_MEMBER` | Personal info update & Change Password |
| `/403` | Authenticated | Access Forbidden page |
| `*` | Any | 404 Not Found page |

## Notification Polling

`NotificationBell` (shared across `AdminTopbar` and `UserTopbar`) fetches `/api/notifications/` on authentication, polls every 15 seconds while authenticated, refreshes on dropdown open and `visibilitychange`, prevents overlapping requests, and clears timers/state on logout.

## Smart Rescheduling & Priority Conflict Management

- **Member Rescheduling (`RequestRescheduleModal`)**: Eligible upcoming confirmed meetings on `/app/my-requests` provide `Request Reschedule`, `Modify Reschedule`, and `Withdraw Reschedule` with debounced live availability checks, bounded alternative slot chips, and optional priority consideration.
- **Admin Queues & Conflict Resolution (`RescheduleAndAwaitingSection`, `ConflictResolutionModal`)**: `/admin/pending-queue` manages pending reschedule requests and `AWAITING_RESCHEDULE` bookings (`Assign New Slot` / `Cancel Permanently`). Both queue approvals and direct reschedules (`/admin/bookings`, `/admin/schedule`) support multi-conflict resolution (choose another slot, `SHIFT`, `CANCEL`, or `POSTPONE`) with automatic `409 Conflict` stale-preview refresh.

## Performance & UX Polish

- **Code Splitting (`src/routes/AppRoutes.tsx`, `src/utils/lazyWithRetry.ts`)**: All routes load lazily via `lazyWithRetry` with automatic one-time chunk-reload recovery, `RouteErrorBoundary`, and `Suspense` (`RouteLoadingFallback`), keeping entry JS at ~`18.91 kB` (`6.33 kB` gzip) and vendor chunks (`react-vendor`, `form-vendor`, `ui-vendor`) cached separately (`vite.config.ts`).
- **Live Sync & Accessibility (`src/styles/theme.css`)**: `RoomSchedulePage` and `AdminSchedulePage` silently refresh every 15 seconds and on `focus`/`visibilitychange` without flickering; sidebar transitions, `:focus-visible` rings, and `@media (prefers-reduced-motion: reduce)` are included.

## Code Quality

```bash
npm run lint
npx tsc -b
npm run build
```

## Render Static Site Deployment

- **Staging URL**: `https://meeting-room-booking-9z6j.onrender.com` (Backend API: `https://meeting-room-booking-api-54mr.onrender.com`)
- **Build Command**: `npm ci && npm run build`
- **Publish Directory**: `dist`
- **Environment Variable**: `VITE_API_URL=https://meeting-room-booking-api-54mr.onrender.com/api` (include `/api` without a trailing slash; Axios appends resource paths like `/auth/login/` cleanly).
- **SPA Rewrite Rule** (Render **Redirects/Rewrites**): Source `/*` -> Destination `/index.html` -> Action `Rewrite` (required for nested React Router paths and browser refreshes).

## Troubleshooting & Handover Notes

- If API calls fail with CORS or 404 after deploying, verify `VITE_API_URL` ends with `/api` and backend `CORS_ALLOWED_ORIGINS` matches the exact frontend HTTPS origin.
- On Render Free backend tiers, the initial request after ~15 minutes of inactivity may take extra seconds while the API service wakes up.