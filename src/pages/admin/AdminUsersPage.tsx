import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { FormEvent } from 'react'

import {
  AlertCircle,
  Building2,
  CheckCircle2,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  UsersRound,
  X,
} from 'lucide-react'

import {
  adminUsersApi,
  getAdminUserApiError,
} from '../../api/adminUsers'
import { useAuth } from '../../hooks/useAuth'

import type {
  AdminTeam,
  AdminUserRecord,
  AdminUserUpdatePayload,
} from '../../types/adminUser'
import type { UserRole } from '../../types/auth'

import '../../styles/admin-users.css'

type ActiveTab = 'teams' | 'users'

function getFullName(
  user: Pick<
    AdminUserRecord,
    'first_name' | 'last_name' | 'username'
  >,
): string {
  const full = [user.first_name, user.last_name]
    .filter(Boolean)
    .join(' ')
    .trim()

  return full || user.username
}

interface CreateTeamDialogProps {
  onClose: () => void
  onCreated: (team: AdminTeam) => void
}

function CreateTeamDialog({
  onClose,
  onCreated,
}: CreateTeamDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const submitLock = useRef(false)

  const [name, setName] = useState('')
  const [description, setDescription] =
    useState('')
  const [isSubmitting, setIsSubmitting] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)
  const [nameError, setNameError] =
    useState<string | null>(null)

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

  function handleDismiss() {
    if (isSubmitting) {
      return
    }
    setName('')
    setDescription('')
    setErrorMessage(null)
    setNameError(null)
    onClose()
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submitLock.current || isSubmitting) {
      return
    }

    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError(
        'Team name is required and cannot be blank.',
      )
      return
    }

    if (trimmedName.length > 100) {
      setNameError(
        'Team name must be 100 characters or fewer.',
      )
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    setNameError(null)
    setErrorMessage(null)

    try {
      const created =
        await adminUsersApi.createTeam({
          name: trimmedName,
          description: description.trim(),
        })

      setName('')
      setDescription('')
      onCreated(created)
    } catch (error) {
      const parsed = getAdminUserApiError(
        error,
        'Unable to create team. Please try again.',
      )
      if (parsed.fieldErrors.name) {
        setNameError(parsed.fieldErrors.name)
      }
      setErrorMessage(parsed.message)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="users-modal-dialog"
      aria-labelledby="create-team-title"
      onCancel={(event) => {
        event.preventDefault()
        handleDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleDismiss()
        }
      }}
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="users-dialog-header">
          <div>
            <span className="users-dialog-eyebrow">
              TEAMS MANAGEMENT
            </span>
            <h2 id="create-team-title">
              Create Team
            </h2>
          </div>

          <button
            type="button"
            className="users-icon-button"
            aria-label="Close create team modal"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            <X size={20} />
          </button>
        </div>

        <div className="users-form-field">
          <label htmlFor="team-name-input">
            Team Name{' '}
            <span className="users-required-tag">
              Required
            </span>
          </label>
          <input
            id="team-name-input"
            type="text"
            maxLength={100}
            value={name}
            disabled={isSubmitting}
            placeholder="e.g. Product Design Team"
            onChange={(event) => {
              setName(event.target.value)
              if (nameError) {
                setNameError(null)
              }
            }}
          />
          {nameError && (
            <small className="users-field-error">
              {nameError}
            </small>
          )}
        </div>

        <div className="users-form-field">
          <label htmlFor="team-description-input">
            Description{' '}
            <span className="users-optional-tag">
              Optional
            </span>
          </label>
          <textarea
            id="team-description-input"
            rows={3}
            value={description}
            disabled={isSubmitting}
            placeholder="Brief description of the team's focus..."
            onChange={(event) =>
              setDescription(event.target.value)
            }
          />
        </div>

        {errorMessage && (
          <div
            className="users-alert is-error"
            role="alert"
          >
            <AlertCircle
              size={18}
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="users-dialog-actions">
          <button
            type="button"
            className="users-secondary-button"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="users-primary-button"
            disabled={
              isSubmitting || !name.trim()
            }
          >
            {isSubmitting && (
              <LoaderCircle
                size={16}
                className="users-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting
              ? 'Creating...'
              : 'Create Team'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

interface CreateUserDialogProps {
  teams: AdminTeam[]
  onClose: () => void
  onCreated: (user: AdminUserRecord) => void
}

function CreateUserDialog({
  teams,
  onClose,
  onCreated,
}: CreateUserDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const submitLock = useRef(false)

  const [username, setUsername] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] =
    useState<UserRole>('TEAM_MEMBER')
  const [teamId, setTeamId] = useState('')

  const [isSubmitting, setIsSubmitting] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)
  const [fieldErrors, setFieldErrors] =
    useState<Record<string, string>>({})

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

  function resetSensitiveState() {
    setUsername('')
    setFirstName('')
    setLastName('')
    setEmail('')
    setPassword('')
    setRole('TEAM_MEMBER')
    setTeamId('')
    setErrorMessage(null)
    setFieldErrors({})
  }

  function handleDismiss() {
    if (isSubmitting) {
      return
    }
    resetSensitiveState()
    onClose()
  }

  function clearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submitLock.current || isSubmitting) {
      return
    }

    const nextErrors: Record<string, string> = {}
    const trimmedUsername = username.trim()
    const trimmedEmail = email.trim()

    if (!trimmedUsername) {
      nextErrors.username = 'Username is required.'
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.'
    }

    if (!password) {
      nextErrors.password = 'Password is required.'
    }

    if (role === 'TEAM_MEMBER' && !teamId) {
      nextErrors.team_id =
        'TEAM_MEMBER users must belong to a team.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setErrorMessage(
        'Please fix the highlighted fields.',
      )
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    setFieldErrors({})
    setErrorMessage(null)

    try {
      const created =
        await adminUsersApi.createUser({
          username: trimmedUsername,
          email: trimmedEmail,
          password,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          role,
          team_id: teamId ? Number(teamId) : null,
        })

      resetSensitiveState()
      onCreated(created)
    } catch (error) {
      const parsed = getAdminUserApiError(
        error,
        'Unable to create user. Please check the input and try again.',
      )
      setFieldErrors(parsed.fieldErrors)
      setErrorMessage(parsed.message)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="users-modal-dialog users-create-dialog"
      aria-labelledby="create-user-title"
      onCancel={(event) => {
        event.preventDefault()
        handleDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleDismiss()
        }
      }}
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="users-dialog-header">
          <div>
            <span className="users-dialog-eyebrow">
              USER ACCOUNTS
            </span>
            <h2 id="create-user-title">
              Add User
            </h2>
          </div>

          <button
            type="button"
            className="users-icon-button"
            aria-label="Close add user modal"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            <X size={20} />
          </button>
        </div>

        <div className="users-form-grid">
          <div className="users-form-field">
            <label htmlFor="user-username-input">
              Username{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <input
              id="user-username-input"
              type="text"
              maxLength={150}
              autoComplete="off"
              value={username}
              disabled={isSubmitting}
              placeholder="e.g. sadia_eng"
              onChange={(event) => {
                setUsername(event.target.value)
                clearFieldError('username')
              }}
            />
            {fieldErrors.username && (
              <small className="users-field-error">
                {fieldErrors.username}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="user-email-input">
              Email{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <input
              id="user-email-input"
              type="email"
              maxLength={254}
              autoComplete="off"
              value={email}
              disabled={isSubmitting}
              placeholder="e.g. sadia@bacbon.com"
              onChange={(event) => {
                setEmail(event.target.value)
                clearFieldError('email')
              }}
            />
            {fieldErrors.email && (
              <small className="users-field-error">
                {fieldErrors.email}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="user-first-name-input">
              First Name{' '}
              <span className="users-optional-tag">
                Optional
              </span>
            </label>
            <input
              id="user-first-name-input"
              type="text"
              maxLength={150}
              value={firstName}
              disabled={isSubmitting}
              placeholder="First name"
              onChange={(event) =>
                setFirstName(event.target.value)
              }
            />
          </div>

          <div className="users-form-field">
            <label htmlFor="user-last-name-input">
              Last Name{' '}
              <span className="users-optional-tag">
                Optional
              </span>
            </label>
            <input
              id="user-last-name-input"
              type="text"
              maxLength={150}
              value={lastName}
              disabled={isSubmitting}
              placeholder="Last name"
              onChange={(event) =>
                setLastName(event.target.value)
              }
            />
          </div>

          <div className="users-form-field users-full-span">
            <label htmlFor="user-password-input">
              Password{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <input
              id="user-password-input"
              type="password"
              autoComplete="new-password"
              value={password}
              disabled={isSubmitting}
              placeholder="Minimum 8 characters, not common or numeric-only"
              onChange={(event) => {
                setPassword(event.target.value)
                clearFieldError('password')
              }}
            />
            {fieldErrors.password && (
              <small className="users-field-error">
                {fieldErrors.password}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="user-role-select">
              Role{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <select
              id="user-role-select"
              value={role}
              disabled={isSubmitting}
              onChange={(event) => {
                const nextRole =
                  event.target.value as UserRole
                setRole(nextRole)
                clearFieldError('role')
                clearFieldError('team_id')
              }}
            >
              <option value="TEAM_MEMBER">
                TEAM_MEMBER
              </option>
              <option value="ADMIN">ADMIN</option>
            </select>
            {fieldErrors.role && (
              <small className="users-field-error">
                {fieldErrors.role}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="user-team-select">
              Assigned Team{' '}
              {role === 'TEAM_MEMBER' ? (
                <span className="users-required-tag">
                  Required
                </span>
              ) : (
                <span className="users-optional-tag">
                  Optional
                </span>
              )}
            </label>
            <select
              id="user-team-select"
              value={teamId}
              disabled={isSubmitting}
              onChange={(event) => {
                setTeamId(event.target.value)
                clearFieldError('team_id')
              }}
            >
              <option value="">
                {role === 'TEAM_MEMBER'
                  ? 'Select a team...'
                  : 'No team assigned'}
              </option>

              {teams.map((team) => (
                <option
                  key={team.id}
                  value={String(team.id)}
                >
                  {team.name}
                </option>
              ))}
            </select>
            {fieldErrors.team_id && (
              <small className="users-field-error">
                {fieldErrors.team_id}
              </small>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            className="users-alert is-error"
            role="alert"
          >
            <AlertCircle
              size={18}
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="users-dialog-actions">
          <button
            type="button"
            className="users-secondary-button"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="users-primary-button"
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <LoaderCircle
                size={16}
                className="users-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting
              ? 'Creating...'
              : 'Create User'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

interface EditUserDialogProps {
  user: AdminUserRecord
  teams: AdminTeam[]
  isSelf: boolean
  onClose: () => void
  onUpdated: (user: AdminUserRecord) => void
}

function EditUserDialog({
  user,
  teams,
  isSelf,
  onClose,
  onUpdated,
}: EditUserDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const submitLock = useRef(false)

  const [firstName, setFirstName] = useState(
    user.first_name,
  )
  const [lastName, setLastName] = useState(
    user.last_name,
  )
  const [email, setEmail] = useState(user.email)
  const [role, setRole] = useState<UserRole>(
    user.role ?? 'TEAM_MEMBER',
  )
  const [teamId, setTeamId] = useState(
    user.team_id ? String(user.team_id) : '',
  )
  const [password, setPassword] = useState('')

  const [isSubmitting, setIsSubmitting] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)
  const [fieldErrors, setFieldErrors] =
    useState<Record<string, string>>({})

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

  function handleDismiss() {
    if (isSubmitting) {
      return
    }
    setPassword('')
    setErrorMessage(null)
    setFieldErrors({})
    onClose()
  }

  function clearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (submitLock.current || isSubmitting) {
      return
    }

    const nextErrors: Record<string, string> = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      nextErrors.email = 'Email is required.'
    }

    if (role === 'TEAM_MEMBER' && !teamId) {
      nextErrors.team_id =
        'TEAM_MEMBER users must belong to a team.'
    }

    if (password && !password.trim()) {
      nextErrors.password =
        'Password cannot be whitespace-only.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setErrorMessage(
        'Please fix the highlighted fields.',
      )
      return
    }

    const payload: AdminUserUpdatePayload = {
      user_id: user.id,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: trimmedEmail,
      role,
      team_id: teamId ? Number(teamId) : null,
    }

    if (password.length > 0) {
      payload.password = password
    }

    submitLock.current = true
    setIsSubmitting(true)
    setFieldErrors({})
    setErrorMessage(null)

    try {
      const updated =
        await adminUsersApi.updateUser(payload)
      setPassword('')
      onUpdated(updated)
    } catch (error) {
      const parsed = getAdminUserApiError(
        error,
        'Unable to update user. Please check the input and try again.',
      )
      setFieldErrors(parsed.fieldErrors)
      setErrorMessage(parsed.message)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="users-modal-dialog users-create-dialog"
      aria-labelledby="edit-user-title"
      onCancel={(event) => {
        event.preventDefault()
        handleDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleDismiss()
        }
      }}
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="users-dialog-header">
          <div>
            <span className="users-dialog-eyebrow">
              EDIT USER #{user.id}
            </span>
            <h2 id="edit-user-title">
              Edit User Account
            </h2>
          </div>

          <button
            type="button"
            className="users-icon-button"
            aria-label="Close edit user modal"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            <X size={20} />
          </button>
        </div>

        <div className="users-form-grid">
          <div className="users-form-field">
            <label htmlFor="edit-username-input">
              Username{' '}
              <span className="users-optional-tag">
                Read-only
              </span>
            </label>
            <input
              id="edit-username-input"
              type="text"
              value={`@${user.username}`}
              disabled
              readOnly
            />
          </div>

          <div className="users-form-field">
            <label htmlFor="edit-email-input">
              Email{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <input
              id="edit-email-input"
              type="email"
              maxLength={254}
              value={email}
              disabled={isSubmitting}
              onChange={(event) => {
                setEmail(event.target.value)
                clearFieldError('email')
              }}
            />
            {fieldErrors.email && (
              <small className="users-field-error">
                {fieldErrors.email}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="edit-first-name-input">
              First Name{' '}
              <span className="users-optional-tag">
                Optional
              </span>
            </label>
            <input
              id="edit-first-name-input"
              type="text"
              maxLength={150}
              value={firstName}
              disabled={isSubmitting}
              onChange={(event) =>
                setFirstName(event.target.value)
              }
            />
          </div>

          <div className="users-form-field">
            <label htmlFor="edit-last-name-input">
              Last Name{' '}
              <span className="users-optional-tag">
                Optional
              </span>
            </label>
            <input
              id="edit-last-name-input"
              type="text"
              maxLength={150}
              value={lastName}
              disabled={isSubmitting}
              onChange={(event) =>
                setLastName(event.target.value)
              }
            />
          </div>

          <div className="users-form-field">
            <label htmlFor="edit-role-select">
              Role{' '}
              <span className="users-required-tag">
                Required
              </span>
            </label>
            <select
              id="edit-role-select"
              value={role}
              disabled={isSubmitting || isSelf}
              onChange={(event) => {
                const nextRole =
                  event.target.value as UserRole
                setRole(nextRole)
                clearFieldError('role')
                clearFieldError('team_id')
              }}
            >
              <option value="TEAM_MEMBER">
                TEAM_MEMBER
              </option>
              <option value="ADMIN">ADMIN</option>
            </select>
            {isSelf && (
              <small className="users-field-hint">
                You cannot change your own ADMIN
                role.
              </small>
            )}
            {fieldErrors.role && (
              <small className="users-field-error">
                {fieldErrors.role}
              </small>
            )}
          </div>

          <div className="users-form-field">
            <label htmlFor="edit-team-select">
              Assigned Team{' '}
              {role === 'TEAM_MEMBER' ? (
                <span className="users-required-tag">
                  Required
                </span>
              ) : (
                <span className="users-optional-tag">
                  Optional
                </span>
              )}
            </label>
            <select
              id="edit-team-select"
              value={teamId}
              disabled={isSubmitting}
              onChange={(event) => {
                setTeamId(event.target.value)
                clearFieldError('team_id')
              }}
            >
              <option value="">
                {role === 'TEAM_MEMBER'
                  ? 'Select a team...'
                  : 'No team assigned'}
              </option>

              {teams.map((team) => (
                <option
                  key={team.id}
                  value={String(team.id)}
                >
                  {team.name}
                </option>
              ))}
            </select>
            {fieldErrors.team_id && (
              <small className="users-field-error">
                {fieldErrors.team_id}
              </small>
            )}
          </div>

          <div className="users-form-field users-full-span">
            <label htmlFor="edit-password-input">
              New Password{' '}
              <span className="users-optional-tag">
                Optional (leave blank to keep current)
              </span>
            </label>
            <input
              id="edit-password-input"
              type="password"
              autoComplete="new-password"
              value={password}
              disabled={isSubmitting}
              placeholder="Leave blank to preserve existing password"
              onChange={(event) => {
                setPassword(event.target.value)
                clearFieldError('password')
              }}
            />
            {fieldErrors.password && (
              <small className="users-field-error">
                {fieldErrors.password}
              </small>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            className="users-alert is-error"
            role="alert"
          >
            <AlertCircle
              size={18}
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="users-dialog-actions">
          <button
            type="button"
            className="users-secondary-button"
            disabled={isSubmitting}
            onClick={handleDismiss}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="users-primary-button"
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <LoaderCircle
                size={16}
                className="users-spin"
                aria-hidden="true"
              />
            )}
            {isSubmitting
              ? 'Saving...'
              : 'Save Changes'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

interface ToggleUserStatusDialogProps {
  user: AdminUserRecord
  onClose: () => void
  onUpdated: (user: AdminUserRecord) => void
}

function ToggleUserStatusDialog({
  user,
  onClose,
  onUpdated,
}: ToggleUserStatusDialogProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null)
  const submitLock = useRef(false)

  const [isSubmitting, setIsSubmitting] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const isCurrentlyActive = user.is_active !== false
  const nextActive = !isCurrentlyActive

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

  function handleDismiss() {
    if (isSubmitting) {
      return
    }
    setErrorMessage(null)
    onClose()
  }

  async function handleConfirm() {
    if (submitLock.current || isSubmitting) {
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      const updated =
        await adminUsersApi.updateUser({
          user_id: user.id,
          is_active: nextActive,
        })
      onUpdated(updated)
    } catch (error) {
      const parsed = getAdminUserApiError(
        error,
        'Unable to update account status.',
      )
      setErrorMessage(parsed.message)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="users-modal-dialog"
      aria-labelledby="toggle-user-status-title"
      onCancel={(event) => {
        event.preventDefault()
        handleDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleDismiss()
        }
      }}
    >
      <div className="users-dialog-header">
        <div>
          <span className="users-dialog-eyebrow">
            ACCOUNT STATUS #{user.id}
          </span>
          <h2 id="toggle-user-status-title">
            {isCurrentlyActive
              ? 'Deactivate User Account'
              : 'Activate User Account'}
          </h2>
        </div>

        <button
          type="button"
          className="users-icon-button"
          aria-label="Close status confirmation modal"
          disabled={isSubmitting}
          onClick={handleDismiss}
        >
          <X size={20} />
        </button>
      </div>

      <div className="users-account-summary">
        <strong>{getFullName(user)}</strong>
        <span>
          @{user.username} · {user.email}
        </span>
        <span>
          {user.role ?? 'TEAM_MEMBER'} ·{' '}
          {user.team_name ?? 'No team assigned'}
        </span>
      </div>

      <div
        className={
          'users-consequence-note' +
          (isCurrentlyActive ? ' is-destructive' : '')
        }
      >
        {isCurrentlyActive ? (
          <UserX size={18} aria-hidden="true" />
        ) : (
          <UserCheck size={18} aria-hidden="true" />
        )}

        <span>
          {isCurrentlyActive
            ? 'Deactivating this account immediately prevents login and blocks existing API sessions. Existing bookings, notifications, and audit records are preserved.'
            : 'Activating this account restores login and authorized workspace access.'}
        </span>
      </div>

      {errorMessage && (
        <div
          className="users-alert is-error"
          role="alert"
        >
          <AlertCircle
            size={18}
            aria-hidden="true"
          />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="users-dialog-actions">
        <button
          type="button"
          className="users-secondary-button"
          disabled={isSubmitting}
          onClick={handleDismiss}
        >
          Cancel
        </button>

        <button
          type="button"
          className={
            isCurrentlyActive
              ? 'users-danger-button'
              : 'users-primary-button'
          }
          disabled={isSubmitting}
          onClick={() => void handleConfirm()}
        >
          {isSubmitting && (
            <LoaderCircle
              size={16}
              className="users-spin"
              aria-hidden="true"
            />
          )}
          {isSubmitting
            ? isCurrentlyActive
              ? 'Deactivating...'
              : 'Activating...'
            : isCurrentlyActive
              ? 'Confirm Deactivation'
              : 'Confirm Activation'}
        </button>
      </div>
    </dialog>
  )
}

interface DeleteUserDialogProps {
  user: AdminUserRecord
  onClose: () => void
  onDeleted: (deletedUserId: number, message: string) => void
}

function DeleteUserDialog({
  user,
  onClose,
  onDeleted,
}: DeleteUserDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const submitLock = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const displayName =
    `${user.first_name} ${user.last_name}`.trim() || user.username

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

  function handleDismiss() {
    if (isSubmitting) return
    onClose()
  }

  async function handleConfirmDelete() {
    if (submitLock.current) return
    submitLock.current = true
    setIsSubmitting(true)
    setErrorMessage(null)

    try {
      const result = await adminUsersApi.deleteUser(user.id)
      onDeleted(result.deleted_user_id, result.message)
    } catch (error) {
      const parsed = getAdminUserApiError(
        error,
        'Unable to permanently delete this user account.',
      )
      setErrorMessage(parsed.message)
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="users-modal-dialog"
      aria-labelledby="delete-user-title"
      onCancel={(event) => {
        event.preventDefault()
        handleDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleDismiss()
        }
      }}
    >
      <div className="users-dialog-header">
        <div>
          <span className="users-dialog-eyebrow">
            PERMANENT DELETE #{user.id}
          </span>
          <h2 id="delete-user-title">Delete User Account</h2>
        </div>

        <button
          type="button"
          className="users-icon-button"
          aria-label="Close delete confirmation modal"
          disabled={isSubmitting}
          onClick={handleDismiss}
        >
          <X size={20} />
        </button>
      </div>

      <div className="users-dialog-body">
        {errorMessage && (
          <div className="users-inline-alert is-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <p className="users-confirm-copy">
          Are you sure you want to permanently delete{' '}
          <strong>{displayName}</strong>? Their account will be removed, but
          their past booking history will be preserved as &apos;Deleted
          User&apos;.
        </p>
      </div>

      <div className="users-dialog-actions">
        <button
          type="button"
          className="users-secondary-button"
          disabled={isSubmitting}
          onClick={handleDismiss}
        >
          Cancel
        </button>

        <button
          type="button"
          className="users-danger-button"
          disabled={isSubmitting}
          onClick={() => void handleConfirmDelete()}
        >
          {isSubmitting && (
            <LoaderCircle
              size={16}
              className="users-spin"
              aria-hidden="true"
            />
          )}
          {isSubmitting ? 'Deleting...' : 'Permanently Delete'}
        </button>
      </div>
    </dialog>
  )
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth()

  const [activeTab, setActiveTab] =
    useState<ActiveTab>('teams')
  const [teams, setTeams] = useState<AdminTeam[]>(
    [],
  )
  const [users, setUsers] =
    useState<AdminUserRecord[]>([])

  const [isLoading, setIsLoading] =
    useState(true)
  const [isRefreshing, setIsRefreshing] =
    useState(false)
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)
  const [successMessage, setSuccessMessage] =
    useState<string | null>(null)

  const [showCreateTeam, setShowCreateTeam] =
    useState(false)
  const [showCreateUser, setShowCreateUser] =
    useState(false)
  const [editTarget, setEditTarget] =
    useState<AdminUserRecord | null>(null)
  const [statusTarget, setStatusTarget] =
    useState<AdminUserRecord | null>(null)
  const [deleteTarget, setDeleteTarget] =
    useState<AdminUserRecord | null>(null)

  const loadDirectoryData = useCallback(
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
        const [teamsData, usersData] =
          await Promise.all([
            adminUsersApi.getTeams(signal),
            adminUsersApi.getUsers(signal),
          ])
        setTeams(teamsData.teams)
        setUsers(usersData.users)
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
        const parsed = getAdminUserApiError(
          error,
          'Unable to load teams and users directory.',
        )
        setErrorMessage(parsed.message)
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

    async function fetchInitial() {
      try {
        const [teamsData, usersData] =
          await Promise.all([
            adminUsersApi.getTeams(
              controller.signal,
            ),
            adminUsersApi.getUsers(
              controller.signal,
            ),
          ])
        setTeams(teamsData.teams)
        setUsers(usersData.users)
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
        const parsed = getAdminUserApiError(
          error,
          'Unable to load teams and users directory.',
        )
        setErrorMessage(parsed.message)
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    }

    void fetchInitial()

    return () => {
      controller.abort()
    }
  }, [])

  function handleTeamCreated(team: AdminTeam) {
    setShowCreateTeam(false)
    setActiveTab('teams')
    setSuccessMessage(
      `Team "${team.name}" (#${team.id}) created successfully.`,
    )
    void loadDirectoryData('refresh')
  }

  function handleUserCreated(user: AdminUserRecord) {
    setShowCreateUser(false)
    setActiveTab('users')
    setSuccessMessage(
      `User "@${user.username}" (${user.role}) created successfully.`,
    )
    void loadDirectoryData('refresh')
  }

  function handleUserUpdated(user: AdminUserRecord) {
    setUsers((prev) =>
      prev.map((item) =>
        item.id === user.id ? user : item,
      ),
    )
    setEditTarget(null)
    setStatusTarget(null)
    setSuccessMessage(
      `User "@${user.username}" updated successfully.`,
    )
    void loadDirectoryData('refresh')
  }

  return (
    <div className="user-page admin-page users-page">
      <header className="user-page-heading">
        <span className="user-page-eyebrow">
          ADMIN WORKSPACE
        </span>

        <h1>Teams & Users Management</h1>

        <p>
          Create workspace teams, add user accounts,
          and assign ADMIN or TEAM_MEMBER roles.
        </p>
      </header>

      <section
        className="users-panel"
        aria-label="Teams and users management"
      >
        <div className="users-toolbar">
          <div
            className="users-tabs"
            role="tablist"
            aria-label="Management sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'teams'}
              className={
                'users-tab-button' +
                (activeTab === 'teams'
                  ? ' is-active'
                  : '')
              }
              onClick={() => setActiveTab('teams')}
            >
              <Building2
                size={16}
                aria-hidden="true"
              />
              Teams ({teams.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'users'}
              className={
                'users-tab-button' +
                (activeTab === 'users'
                  ? ' is-active'
                  : '')
              }
              onClick={() => setActiveTab('users')}
            >
              <UsersRound
                size={16}
                aria-hidden="true"
              />
              Users ({users.length})
            </button>
          </div>

          <div className="users-toolbar-actions">
            <button
              type="button"
              className="users-secondary-button"
              onClick={() =>
                void loadDirectoryData(
                  teams.length > 0 || users.length > 0
                    ? 'refresh'
                    : 'initial',
                )
              }
              disabled={isLoading || isRefreshing}
            >
              <RefreshCw
                size={16}
                className={
                  isRefreshing
                    ? 'users-spin'
                    : undefined
                }
                aria-hidden="true"
              />
              {isRefreshing
                ? 'Refreshing...'
                : 'Refresh'}
            </button>

            <button
              type="button"
              className="users-secondary-button"
              onClick={() => {
                setSuccessMessage(null)
                setShowCreateTeam(true)
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Create Team
            </button>

            <button
              type="button"
              className="users-primary-button"
              onClick={() => {
                setSuccessMessage(null)
                setShowCreateUser(true)
              }}
            >
              <UserPlus
                size={16}
                aria-hidden="true"
              />
              Add User
            </button>
          </div>
        </div>

        {successMessage && (
          <div
            className="users-alert is-success"
            role="status"
          >
            <CheckCircle2
              size={18}
              aria-hidden="true"
            />
            <span>{successMessage}</span>
          </div>
        )}

        {isLoading ? (
          <div
            className="users-state-box"
            role="status"
          >
            <LoaderCircle
              size={34}
              className="users-spin"
              aria-hidden="true"
            />
            <h2>Loading teams and users...</h2>
            <p>
              Retrieving authorized workspace
              records.
            </p>
          </div>
        ) : errorMessage ? (
          <div
            className="users-state-box is-error"
            role="alert"
          >
            <AlertCircle
              size={34}
              aria-hidden="true"
            />
            <h2>Unable to load records</h2>
            <p>{errorMessage}</p>
            <button
              type="button"
              className="users-primary-button"
              onClick={() =>
                void loadDirectoryData('initial')
              }
            >
              <RefreshCw
                size={16}
                aria-hidden="true"
              />
              Retry
            </button>
          </div>
        ) : activeTab === 'teams' ? (
          teams.length === 0 ? (
            <div className="users-state-box">
              <Building2
                size={34}
                aria-hidden="true"
              />
              <h2>No teams found</h2>
              <p>
                Create your first team to begin
                assigning team members.
              </p>
              <button
                type="button"
                className="users-primary-button"
                onClick={() => setShowCreateTeam(true)}
              >
                <Plus size={16} aria-hidden="true" />
                Create Team
              </button>
            </div>
          ) : (
            <div className="users-table-wrapper">
              <table className="users-table">
                <thead>
                  <tr>
                    <th>Team ID</th>
                    <th>Team Name</th>
                    <th>Description</th>
                    <th>Members</th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map((team) => (
                    <tr key={team.id}>
                      <td className="users-id-cell">
                        #{team.id}
                      </td>
                      <td>
                        <strong>{team.name}</strong>
                      </td>
                      <td className="users-muted-cell">
                        {team.description || '—'}
                      </td>
                      <td>{team.member_count ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : users.length === 0 ? (
          <div className="users-state-box">
            <UsersRound
              size={34}
              aria-hidden="true"
            />
            <h2>No users found</h2>
            <p>
              Add an ADMIN or TEAM_MEMBER account to
              get started.
            </p>
            <button
              type="button"
              className="users-primary-button"
              onClick={() => setShowCreateUser(true)}
            >
              <UserPlus
                size={16}
                aria-hidden="true"
              />
              Add User
            </button>
          </div>
        ) : (
          <div className="users-table-wrapper">
            <table className="users-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Assigned Team</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((record) => {
                  const isActive =
                    record.is_active !== false
                  const isSelf =
                    currentUser?.id === record.id

                  return (
                    <tr key={record.id}>
                      <td className="users-id-cell">
                        #{record.id}
                      </td>
                      <td>
                        <strong>
                          {getFullName(record)}
                        </strong>
                      </td>
                      <td>@{record.username}</td>
                      <td>{record.email}</td>
                      <td>
                        {record.team_name ??
                          'No team assigned'}
                      </td>
                      <td>
                        {record.role === 'ADMIN' ? (
                          <span className="users-role-badge is-admin">
                            <ShieldCheck
                              size={13}
                              aria-hidden="true"
                            />
                            ADMIN
                          </span>
                        ) : (
                          <span className="users-role-badge is-member">
                            TEAM_MEMBER
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            'users-status-badge ' +
                            (isActive
                              ? 'is-active'
                              : 'is-inactive')
                          }
                        >
                          {isActive
                            ? 'Active'
                            : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="users-row-actions">
                          <button
                            type="button"
                            className="users-row-btn"
                            onClick={() => {
                              setSuccessMessage(null)
                              setEditTarget(record)
                            }}
                          >
                            <Pencil
                              size={14}
                              aria-hidden="true"
                            />
                            Edit
                          </button>

                          {isActive ? (
                            <button
                              type="button"
                              className="users-row-btn is-danger"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? 'You cannot deactivate your own account'
                                  : undefined
                              }
                              onClick={() => {
                                setSuccessMessage(
                                  null,
                                )
                                setStatusTarget(
                                  record,
                                )
                              }}
                            >
                              <UserX
                                size={14}
                                aria-hidden="true"
                              />
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="users-row-btn is-activate"
                              onClick={() => {
                                setSuccessMessage(
                                  null,
                                )
                                setStatusTarget(
                                  record,
                                )
                              }}
                            >
                              <UserCheck
                                size={14}
                                aria-hidden="true"
                              />
                              Activate
                            </button>
                          )}

                          <button
                            type="button"
                            className="users-row-btn is-danger"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'You cannot delete your own account'
                                : 'Permanently delete user'
                            }
                            onClick={() => {
                              setSuccessMessage(null)
                              setDeleteTarget(record)
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showCreateTeam && (
        <CreateTeamDialog
          onClose={() => setShowCreateTeam(false)}
          onCreated={handleTeamCreated}
        />
      )}

      {showCreateUser && (
        <CreateUserDialog
          teams={teams}
          onClose={() => setShowCreateUser(false)}
          onCreated={handleUserCreated}
        />
      )}

      {editTarget && (
        <EditUserDialog
          user={editTarget}
          teams={teams}
          isSelf={currentUser?.id === editTarget.id}
          onClose={() => setEditTarget(null)}
          onUpdated={handleUserUpdated}
        />
      )}

      {statusTarget && (
        <ToggleUserStatusDialog
          user={statusTarget}
          onClose={() => setStatusTarget(null)}
          onUpdated={handleUserUpdated}
        />
      )}

      {deleteTarget && (
        <DeleteUserDialog
          user={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={(deletedId, msg) => {
            setUsers((prev) => prev.filter((item) => item.id !== deletedId))
            setDeleteTarget(null)
            setSuccessMessage(msg)
          }}
        />
      )}
    </div>
  )
}
