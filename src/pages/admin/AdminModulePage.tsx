import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Construction,
  ListChecks,
  UsersRound,
} from 'lucide-react'

import { Link } from 'react-router'

import { ROUTES } from '../../routes/routePaths'

type AdminModule =
  | 'pending-queue'
  | 'schedule'
  | 'bookings'
  | 'teams-users'

interface AdminModulePageProps {
  module: AdminModule
}

const moduleDetails = {
  'pending-queue': {
    title: 'Pending Queue',
    description:
      'Review pending meeting room booking requests.',
    message:
      'Booking approval and rejection tools will be available here.',
    icon: ListChecks,
  },

  schedule: {
    title: 'Master Room Schedule',
    description:
      'Monitor the complete meeting room schedule and availability.',
    message:
      'The master meeting room calendar will be available here.',
    icon: CalendarDays,
  },

  bookings: {
    title: 'All Bookings',
    description:
      'View and manage all meeting room booking records.',
    message:
      'Booking records, filters, and management actions will be available here.',
    icon: ClipboardList,
  },

  'teams-users': {
    title: 'Teams & Users',
    description:
      'Manage workspace teams, user accounts, and access.',
    message:
      'Team and user administration tools will be available here.',
    icon: UsersRound,
  },
}

export default function AdminModulePage({
  module,
}: AdminModulePageProps) {
  const details = moduleDetails[module]
  const Icon = details.icon

  return (
    <div className="user-page admin-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>{details.title}</h1>

        <p>{details.description}</p>
      </header>

      <section className="user-module-card admin-module-card">
        <div className="user-module-icon">
          <Icon
            size={38}
            aria-hidden="true"
          />
        </div>

        <h2>{details.title}</h2>

        <p>{details.message}</p>

        <div className="user-module-notice">
          <Construction
            size={18}
            aria-hidden="true"
          />

          Module under development
        </div>

        <Link
          to={ROUTES.ADMIN_DASHBOARD}
          className="user-primary-action"
        >
          <ArrowLeft
            size={18}
            aria-hidden="true"
          />

          Back to Dashboard
        </Link>
      </section>
    </div>
  )
}