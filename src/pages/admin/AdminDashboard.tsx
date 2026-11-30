import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  ListChecks,
  ShieldCheck,
  UsersRound,
} from 'lucide-react'

import { Link } from 'react-router'

import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

const managementModules = [
  {
    title: 'Pending Queue',
    description:
      'Review pending meeting room booking requests.',
    path: ROUTES.ADMIN_PENDING_QUEUE,
    icon: ListChecks,
  },
  {
    title: 'Master Room Schedule',
    description:
      'Monitor the complete meeting room schedule and availability.',
    path: ROUTES.ADMIN_SCHEDULE,
    icon: CalendarDays,
  },
  {
    title: 'All Bookings',
    description:
      'View and manage meeting room booking records.',
    path: ROUTES.ADMIN_BOOKINGS,
    icon: ClipboardList,
  },
  {
    title: 'Teams & Users',
    description:
      'Manage workspace teams, users, and account access.',
    path: ROUTES.ADMIN_TEAMS_USERS,
    icon: UsersRound,
  },
]

export default function AdminDashboard() {
  const { user, role } = useAuth()

  const fullName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const displayName =
    fullName || user?.username || 'Administrator'

  return (
    <div className="user-page admin-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Dashboard Overview</h1>

        <p>
          Manage your meeting room operations and
          workspace administration.
        </p>
      </header>

      <section className="user-welcome-banner admin-welcome-banner">
        <div className="user-welcome-content">
          <span className="user-welcome-label">
            ADMINISTRATION
          </span>

          <h2>Welcome back, {displayName}.</h2>

          <p>
            Review booking requests, manage room
            schedules, and oversee your teams and
            users from one central workspace.
          </p>

          <Link
            to={ROUTES.ADMIN_PENDING_QUEUE}
            className="user-primary-action"
          >
            <ListChecks
              size={19}
              aria-hidden="true"
            />

            View Pending Queue

            <ArrowRight
              size={17}
              aria-hidden="true"
            />
          </Link>
        </div>

        <div
          className="user-welcome-art"
          aria-hidden="true"
        >
          <ShieldCheck
            size={100}
            strokeWidth={1}
          />
        </div>
      </section>

      <section className="user-team-card admin-access-card">
        <div className="user-card-icon">
          <ShieldCheck
            size={25}
            aria-hidden="true"
          />
        </div>

        <div className="user-team-card-content">
          <span>Account Access</span>

          <h2>Administrator</h2>

          <p>
            Signed in as {user?.username}
          </p>
        </div>

        <div className="user-role-label">
          <ShieldCheck
            size={17}
            aria-hidden="true"
          />

          {role}
        </div>
      </section>

      <section className="user-quick-actions">
        <div className="user-section-heading">
          <h2>Management Modules</h2>

          <p>
            Access your administrative tools and
            meeting room management modules.
          </p>
        </div>

        <div className="user-action-grid admin-action-grid">
          {managementModules.map((module) => {
            const Icon = module.icon

            return (
              <Link
                key={module.path}
                to={module.path}
                className="user-action-card"
              >
                <div className="user-card-icon">
                  <Icon
                    size={24}
                    aria-hidden="true"
                  />
                </div>

                <h3>{module.title}</h3>

                <p>{module.description}</p>

                <span className="user-action-link">
                  Open module

                  <ArrowRight
                    size={17}
                    aria-hidden="true"
                  />
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <Link
        to={ROUTES.SESSION_CHECK}
        className="user-diagnostics-link"
      >
        <ShieldCheck
          size={17}
          aria-hidden="true"
        />

        Session Details
      </Link>
    </div>
  )
}