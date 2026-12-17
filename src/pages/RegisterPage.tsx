import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useForm } from 'react-hook-form'
import type { SubmitHandler } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react'

import {
  formatRetryDuration,
  getRetryAfterSeconds,
} from '../api/auth'
import {
  getRegistrationErrorMessage,
  getRegistrationFieldErrors,
  registrationApi,
} from '../api/registration'
import { ROUTES } from '../routes/routePaths'
import type {
  RegistrationSubmitResult,
  RegistrationTeam,
} from '../types/registration'

import './LoginPage.css'
import './RegisterPage.css'

const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(1, 'Full name is required.')
      .max(150, 'Full name must be at most 150 characters.'),
    username: z
      .string()
      .trim()
      .min(1, 'Username is required.')
      .max(150, 'Username must be at most 150 characters.')
      .regex(
        /^[\w.@+-]+$/,
        'Username may contain only letters, numbers, and @/./+/-/_ characters.',
      ),
    email: z
      .string()
      .trim()
      .min(1, 'Email address is required.')
      .email('Please enter a valid email address.'),
    team_id: z
      .string()
      .min(1, 'Please select your team.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.'),
    confirm_password: z
      .string()
      .min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Password and confirmation do not match.',
    path: ['confirm_password'],
  })

type RegisterFormValues = z.infer<typeof registerSchema>

const brandHighlights = [
  'Administrator-reviewed account access',
  'Team-scoped room booking requests',
  'Real-time status & approval updates',
]

export default function RegisterPage() {
  const [teams, setTeams] = useState<RegistrationTeam[]>([])
  const [teamsLoading, setTeamsLoading] = useState(true)
  const [teamsError, setTeamsError] = useState<string | null>(null)

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)
  const [formBannerError, setFormBannerError] =
    useState<string | null>(null)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const [submittedResult, setSubmittedResult] =
    useState<RegistrationSubmitResult | null>(null)

  const loadTeams = useCallback(async (signal?: AbortSignal) => {
    setTeamsLoading(true)
    setTeamsError(null)
    try {
      const list = await registrationApi.getPublicTeams(signal)
      setTeams(list)
    } catch (err) {
      if (signal?.aborted) {
        return
      }
      setTeamsError(
        getRegistrationErrorMessage(
          err,
          'Unable to load available teams right now.',
        ),
      )
    } finally {
      if (!signal?.aborted) {
        setTeamsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void registrationApi
      .getPublicTeams(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setTeams(list)
          setTeamsError(null)
          setTeamsLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setTeamsError(
            getRegistrationErrorMessage(
              err,
              'Unable to load available teams right now.',
            ),
          )
          setTeamsLoading(false)
        }
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return
    }
    const timer = window.setTimeout(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [cooldownSeconds])

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      username: '',
      email: '',
      team_id: '',
      password: '',
      confirm_password: '',
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  })

  const onSubmit: SubmitHandler<RegisterFormValues> = async (
    values,
  ) => {
    setFormBannerError(null)
    clearErrors()

    const parsedTeamId = Number(values.team_id)
    if (!Number.isInteger(parsedTeamId) || parsedTeamId <= 0) {
      setError('team_id', {
        type: 'manual',
        message: 'Please select a valid team.',
      })
      return
    }

    try {
      const result = await registrationApi.submitRegistration({
        full_name: values.full_name.trim(),
        username: values.username.trim(),
        email: values.email.trim(),
        team_id: parsedTeamId,
        password: values.password,
        confirm_password: values.confirm_password,
      })

      resetField('password')
      resetField('confirm_password')
      setSubmittedResult(result.registration)
    } catch (err) {
      const retryAfter = getRetryAfterSeconds(err)
      if (retryAfter !== null) {
        setCooldownSeconds(retryAfter)
        setFormBannerError(
          `Too many registration attempts. Please wait ${formatRetryDuration(retryAfter)} before trying again.`,
        )
        return
      }

      const fieldErrors = getRegistrationFieldErrors(err)
      const knownFields = new Set<keyof RegisterFormValues>([
        'full_name',
        'username',
        'email',
        'team_id',
        'password',
        'confirm_password',
      ])

      let mappedAny = false
      for (const [key, msg] of Object.entries(fieldErrors)) {
        if (knownFields.has(key as keyof RegisterFormValues)) {
          setError(key as keyof RegisterFormValues, {
            type: 'server',
            message: msg,
          })
          mappedAny = true
        }
      }

      if (!mappedAny) {
        setFormBannerError(
          getRegistrationErrorMessage(
            err,
            'Unable to submit registration right now. Please try again.',
          ),
        )
      }
    }
  }

  return (
    <main className="login-page">
      <aside
        className="login-brand-panel"
        aria-label="Workspace information"
      >
        <div className="login-brand-inner">
          <div className="login-logo-row">
            <span className="login-logo-badge" aria-hidden="true">
              <CalendarDays size={26} />
            </span>

            <div>
              <p className="login-logo-kicker">MEETING ROOM</p>
              <p className="login-logo-sub">Workspace Access</p>
            </div>
          </div>

          <h1 className="login-brand-title">
            Request your team workspace account.
          </h1>

          <p className="login-brand-description">
            Register with your employee details and team assignment. An
            administrator will review and activate your account.
          </p>

          <ul className="login-feature-list">
            {brandHighlights.map((item) => (
              <li key={item} className="login-feature-item">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section
        className="login-form-panel"
        aria-label="Registration form"
      >
        <div className="login-card">
          <Link to={ROUTES.ROOT} className="login-home-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Back to Home
          </Link>

          {submittedResult ? (
            <div
              className="register-pending-card"
              role="status"
              aria-live="polite"
            >
              <span className="register-pending-icon" aria-hidden="true">
                <Clock3 size={26} />
              </span>

              <div>
                <h2 className="login-title">Registration Submitted</h2>
                <p className="login-subtitle">
                  Your registration request has been submitted
                  successfully. Please wait for an administrator to
                  review and approve your account.
                </p>
              </div>

              <div className="register-pending-summary">
                <div className="register-summary-row">
                  <span>Full Name</span>
                  <strong>{submittedResult.full_name}</strong>
                </div>
                <div className="register-summary-row">
                  <span>Username</span>
                  <strong>@{submittedResult.username}</strong>
                </div>
                <div className="register-summary-row">
                  <span>Email</span>
                  <strong>{submittedResult.email}</strong>
                </div>
                <div className="register-summary-row">
                  <span>Requested Team</span>
                  <strong>{submittedResult.requested_team_name}</strong>
                </div>
                <div className="register-summary-row">
                  <span>Status</span>
                  <span className="register-status-pill">
                    {submittedResult.status}
                  </span>
                </div>
              </div>

              <div className="register-pending-actions">
                <Link
                  to={ROUTES.LOGIN}
                  className="login-submit-button"
                  style={{ textDecoration: 'none' }}
                >
                  Back to Sign In
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>

                <Link
                  to={ROUTES.ROOT}
                  className="register-secondary-link"
                >
                  Return to Landing Page
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="login-card-header">
                <h2 className="login-title">Create Account</h2>
                <p className="login-subtitle">
                  Submit your employee details for administrator approval
                </p>
              </div>

              {formBannerError && (
                <div
                  className="login-error-banner"
                  role="alert"
                  aria-live="polite"
                >
                  <AlertCircle size={18} aria-hidden="true" />
                  <span>{formBannerError}</span>
                </div>
              )}

              <form
                className="login-form"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
              >
                <div className="login-field">
                  <label
                    htmlFor="reg-full-name"
                    className="login-label"
                  >
                    Full Name
                  </label>
                  <div className="login-input-wrapper">
                    <UserRound
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-full-name"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Ayesha Rahman"
                      className="login-input"
                      aria-invalid={Boolean(errors.full_name)}
                      {...register('full_name')}
                    />
                  </div>
                  {errors.full_name && (
                    <p className="login-field-error" role="alert">
                      {errors.full_name.message}
                    </p>
                  )}
                </div>

                <div className="login-field">
                  <label
                    htmlFor="reg-username"
                    className="login-label"
                  >
                    Username
                  </label>
                  <div className="login-input-wrapper">
                    <UserRound
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      placeholder="e.g. ayesha.rahman"
                      className="login-input"
                      aria-invalid={Boolean(errors.username)}
                      {...register('username')}
                    />
                  </div>
                  {errors.username && (
                    <p className="login-field-error" role="alert">
                      {errors.username.message}
                    </p>
                  )}
                </div>

                <div className="login-field">
                  <label htmlFor="reg-email" className="login-label">
                    Email Address
                  </label>
                  <div className="login-input-wrapper">
                    <Mail
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="e.g. ayesha@company.com"
                      className="login-input"
                      aria-invalid={Boolean(errors.email)}
                      {...register('email')}
                    />
                  </div>
                  {errors.email && (
                    <p className="login-field-error" role="alert">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="login-field">
                  <label htmlFor="reg-team" className="login-label">
                    Select Your Team
                  </label>
                  <div className="login-input-wrapper register-select-wrapper">
                    <UsersRound
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <select
                      id="reg-team"
                      className="login-input"
                      disabled={teamsLoading || teams.length === 0}
                      aria-invalid={Boolean(errors.team_id)}
                      {...register('team_id')}
                    >
                      <option value="">
                        {teamsLoading
                          ? 'Loading teams...'
                          : teams.length === 0
                            ? 'No teams available'
                            : 'Select your team'}
                      </option>
                      {teams.map((team) => (
                        <option key={team.id} value={String(team.id)}>
                          {team.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {teamsError && (
                    <div className="register-team-status" role="alert">
                      <span>{teamsError}</span>
                      <button
                        type="button"
                        className="register-retry-btn"
                        onClick={() => void loadTeams()}
                      >
                        <RefreshCw size={13} aria-hidden="true" />
                        Retry
                      </button>
                    </div>
                  )}

                  {!teamsLoading && !teamsError && teams.length === 0 && (
                    <div className="register-team-status is-empty">
                      <span>
                        No teams are currently configured. Please contact
                        your administrator.
                      </span>
                    </div>
                  )}

                  {errors.team_id && (
                    <p className="login-field-error" role="alert">
                      {errors.team_id.message}
                    </p>
                  )}
                </div>

                <div className="login-field">
                  <label
                    htmlFor="reg-password"
                    className="login-label"
                  >
                    Password
                  </label>
                  <div className="login-input-wrapper">
                    <LockKeyhole
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      className="login-input login-input-password"
                      aria-invalid={Boolean(errors.password)}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      className="login-password-toggle"
                      onClick={() =>
                        setShowPassword((prev) => !prev)
                      }
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="register-password-hint">
                    Use at least 8 characters, avoid common passwords, and
                    do not use only numbers.
                  </p>
                  {errors.password && (
                    <p className="login-field-error" role="alert">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="login-field">
                  <label
                    htmlFor="reg-confirm-password"
                    className="login-label"
                  >
                    Confirm Password
                  </label>
                  <div className="login-input-wrapper">
                    <LockKeyhole
                      size={18}
                      className="login-input-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      className="login-input login-input-password"
                      aria-invalid={Boolean(errors.confirm_password)}
                      {...register('confirm_password')}
                    />
                    <button
                      type="button"
                      className="login-password-toggle"
                      onClick={() =>
                        setShowConfirmPassword((prev) => !prev)
                      }
                      aria-label={
                        showConfirmPassword
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errors.confirm_password && (
                    <p className="login-field-error" role="alert">
                      {errors.confirm_password.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="login-submit-button"
                  disabled={
                    isSubmitting ||
                    cooldownSeconds > 0 ||
                    teamsLoading ||
                    teams.length === 0
                  }
                >
                  {isSubmitting ? (
                    <>
                      <Loader2
                        className="login-spinner"
                        size={20}
                        aria-hidden="true"
                      />
                      Submitting Request...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight size={19} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              <div className="login-security-note">
                <ShieldCheck size={18} aria-hidden="true" />
                <span>Admin approval required before login</span>
              </div>

              <div className="register-footer-links">
                <span>Already have an account?</span>
                <Link to={ROUTES.LOGIN} className="register-inline-link">
                  Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  )
}
