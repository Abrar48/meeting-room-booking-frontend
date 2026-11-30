# User Panel: Room Schedule and Availability View

## Overview

The Room Schedule page is available at /app/schedule.

It is accessible only to authenticated TEAM_MEMBER users
through the existing UserLayout and RequireTeamMember guard.

## Features

- Day and Week schedule views
- Previous and next date navigation
- Today button
- Date picker
- Manual schedule refresh
- Confirmed booking timeline
- Available time intervals
- Loading, empty, and error states
- Responsive layout

## API Integration

Endpoint:

GET /api/bookings/schedule/

Query parameters:

- start_date
- end_date

The existing Axios API client automatically attaches the
authenticated user's JWT access token.

Schedule records are retrieved from data.bookings.

The API response is validated before calculating availability.

## Public Booking Information

The schedule displays:

- Meeting purpose
- Team name
- Start time
- End time
- Confirmed booking status

Private notes, decision notes, requester information,
and other private booking fields are not rendered.

The backend must exclude private fields from the
TEAM_MEMBER schedule API response.

## Timezone

The backend accepts UTC date ranges.

The frontend displays meeting times using Asia/Dhaka.

Local date ranges are converted to UTC query dates.
The returned bookings are clipped to the selected local day.

The weekly timeline starts on Monday and ends on Sunday.

## Availability

The frontend calculates free intervals between confirmed
bookings over the selected 24-hour day.

Overlapping and adjacent booking intervals are handled
without creating false available gaps.

An empty successful response displays the full day
as having no confirmed bookings.

Failed or invalid API responses never indicate availability.

Availability does not guarantee booking approval.
Past time slots are displayed for reference.

## Main Files

- src/types/schedule.ts
- src/api/schedule.ts
- src/utils/scheduleUtils.ts
- src/pages/member/RoomSchedulePage.tsx
- src/styles/room-schedule.css

## Validation

```bash
npm run lint
npx tsc -b
npm run build
```

## Scope

This module provides read-only schedule information.

Booking request submission and admin schedule management
will be implemented in subsequent development tasks.