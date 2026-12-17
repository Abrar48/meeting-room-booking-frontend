import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarSearch,
  CheckCircle2,
  Clock3,
  KeyRound,
  Menu,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  UsersRound,
  X,
} from 'lucide-react'

import { useAuth } from '../hooks/useAuth'
import { getDashboardPath, ROUTES } from '../routes/routePaths'
import '../styles/landing.css'

const FEATURES = [
  {
    icon: CalendarCheck2,
    title: 'Smart Room Booking and Conflict Prevention',
    description:
      'Browse availability and submit booking requests backed by transactional overlap checks that prevent confirmed double-bookings.',
  },
  {
    icon: Timer,
    title: 'Live Meeting Countdown and Ending-Soon Warnings',
    description:
      'Monitor active meeting time remaining with server-synchronized countdowns and timely alerts before the scheduled window ends.',
  },
  {
    icon: PlayCircle,
    title: 'Smart Early Start and Early Finish',
    description:
      'Start upcoming confirmed meetings early whenever the room interval is clear, or finish early to release remaining time.',
  },
  {
    icon: CalendarClock,
    title: 'Meeting Extensions and Smart Rescheduling',
    description:
      'Request extensions with automatic approval on free slots and submit or modify reschedule requests with alternative time suggestions.',
  },
  {
    icon: ShieldAlert,
    title: 'Priority-Based Admin Conflict Resolution',
    description:
      'Review overlapping priority requests with structured resolution tools to choose alternate slots, shift, cancel, or postpone safely.',
  },
  {
    icon: BellRing,
    title: 'In-App Notifications and Email Reminders',
    description:
      'Stay updated with team-scoped in-app notifications and optional email reminders when enabled in deployment settings.',
  },
  {
    icon: UsersRound,
    title: 'Role-Based Access and Team Management',
    description:
      'Strict Admin and Team Member permissions with administrator-managed accounts, team boundaries, and token version security.',
  },
  {
    icon: BarChart3,
    title: 'Analytics, Audit Logs and Downloadable Reports',
    description:
      'Inspect utilization, lifecycle outcomes, and immutable audit history, and export filtered reports in CSV, XLSX, or PDF.',
  },
] as const

const STEPS = [
  {
    step: '1',
    icon: KeyRound,
    title: 'Sign in with an administrator-provided account',
    description:
      'Access your workspace through the secure Sign In page using credentials provisioned by your office administrator.',
  },
  {
    step: '2',
    icon: CalendarSearch,
    title: 'Browse the room schedule and submit a booking request',
    description:
      'View Day, Week, or Month schedules in Asia/Dhaka and select open slots via Quick Book or the request form.',
  },
  {
    step: '3',
    icon: CheckCircle2,
    title: 'Receive the administrator decision',
    description:
      'Track approval, reschedule, or conflict updates inside My Team Requests and your notification center.',
  },
  {
    step: '4',
    icon: Sparkles,
    title: 'Start, manage and complete the confirmed meeting',
    description:
      'Start early when the room is free, request extensions if needed, or finish early to release the room cleanly.',
  },
] as const

const SAMPLE_SLOTS = [
  {
    title: 'Product Planning Sync',
    meta: 'Sample Team A · 10:00 AM – 11:00 AM',
    badge: 'IN PROGRESS',
    badgeClass: 'is-progress',
    active: true,
  },
  {
    title: 'Client Architecture Review',
    meta: 'Sample Team B · 08:30 AM – 09:15 AM',
    badge: 'EARLY FINISHED · 15m saved',
    badgeClass: 'is-early',
    active: false,
  },
  {
    title: 'Weekly Operations Standup',
    meta: 'Sample Team C · 02:00 PM – 03:00 PM',
    badge: 'CONFIRMED',
    badgeClass: 'is-confirmed',
    active: false,
  },
  {
    title: '11:00 AM – 02:00 PM Open Window',
    meta: 'Available for Quick Book or Smart Early Start',
    badge: 'OPEN SLOT',
    badgeClass: 'is-open',
    active: false,
  },
] as const

function scrollToSection(sectionId: string) {
  const el = document.getElementById(sectionId)
  if (!el) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}

export default function LandingPage() {
  const { isAuthenticated, isLoading, role } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [visibleSections, setVisibleSections] = useState<Record<string, boolean>>(() => {
    const immediate =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        typeof IntersectionObserver === 'undefined')
    return immediate
      ? { features: true, howItWorks: true }
      : { features: false, howItWorks: false }
  })
  const observerRef = useRef<IntersectionObserver | null>(null)

  const workspacePath = isAuthenticated && role ? getDashboardPath(role) : ROUTES.LOGIN
  const primaryCtaLabel = isAuthenticated && role ? 'Go to Dashboard' : 'Sign In'
  const heroPrimaryLabel =
    isAuthenticated && role ? 'Go to Dashboard' : 'Access Workspace'

  useEffect(() => {
    const reduceMotion =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    if (reduceMotion) {
      return
    }

    const targets = document.querySelectorAll<HTMLElement>('[data-reveal-id]')
    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-reveal-id')
            if (id) {
              setVisibleSections((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
            }
            observerRef.current?.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' },
    )

    targets.forEach((target) => observerRef.current?.observe(target))
    return () => observerRef.current?.disconnect()
  }, [])

  function handleNavClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) {
    event.preventDefault()
    setMobileMenuOpen(false)
    scrollToSection(sectionId)
  }

  return (
    <div id="top" className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-header-inner">
          <Link to={ROUTES.ROOT} className="landing-brand">
            <span className="landing-brand-icon" aria-hidden="true">
              <CalendarDays size={22} />
            </span>
            <span className="landing-brand-text">
              <span className="landing-brand-title">Meeting Room</span>
              <span className="landing-brand-sub">Booking System</span>
            </span>
          </Link>

          <nav className="landing-nav" aria-label="Landing page navigation">
            <a
              href="#top"
              className="landing-nav-link"
              onClick={(e) => handleNavClick(e, 'top')}
            >
              Home
            </a>
            <a
              href="#features"
              className="landing-nav-link"
              onClick={(e) => handleNavClick(e, 'features')}
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="landing-nav-link"
              onClick={(e) => handleNavClick(e, 'how-it-works')}
            >
              How It Works
            </a>
          </nav>

          <div className="landing-header-actions">
            <Link
              to={workspacePath}
              className="landing-btn landing-btn-primary landing-header-cta-desktop"
            >
              {isLoading ? 'Sign In' : primaryCtaLabel}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="landing-mobile-toggle"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-nav"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        <nav
          id="landing-mobile-nav"
          className={`landing-mobile-drawer ${mobileMenuOpen ? 'is-open' : ''}`}
          aria-label="Mobile navigation"
        >
          <a
            href="#top"
            className="landing-mobile-link"
            onClick={(e) => handleNavClick(e, 'top')}
          >
            Home
          </a>
          <a
            href="#features"
            className="landing-mobile-link"
            onClick={(e) => handleNavClick(e, 'features')}
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="landing-mobile-link"
            onClick={(e) => handleNavClick(e, 'how-it-works')}
          >
            How It Works
          </a>
          <Link
            to={workspacePath}
            className="landing-btn landing-btn-primary"
            onClick={() => setMobileMenuOpen(false)}
          >
            {isLoading ? 'Sign In' : primaryCtaLabel}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-glow landing-hero-glow-one" aria-hidden="true" />
          <div className="landing-hero-glow landing-hero-glow-two" aria-hidden="true" />

          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <span className="landing-eyebrow landing-stagger-1">
                INTERNAL WORKSPACE SCHEDULING
              </span>

              <h1 className="landing-hero-title landing-stagger-2">
                Better meetings.{' '}
                <span className="landing-hero-title-accent">
                  Smarter scheduling.
                </span>
              </h1>

              <p className="landing-hero-subtitle landing-stagger-3">
                Book your meeting room, manage your team&apos;s schedule, and make
                every minute count.
              </p>

              <div className="landing-hero-cta landing-stagger-4">
                <Link to={workspacePath} className="landing-btn landing-btn-primary">
                  {isLoading ? 'Access Workspace' : heroPrimaryLabel}
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>

                <a
                  href="#features"
                  className="landing-btn landing-btn-secondary"
                  onClick={(e) => handleNavClick(e, 'features')}
                >
                  Explore Features
                </a>
              </div>

              <div className="landing-hero-meta landing-stagger-4">
                <span>
                  <ShieldCheck size={15} aria-hidden="true" />
                  Role-based workspace access
                </span>
                <span>
                  <Clock3 size={15} aria-hidden="true" />
                  Asia/Dhaka business timezone
                </span>
              </div>
            </div>

            <div className="landing-preview-wrap" aria-hidden="true">
              <div className="landing-preview-card">
                <div className="landing-preview-topbar">
                  <div className="landing-preview-heading">
                    <strong>Illustrative Schedule Preview</strong>
                    <span>Sample office day · Fictional data</span>
                  </div>
                  <span className="landing-preview-pill">
                    <span className="landing-preview-dot" />
                    LIVE LIFECYCLE
                  </span>
                </div>

                <div className="landing-preview-list">
                  {SAMPLE_SLOTS.map((slot) => (
                    <div
                      key={slot.title}
                      className={`landing-slot-card ${slot.active ? 'is-active' : ''}`}
                    >
                      <div className="landing-slot-info">
                        <strong>{slot.title}</strong>
                        <span>{slot.meta}</span>
                      </div>
                      <span className={`landing-slot-badge ${slot.badgeClass}`}>
                        {slot.badge}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="landing-preview-footer">
                  <span>Active Meeting Countdown (Sample)</span>
                  <span className="landing-preview-timer">00:42:15</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="landing-section"
          aria-labelledby="landing-features-title"
        >
          <div className="landing-container">
            <header className="landing-section-header">
              <span className="landing-section-eyebrow">SYSTEM CAPABILITIES</span>
              <h2 id="landing-features-title">
                Designed for clarity from booking request to meeting finish
              </h2>
              <p>
                Every workflow is built around conflict-free scheduling, transparent
                approvals, and accurate meeting lifecycle tracking.
              </p>
            </header>

            <div
              data-reveal-id="features"
              className={`landing-features-grid landing-reveal ${
                visibleSections.features ? 'is-visible' : ''
              }`}
            >
              {FEATURES.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.title} className="landing-feature-card">
                    <div className="landing-feature-icon" aria-hidden="true">
                      <Icon size={22} />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="landing-section landing-section-white"
          aria-labelledby="landing-steps-title"
        >
          <div className="landing-container">
            <header className="landing-section-header">
              <span className="landing-section-eyebrow">HOW IT WORKS</span>
              <h2 id="landing-steps-title">
                Four simple steps for your team&apos;s meeting lifecycle
              </h2>
              <p>
                A streamlined workflow connecting team requesters and workspace
                administrators.
              </p>
            </header>

            <div
              data-reveal-id="howItWorks"
              className={`landing-steps-grid landing-reveal ${
                visibleSections.howItWorks ? 'is-visible' : ''
              }`}
            >
              {STEPS.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.step} className="landing-step-card">
                    <div className="landing-step-top">
                      <span className="landing-step-num" aria-hidden="true">
                        {item.step}
                      </span>
                      <Icon
                        size={20}
                        className="landing-step-icon"
                        aria-hidden="true"
                      />
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="landing-cta-section" aria-labelledby="landing-cta-title">
          <div className="landing-container">
            <div className="landing-cta-box">
              <h2 id="landing-cta-title">
                Ready to manage your team&apos;s schedule?
              </h2>
              <p>
                Sign in to view live room availability, submit booking requests,
                and run meetings smoothly from start to finish.
              </p>
              <Link to={workspacePath} className="landing-btn landing-btn-primary">
                {isLoading ? 'Sign In' : primaryCtaLabel}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <span className="landing-cta-notice">
                Accounts are provisioned and managed by your office administrator.
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <p className="landing-footer-copy">
            Meeting Room Booking System · Internal Workspace Portal (Accounts managed
            by office administrator)
          </p>
          <div className="landing-footer-links">
            <a href="#top" onClick={(e) => handleNavClick(e, 'top')}>
              Home
            </a>
            <a href="#features" onClick={(e) => handleNavClick(e, 'features')}>
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={(e) => handleNavClick(e, 'how-it-works')}
            >
              How It Works
            </a>
            <Link to={workspacePath}>
              {isLoading ? 'Sign In' : primaryCtaLabel}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
