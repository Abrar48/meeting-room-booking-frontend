import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  CalendarDays,
  ClipboardList,
  Clock3,
  Eye,
  FileText,
  FilterX,
  LoaderCircle,
  RefreshCw,
  Search,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'

import {
  adminBookingApi,
  getAdminBookingErrorMessage,
} from '../../api/adminBookings'

import type {
  AdminBooking,
} from '../../types/adminBooking'

import type {
  BookingStatusFilter,
} from '../../types/booking'

import {
  formatAdminDate,
  formatAdminTime,
  getAdminBookingStatusLabel,
  getDhakaDate,
  getRequesterName,
} from '../../utils/adminScheduleUtils'

import '../../styles/admin-bookings.css'

const DAY_MS = 24 * 60 * 60 * 1000

const statusOptions: {
  value: BookingStatusFilter
  label: string
}[] = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Confirmed' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

interface TeamOption {
  id: number
  name: string
}

function getDhakaDayStartMs(
  date: string,
): number {
  return Date.parse(
    `${date}T00:00:00+06:00`,
  )
}

function bookingOverlapsDateRange(
  booking: AdminBooking,
  fromDate: string,
  toDate: string,
): boolean {
  const bookingStart = Date.parse(
    booking.start_time,
  )
  const bookingEnd = Date.parse(
    booking.end_time,
  )

  if (fromDate) {
    const rangeStart =
      getDhakaDayStartMs(fromDate)

    if (bookingEnd <= rangeStart) {
      return false
    }
  }

  if (toDate) {
    const rangeEnd =
      getDhakaDayStartMs(toDate) + DAY_MS

    if (bookingStart >= rangeEnd) {
      return false
    }
  }

  return true
}

function getMeetingDateLabel(
  booking: AdminBooking,
): string {
  const startDay = getDhakaDate(
    Date.parse(booking.start_time),
  )
  const endDay = getDhakaDate(
    Date.parse(booking.end_time),
  )

  const startFormatted = formatAdminDate(
    booking.start_time,
  )

  if (startDay === endDay) {
    return startFormatted
  }

  return `${startFormatted} – ${formatAdminDate(booking.end_time)}`
}

interface BookingDetailsDialogProps {
  booking: AdminBooking
  onClose: () => void
}

function BookingDetailsDialog({
  booking,
  onClose,
}: BookingDetailsDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="bookings-detail-dialog"
      aria-labelledby="bookings-detail-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose()
        }
      }}
    >
      <div className="bookings-dialog-header">
        <div>
          <span className="bookings-dialog-eyebrow">
            BOOKING #{booking.id}
          </span>

          <h2 id="bookings-detail-title">
            {booking.purpose}
          </h2>
        </div>

        <button
          type="button"
          className="bookings-icon-button"
          aria-label="Close booking details"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <span
        className={
          'bookings-status-badge ' +
          `status-${booking.status.toLowerCase()}`
        }
      >
        {getAdminBookingStatusLabel(
          booking.status,
        )}
      </span>

      <div className="bookings-detail-grid">
        <div className="bookings-detail-item">
          <UserRound
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Requester</span>

            <strong>
              {getRequesterName(booking)}
            </strong>

            <small>
              @{booking.requester.username}
              {booking.requester.email
                ? ` · ${booking.requester.email}`
                : ''}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <UsersRound
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Requesting Team</span>

            <strong>
              {booking.team_name}
            </strong>
          </div>
        </div>

        <div className="bookings-detail-item">
          <CalendarDays
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Start Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.start_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.start_time,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <Clock3
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>End Date & Time</span>

            <strong>
              {formatAdminDate(
                booking.end_time,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.end_time,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <FileText
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Submitted On</span>

            <strong>
              {formatAdminDate(
                booking.created_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.created_at,
              )}
            </small>
          </div>
        </div>

        <div className="bookings-detail-item">
          <RefreshCw
            size={18}
            aria-hidden="true"
          />

          <div>
            <span>Last Updated</span>

            <strong>
              {formatAdminDate(
                booking.updated_at,
              )}
            </strong>

            <small>
              {formatAdminTime(
                booking.updated_at,
              )}
            </small>
          </div>
        </div>
      </div>

      <section className="bookings-notes-card">
        <h3>Internal Notes</h3>

        <p>
          {booking.notes ||
            'No internal notes provided.'}
        </p>
      </section>

      <section className="bookings-notes-card">
        <h3>
          {booking.status === 'CANCELLED'
            ? 'Cancellation Note'
            : 'Administrator Decision'}
        </h3>

        <p>
          {booking.decision_note ||
            'No decision note available.'}
        </p>
      </section>

      <div className="bookings-dialog-actions">
        <button
          type="button"
          className="bookings-secondary-button"
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </dialog>
  )
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] =
    useState<AdminBooking[]>([])
  const [isLoading, setIsLoading] =
    useState(true)
  const [isRefreshing, setIsRefreshing] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [statusFilter, setStatusFilter] =
    useState<BookingStatusFilter>('ALL')
  const [teamFilter, setTeamFilter] =
    useState<string>('ALL')
  const [fromDate, setFromDate] =
    useState<string>('')
  const [toDate, setToDate] =
    useState<string>('')
  const [searchQuery, setSearchQuery] =
    useState<string>('')

  const [selectedBooking, setSelectedBooking] =
    useState<AdminBooking | null>(null)

  const loadBookings = useCallback(
    async (
      mode: 'initial' | 'refresh' = 'initial',
      signal?: AbortSignal,
    ) => {
      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }

      setErrorMessage(null)

      try {
        const data =
          await adminBookingApi.getBookings(
            undefined,
            signal,
          )

        setBookings(data.bookings)
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === 'AbortError'
        ) {
          return
        }

        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ERR_CANCELED'
        ) {
          return
        }

        setErrorMessage(
          getAdminBookingErrorMessage(
            error,
            'Unable to load booking records.',
          ),
        )
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [],
  )

  useEffect(() => {
    const controller = new AbortController()

    async function fetchInitialBookings() {
      try {
        const data =
          await adminBookingApi.getBookings(
            undefined,
            controller.signal,
          )

        setBookings(data.bookings)
        setErrorMessage(null)
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === 'AbortError'
        ) {
          return
        }

        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'ERR_CANCELED'
        ) {
          return
        }

        setErrorMessage(
          getAdminBookingErrorMessage(
            error,
            'Unable to load booking records.',
          ),
        )
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    }

    void fetchInitialBookings()

    return () => {
      controller.abort()
    }
  }, [])

  const teamOptions = useMemo<TeamOption[]>(() => {
    const teamMap = new Map<number, string>()

    for (const booking of bookings) {
      if (!teamMap.has(booking.team_id)) {
        teamMap.set(
          booking.team_id,
          booking.team_name,
        )
      }
    }

    return Array.from(teamMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) =>
        a.name.localeCompare(b.name),
      )
  }, [bookings])

  const dateRangeError = useMemo(() => {
    if (
      fromDate &&
      toDate &&
      fromDate > toDate
    ) {
      return 'From Date cannot be later than To Date.'
    }

    return null
  }, [fromDate, toDate])

  const hasActiveFilters = Boolean(
    statusFilter !== 'ALL' ||
      teamFilter !== 'ALL' ||
      fromDate ||
      toDate ||
      searchQuery.trim(),
  )

  const filteredBookings = useMemo(() => {
    if (dateRangeError) {
      return []
    }

    const normalizedQuery =
      searchQuery.trim().toLowerCase()

    return bookings.filter((booking) => {
      if (
        statusFilter !== 'ALL' &&
        booking.status !== statusFilter
      ) {
        return false
      }

      if (
        teamFilter !== 'ALL' &&
        String(booking.team_id) !== teamFilter
      ) {
        return false
      }

      if (
        (fromDate || toDate) &&
        !bookingOverlapsDateRange(
          booking,
          fromDate,
          toDate,
        )
      ) {
        return false
      }

      if (
        normalizedQuery &&
        !booking.purpose
          .toLowerCase()
          .includes(normalizedQuery)
      ) {
        return false
      }

      return true
    })
  }, [
    bookings,
    dateRangeError,
    fromDate,
    searchQuery,
    statusFilter,
    teamFilter,
    toDate,
  ])

  function handleClearFilters() {
    setStatusFilter('ALL')
    setTeamFilter('ALL')
    setFromDate('')
    setToDate('')
    setSearchQuery('')
  }

  function handleRefresh() {
    void loadBookings(
      bookings.length > 0 ? 'refresh' : 'initial',
    )
  }

  return (
    <div className="user-page admin-page bookings-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>All Bookings & Requests</h1>

        <p>
          Review, filter, and inspect all meeting room
          booking records across teams.
        </p>
      </header>

      <section
        className="bookings-panel"
        aria-label="Booking records and filters"
      >
        <div className="bookings-toolbar">
          <div className="bookings-filter-grid">
            <label className="bookings-field">
              <span>Status</span>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target
                      .value as BookingStatusFilter,
                  )
                }
              >
                {statusOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="bookings-field">
              <span>Team</span>

              <select
                aria-label="Filter by team"
                value={teamFilter}
                onChange={(event) =>
                  setTeamFilter(
                    event.target.value,
                  )
                }
              >
                <option value="ALL">
                  All Teams
                </option>

                {teamOptions.map((team) => (
                  <option
                    key={team.id}
                    value={String(team.id)}
                  >
                    {team.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="bookings-field">
              <span>From Date</span>

              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(event) =>
                  setFromDate(event.target.value)
                }
              />
            </label>

            <label className="bookings-field">
              <span>To Date</span>

              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                onChange={(event) =>
                  setToDate(event.target.value)
                }
              />
            </label>

            <label className="bookings-field bookings-search-field">
              <span>Search Purpose</span>

              <div className="bookings-search-input-wrap">
                <Search
                  size={16}
                  aria-hidden="true"
                />

                <input
                  type="search"
                  aria-label="Search by meeting purpose"
                  placeholder="Search by meeting purpose..."
                  value={searchQuery}
                  onChange={(event) =>
                    setSearchQuery(
                      event.target.value,
                    )
                  }
                />
              </div>
            </label>
          </div>

          <div className="bookings-toolbar-actions">
            <div className="bookings-count-summary">
              {dateRangeError
                ? 'Invalid date range'
                : `Showing ${filteredBookings.length} of ${bookings.length} booking${bookings.length === 1 ? '' : 's'}`}
            </div>

            <div className="bookings-action-buttons">
              <button
                type="button"
                className="bookings-secondary-button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
              >
                <FilterX
                  size={16}
                  aria-hidden="true"
                />
                Clear Filters
              </button>

              <button
                type="button"
                className="bookings-primary-button"
                onClick={handleRefresh}
                disabled={
                  isLoading || isRefreshing
                }
              >
                <RefreshCw
                  size={16}
                  className={
                    isRefreshing
                      ? 'bookings-spin'
                      : undefined
                  }
                  aria-hidden="true"
                />
                {isRefreshing
                  ? 'Refreshing...'
                  : 'Refresh'}
              </button>
            </div>
          </div>

          {dateRangeError && (
            <div
              className="bookings-validation-banner"
              role="alert"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
              />
              <span>{dateRangeError}</span>
            </div>
          )}
        </div>

        {isLoading ? (
          <div
            className="bookings-state-box"
            role="status"
          >
            <LoaderCircle
              size={34}
              className="bookings-spin"
              aria-hidden="true"
            />
            <h2>Loading booking records...</h2>
            <p>
              Fetching all meeting room requests
              from the server.
            </p>
          </div>
        ) : errorMessage ? (
          <div
            className="bookings-state-box is-error"
            role="alert"
          >
            <AlertCircle
              size={34}
              aria-hidden="true"
            />
            <h2>Unable to load bookings</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="bookings-primary-button"
              onClick={() =>
                void loadBookings('initial')
              }
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Retry
            </button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="bookings-state-box">
            <ClipboardList
              size={34}
              aria-hidden="true"
            />
            <h2>No bookings found</h2>
            <p>
              There are currently no meeting room
              bookings recorded in the system.
            </p>
          </div>
        ) : dateRangeError ? (
          <div className="bookings-state-box">
            <CalendarDays
              size={34}
              aria-hidden="true"
            />
            <h2>Adjust date range</h2>
            <p>
              Please ensure From Date is on or
              before To Date to view matching
              bookings.
            </p>
            <button
              type="button"
              className="bookings-secondary-button"
              onClick={handleClearFilters}
            >
              <FilterX
                size={16}
                aria-hidden="true"
              />
              Clear Filters
            </button>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="bookings-state-box">
            <Search
              size={34}
              aria-hidden="true"
            />
            <h2>No matching bookings</h2>
            <p>
              No booking records match your
              selected filters or search query.
            </p>
            <button
              type="button"
              className="bookings-secondary-button"
              onClick={handleClearFilters}
            >
              <FilterX
                size={16}
                aria-hidden="true"
              />
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="bookings-table-wrapper">
            <table className="bookings-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Meeting Purpose</th>
                  <th>Requesting Team</th>
                  <th>Requester</th>
                  <th>Meeting Date</th>
                  <th>Start Time</th>
                  <th>End Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="bookings-id-cell">
                      #{booking.id}
                    </td>

                    <td className="bookings-purpose-cell">
                      <strong>
                        {booking.purpose}
                      </strong>
                    </td>

                    <td>{booking.team_name}</td>

                    <td>
                      <div className="bookings-requester-cell">
                        <span>
                          {getRequesterName(
                            booking,
                          )}
                        </span>
                        <small>
                          @{booking.requester.username}
                        </small>
                      </div>
                    </td>

                    <td className="bookings-nowrap-cell">
                      {getMeetingDateLabel(booking)}
                    </td>

                    <td className="bookings-nowrap-cell">
                      {formatAdminTime(
                        booking.start_time,
                      )}
                    </td>

                    <td className="bookings-nowrap-cell">
                      {formatAdminTime(
                        booking.end_time,
                      )}
                    </td>

                    <td>
                      <span
                        className={
                          'bookings-status-badge ' +
                          `status-${booking.status.toLowerCase()}`
                        }
                      >
                        {getAdminBookingStatusLabel(
                          booking.status,
                        )}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="bookings-view-button"
                        onClick={() =>
                          setSelectedBooking(
                            booking,
                          )
                        }
                      >
                        <Eye
                          size={15}
                          aria-hidden="true"
                        />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedBooking && (
        <BookingDetailsDialog
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  )
}
