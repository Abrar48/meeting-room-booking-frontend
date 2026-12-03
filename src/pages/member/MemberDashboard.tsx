import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  ShieldCheck,
  UsersRound,
} from 'lucide-react'

import { Link } from 'react-router'

import { CurrentMeetingCard } from '../../components/member/CurrentMeetingCard'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

const quickActions = [
  {
    title: 'Room Schedule',
    description:
      'View the meeting room schedule and availability.',
    path: ROUTES.ROOM_SCHEDULE,
    icon: CalendarDays,
  },
  {
    title: 'New Request',
    description:
      'Create a new meeting room booking request.',
    path: ROUTES.NEW_REQUEST,
    icon: CalendarPlus,
  },
  {
    title: 'My Team Requests',
    description:
      'View and manage your team booking requests.',
    path: ROUTES.MY_TEAM_REQUESTS,
    icon: ClipboardList,
  },
]

export default function MemberDashboard() {
  const { user, teamId } = useAuth()

  const fullName =
    `${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()

  const displayName =
    fullName || user?.username || 'Team Member'

  const teamName =
    user?.team_name?.trim() || 'No team assigned'

  return (
    <div className="user-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          TEAM WORKSPACE
        </span>

        <h1>Dashboard Overview</h1>

        <p>
          Welcome to your meeting room workspace.
        </p>
      </header>

      <section className="user-welcome-banner">
        <div className="user-welcome-content">
          <span className="user-welcome-label">
            YOUR WORKSPACE
          </span>

          <h2>Welcome back, {displayName}.</h2>

          <p>
            Schedule meetings, create booking requests,
            and stay updated with your team's workspace.
          </p>

          <Link
            to={ROUTES.NEW_REQUEST}
            className="user-primary-action"
          >
            <CalendarPlus
              size={19}
              aria-hidden="true"
            />
            New Request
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
          <CalendarDays size={100} strokeWidth={1} />
        </div>
      </section>

      <CurrentMeetingCard />

      <section className="user-team-card">
        <div className="user-card-icon">
          <UsersRound size={25} aria-hidden="true" />
        </div>

        <div className="user-team-card-content">
          <span>Your Team</span>
          <h2>{teamName}</h2>
          <p>
            Team ID: {teamId ?? 'Not assigned'}
          </p>
        </div>

        <div className="user-role-label">
          <ShieldCheck
            size={17}
            aria-hidden="true"
          />
          TEAM_MEMBER
        </div>
      </section>

      <section className="user-quick-actions">
        <div className="user-section-heading">
          <h2>Quick Actions</h2>
          <p>
            Access your meeting room management tools.
          </p>
        </div>

        <div className="user-action-grid">
          {quickActions.map((action) => {
            const Icon = action.icon

            return (
              <Link
                key={action.path}
                to={action.path}
                className="user-action-card"
              >
                <div className="user-card-icon">
                  <Icon
                    size={24}
                    aria-hidden="true"
                  />
                </div>

                <h3>{action.title}</h3>

                <p>{action.description}</p>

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
        <ShieldCheck size={17} aria-hidden="true" />
        Session Details
      </Link>
    </div>
  )
}