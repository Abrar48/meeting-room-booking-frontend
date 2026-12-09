import {
  useEffect,
  useRef,
  useState,
} from 'react'
import type { FormEvent } from 'react'

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useNavigate } from 'react-router'

import {
  authApi,
  formatRetryDuration,
  getProfileApiError,
} from '../../api/auth'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import '../../styles/profile.css'

export default function ProfilePage() {
  const {
    user,
    role,
    logout,
    logoutWithNotice,
    updateCurrentUser,
  } = useAuth()
  const navigate = useNavigate()

  const profileLock = useRef(false)
  const passwordLock = useRef(false)

  const [firstName, setFirstName] = useState(
    user?.first_name ?? '',
  )
  const [lastName, setLastName] = useState(
    user?.last_name ?? '',
  )
  const [email, setEmail] = useState(
    user?.email ?? '',
  )

  const [isSavingProfile, setIsSavingProfile] =
    useState(false)
  const [profileSuccess, setProfileSuccess] =
    useState<string | null>(null)
  const [profileError, setProfileError] =
    useState<string | null>(null)
  const [profileFieldErrors, setProfileFieldErrors] =
    useState<Record<string, string>>({})

  const [currentPassword, setCurrentPassword] =
    useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [showCurrentPw, setShowCurrentPw] =
    useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] =
    useState(false)

  const [isChangingPassword, setIsChangingPassword] =
    useState(false)
  const [passwordError, setPasswordError] =
    useState<string | null>(null)
  const [passwordFieldErrors, setPasswordFieldErrors] =
    useState<Record<string, string>>({})
  const [pwRemainingCooldown, setPwRemainingCooldown] =
    useState(0)

  useEffect(() => {
    if (pwRemainingCooldown <= 0) {
      return
    }

    const timer = window.setTimeout(() => {
      setPwRemainingCooldown((prev) =>
        Math.max(0, prev - 1),
      )
    }, 1000)

    return () => {
      window.clearTimeout(timer)
    }
  }, [pwRemainingCooldown])

  useEffect(() => {
    return () => {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    }
  }, [])

  if (!user) {
    return (
      <div className="user-page profile-page">
        <div
          className="profile-loading-box"
          role="status"
        >
          <LoaderCircle
            size={28}
            className="profile-spin"
            aria-hidden="true"
          />
          <span>Loading profile...</span>
        </div>
      </div>
    )
  }

  function clearProfileFieldError(field: string) {
    if (profileFieldErrors[field]) {
      setProfileFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  function clearPasswordFieldError(field: string) {
    if (passwordFieldErrors[field]) {
      setPasswordFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  async function handleProfileSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (profileLock.current || isSavingProfile) {
      return
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setProfileFieldErrors({
        email: 'Email is required.',
      })
      setProfileError('Email is required.')
      return
    }

    profileLock.current = true
    setIsSavingProfile(true)
    setProfileSuccess(null)
    setProfileError(null)
    setProfileFieldErrors({})

    try {
      const updated = await authApi.updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: trimmedEmail,
      })

      updateCurrentUser(updated)
      setFirstName(updated.first_name)
      setLastName(updated.last_name)
      setEmail(updated.email)
      setProfileSuccess(
        'Personal information updated successfully.',
      )
    } catch (error) {
      const parsed = getProfileApiError(
        error,
        'Unable to update profile. Please try again.',
      )
      setProfileFieldErrors(parsed.fieldErrors)
      setProfileError(parsed.message)
    } finally {
      profileLock.current = false
      setIsSavingProfile(false)
    }
  }

  async function handlePasswordSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (passwordLock.current || isChangingPassword) {
      return
    }

    const nextErrors: Record<string, string> = {}

    if (!currentPassword) {
      nextErrors.current_password =
        'Current password is required.'
    }
    if (!newPassword) {
      nextErrors.new_password =
        'New password is required.'
    }
    if (!confirmPassword) {
      nextErrors.confirm_password =
        'Please confirm your new password.'
    } else if (
      newPassword &&
      newPassword !== confirmPassword
    ) {
      nextErrors.confirm_password =
        'New password and confirmation do not match.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordFieldErrors(nextErrors)
      setPasswordError(
        Object.values(nextErrors)[0] ??
          'Please fix the highlighted password fields.',
      )
      return
    }

    passwordLock.current = true
    setIsChangingPassword(true)
    setPasswordError(null)
    setPasswordFieldErrors({})

    try {
      const message = await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setShowCurrentPw(false)
      setShowNewPw(false)
      setShowConfirmPw(false)

      logoutWithNotice(message)
      void navigate(ROUTES.LOGIN, {
        replace: true,
      })
    } catch (error) {
      const parsed = getProfileApiError(
        error,
        'Unable to update password. Please verify your entries.',
      )
      if (parsed.retryAfterSeconds) {
        setPwRemainingCooldown(parsed.retryAfterSeconds)
      }
      setPasswordFieldErrors(parsed.fieldErrors)
      setPasswordError(parsed.message)
    } finally {
      passwordLock.current = false
      setIsChangingPassword(false)
    }
  }

  const isAccountActive = user.is_active !== false

  return (
    <div className="user-page profile-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          {role === 'ADMIN'
            ? 'ADMIN ACCOUNT'
            : 'MEMBER ACCOUNT'}
        </span>

        <h1>My Profile</h1>

        <p>
          View your account details, update personal
          information, and change your password.
        </p>
      </header>

      <div className="profile-layout-grid">
        <section
          className="profile-card"
          aria-labelledby="profile-info-heading"
        >
          <div className="profile-card-header">
            <div className="profile-card-icon">
              <UserRound
                size={20}
                aria-hidden="true"
              />
            </div>
            <div>
              <h2 id="profile-info-heading">
                Personal Information
              </h2>
              <p>
                Update your name or email address. Role
                and team assignments are managed by an
                administrator.
              </p>
            </div>
          </div>

          <div className="profile-readonly-grid">
            <div className="profile-readonly-item">
              <span>Username</span>
              <strong>@{user.username}</strong>
            </div>

            <div className="profile-readonly-item">
              <span>Role</span>
              <strong>
                {user.role === 'ADMIN' ? (
                  <span className="profile-badge is-admin">
                    <ShieldCheck
                      size={13}
                      aria-hidden="true"
                    />
                    ADMIN
                  </span>
                ) : (
                  <span className="profile-badge is-member">
                    TEAM_MEMBER
                  </span>
                )}
              </strong>
            </div>

            <div className="profile-readonly-item">
              <span>Assigned Team</span>
              <strong>
                {user.team_name ?? 'No team assigned'}
              </strong>
            </div>

            <div className="profile-readonly-item">
              <span>Account Status</span>
              <strong>
                <span
                  className={
                    'profile-badge ' +
                    (isAccountActive
                      ? 'is-active'
                      : 'is-inactive')
                  }
                >
                  {isAccountActive
                    ? 'Active'
                    : 'Inactive'}
                </span>
              </strong>
            </div>
          </div>

          <form
            className="profile-form"
            onSubmit={(event) =>
              void handleProfileSubmit(event)
            }
            noValidate
          >
            <div className="profile-form-row">
              <div className="profile-field">
                <label htmlFor="profile-first-name">
                  First Name
                </label>
                <input
                  id="profile-first-name"
                  type="text"
                  maxLength={150}
                  value={firstName}
                  disabled={isSavingProfile}
                  onChange={(event) => {
                    setFirstName(event.target.value)
                    clearProfileFieldError('first_name')
                  }}
                />
                {profileFieldErrors.first_name && (
                  <small className="profile-field-error">
                    {profileFieldErrors.first_name}
                  </small>
                )}
              </div>

              <div className="profile-field">
                <label htmlFor="profile-last-name">
                  Last Name
                </label>
                <input
                  id="profile-last-name"
                  type="text"
                  maxLength={150}
                  value={lastName}
                  disabled={isSavingProfile}
                  onChange={(event) => {
                    setLastName(event.target.value)
                    clearProfileFieldError('last_name')
                  }}
                />
                {profileFieldErrors.last_name && (
                  <small className="profile-field-error">
                    {profileFieldErrors.last_name}
                  </small>
                )}
              </div>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-email">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                maxLength={254}
                value={email}
                disabled={isSavingProfile}
                onChange={(event) => {
                  setEmail(event.target.value)
                  clearProfileFieldError('email')
                }}
              />
              {profileFieldErrors.email && (
                <small className="profile-field-error">
                  {profileFieldErrors.email}
                </small>
              )}
            </div>

            {profileSuccess && (
              <div
                className="profile-alert is-success"
                role="status"
              >
                <CheckCircle2
                  size={18}
                  aria-hidden="true"
                />
                <span>{profileSuccess}</span>
              </div>
            )}

            {profileError && (
              <div
                className="profile-alert is-error"
                role="alert"
              >
                <AlertCircle
                  size={18}
                  aria-hidden="true"
                />
                <span>{profileError}</span>
              </div>
            )}

            <div className="profile-form-actions">
              <button
                type="submit"
                className="profile-primary-button"
                disabled={isSavingProfile}
              >
                {isSavingProfile ? (
                  <LoaderCircle
                    size={16}
                    className="profile-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save size={16} aria-hidden="true" />
                )}
                {isSavingProfile
                  ? 'Saving...'
                  : 'Save Changes'}
              </button>
            </div>
          </form>
        </section>

        <section
          className="profile-card"
          aria-labelledby="profile-password-heading"
        >
          <div className="profile-card-header">
            <div className="profile-card-icon">
              <LockKeyhole
                size={20}
                aria-hidden="true"
              />
            </div>
            <div>
              <h2 id="profile-password-heading">
                Change Password
              </h2>
              <p>
                Changing your password invalidates all
                existing sessions and requires signing
                back in.
              </p>
            </div>
          </div>

          <form
            className="profile-form"
            onSubmit={(event) =>
              void handlePasswordSubmit(event)
            }
            noValidate
          >
            <div className="profile-field">
              <label htmlFor="current-password">
                Current Password
              </label>
              <div className="profile-password-wrap">
                <input
                  id="current-password"
                  type={
                    showCurrentPw ? 'text' : 'password'
                  }
                  autoComplete="current-password"
                  value={currentPassword}
                  disabled={isChangingPassword}
                  onChange={(event) => {
                    setCurrentPassword(
                      event.target.value,
                    )
                    clearPasswordFieldError(
                      'current_password',
                    )
                  }}
                />
                <button
                  type="button"
                  className="profile-eye-button"
                  aria-label={
                    showCurrentPw
                      ? 'Hide current password'
                      : 'Show current password'
                  }
                  onClick={() =>
                    setShowCurrentPw((prev) => !prev)
                  }
                >
                  {showCurrentPw ? (
                    <EyeOff
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordFieldErrors.current_password && (
                <small className="profile-field-error">
                  {passwordFieldErrors.current_password}
                </small>
              )}
            </div>

            <div className="profile-field">
              <label htmlFor="new-password">
                New Password
              </label>
              <div className="profile-password-wrap">
                <input
                  id="new-password"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  disabled={isChangingPassword}
                  placeholder="Minimum 8 characters, not common or numeric-only"
                  onChange={(event) => {
                    setNewPassword(event.target.value)
                    clearPasswordFieldError(
                      'new_password',
                    )
                  }}
                />
                <button
                  type="button"
                  className="profile-eye-button"
                  aria-label={
                    showNewPw
                      ? 'Hide new password'
                      : 'Show new password'
                  }
                  onClick={() =>
                    setShowNewPw((prev) => !prev)
                  }
                >
                  {showNewPw ? (
                    <EyeOff
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordFieldErrors.new_password && (
                <small className="profile-field-error">
                  {passwordFieldErrors.new_password}
                </small>
              )}
            </div>

            <div className="profile-field">
              <label htmlFor="confirm-password">
                Confirm New Password
              </label>
              <div className="profile-password-wrap">
                <input
                  id="confirm-password"
                  type={
                    showConfirmPw ? 'text' : 'password'
                  }
                  autoComplete="new-password"
                  value={confirmPassword}
                  disabled={isChangingPassword}
                  onChange={(event) => {
                    setConfirmPassword(
                      event.target.value,
                    )
                    clearPasswordFieldError(
                      'confirm_password',
                    )
                  }}
                />
                <button
                  type="button"
                  className="profile-eye-button"
                  aria-label={
                    showConfirmPw
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  onClick={() =>
                    setShowConfirmPw((prev) => !prev)
                  }
                >
                  {showConfirmPw ? (
                    <EyeOff
                      size={17}
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordFieldErrors.confirm_password && (
                <small className="profile-field-error">
                  {passwordFieldErrors.confirm_password}
                </small>
              )}
            </div>

            {(pwRemainingCooldown > 0 ||
              passwordError) && (
              <div
                className="profile-alert is-error"
                role="alert"
              >
                <AlertCircle
                  size={18}
                  aria-hidden="true"
                />
                <span>
                  {pwRemainingCooldown > 0
                    ? `Too many incorrect password attempts. Please wait ${formatRetryDuration(pwRemainingCooldown)} before trying again.`
                    : passwordError}
                </span>
              </div>
            )}

            <div className="profile-form-actions">
              <button
                type="submit"
                className="profile-primary-button"
                disabled={
                  isChangingPassword ||
                  pwRemainingCooldown > 0
                }
              >
                {isChangingPassword ? (
                  <LoaderCircle
                    size={16}
                    className="profile-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <LockKeyhole
                    size={16}
                    aria-hidden="true"
                  />
                )}
                {isChangingPassword
                  ? 'Updating...'
                  : 'Update Password'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <div className="profile-logout-row">
        <button
          type="button"
          className="user-logout-button"
          onClick={logout}
          aria-label="Logout"
        >
          <LogOut size={18} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  )
}
