# User Panel: Date Navigation and Quick Book Trigger

## Overview

The Room Schedule page supports date navigation
and booking form pre-filling.

The schedule is available at /app/schedule.

The booking form is available at /app/new-request.

## Date Navigation

- Today button
- Previous day or week
- Next day or week
- Date picker
- Day and Week views
- Manual schedule refresh

## Quick Book

Available future time intervals are clickable.

Selecting an available interval navigates to
the New Request page.

Example:

/app/new-request?date=2026-12-02&start_time=11%3A00

The booking form reads and validates the date
and start time from the URL query parameters.

## Booking Form

The form contains:

- Requesting team
- Meeting date
- Start time
- End time
- Meeting purpose
- Optional private notes

Meeting date and start time are automatically
pre-filled when using Quick Book.

Direct navigation to New Request opens an
empty form.

## Time Handling

All booking times use Asia/Dhaka (UTC+6).

Past time slots cannot trigger Quick Book.

For a partially elapsed available interval,
the start time is moved to the next valid
minute within that interval.

Availability is based on the latest successful
schedule response and is not a reservation.

## Security

- Confirmed booking cards are not clickable.
- Invalid date and time parameters are rejected.
- Expired selections display an error message.
- Private booking information is not added to
  the Quick Book URL.
- Existing TEAM_MEMBER route protection remains.
- Backend authorization remains authoritative.

## Main Files

- src/utils/quickBookUtils.ts
- src/pages/member/RoomSchedulePage.tsx
- src/pages/member/NewRequestPage.tsx
- src/styles/quick-book.css
- src/routes/AppRoutes.tsx

## Current Scope

Date navigation, Quick Book navigation and
booking form pre-filling are implemented.

Booking API submission and final availability
validation will be implemented in the next
booking request integration task.

## Validation

```bash
npm run lint
npx tsc -b
npm run build
```