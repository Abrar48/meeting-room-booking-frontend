import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  Construction,
} from 'lucide-react'

import { Link } from 'react-router'

import { ROUTES } from '../../routes/routePaths'

type UserModule =
  | 'schedule'
  | 'new-request'
  | 'team-requests'

interface UserModulePageProps {
  module: UserModule
}

const moduleDetails = {
  schedule: {
    title: 'Room Schedule',
    description:
      'View confirmed bookings and meeting room availability.',
    message:
      'The interactive meeting room schedule will be available here.',
    icon: CalendarDays,
  },

  'new-request': {
    title: 'New Request',
    description:
      'Submit a new meeting room booking request.',
    message:
      'The booking request form will be available here.',
    icon: CalendarPlus,
  },

  'team-requests': {
    title: 'My Team Requests',
    description:
      "View and manage your team's meeting room requests.",
    message:
      'Your team booking requests will be available here.',
    icon: ClipboardList,
  },
}

export default function UserModulePage({
  module,
}: UserModulePageProps) {
  const details = moduleDetails[module]
  const Icon = details.icon

  return (
    <div className="user-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>{details.title}</h1>

        <p>{details.description}</p>
      </header>

      <section className="user-module-card">
        <div className="user-module-icon">
          <Icon size={38} aria-hidden="true" />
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
          to={ROUTES.MEMBER_DASHBOARD}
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