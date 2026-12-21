import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  Lock,
  Save,
  ShieldCheck,
} from 'lucide-react'

import {
  getMeetingNoteErrorMessage,
  meetingNotesApi,
  parseMeetingNoteConflict,
} from '../../api/meetingNotes'
import type {
  MeetingNote,
  MeetingNoteEligibility,
} from '../../types/meetingNote'

import '../../styles/meeting-notes.css'

const AUTOSAVE_DELAY_MS = 1000
const DEFAULT_MAX_LENGTH = 10000

const dhakaTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

function formatDhakaTime(iso: string | null): string {
  if (!iso) return ''
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return ''
  return dhakaTimeFormatter.format(new Date(ms))
}

type SaveUiState =
  | 'loading'
  | 'idle'
  | 'unsaved'
  | 'saving'
  | 'saved'
  | 'error'
  | 'denied'
  | 'conflict'
  | 'readonly'

interface MeetingNotesEditorProps {
  bookingId: number
  meetingTitle?: string
  compact?: boolean
}

export function MeetingNotesEditor({
  bookingId,
  meetingTitle,
  compact = false,
}: MeetingNotesEditorProps) {
  const [draftContent, setDraftContent] = useState('')
  const [savedContent, setSavedContent] = useState('')
  const [savedRevision, setSavedRevision] = useState(0)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const [eligibility, setEligibility] =
    useState<MeetingNoteEligibility | null>(null)
  const [saveState, setSaveState] = useState<SaveUiState>('loading')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)
  const [serverConflictNote, setServerConflictNote] =
    useState<MeetingNote | null>(null)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)
  const [conflictLoadState, setConflictLoadState] = useState<
    'idle' | 'loading' | 'loaded' | 'error'
  >('idle')
  const [conflictLoadError, setConflictLoadError] = useState<string | null>(null)

  const draftRef = useRef('')
  const savedContentRef = useRef('')
  const savedRevisionRef = useRef(0)
  const eligibilityRef = useRef<MeetingNoteEligibility | null>(null)
  const inFlightRef = useRef(false)
  const pendingSaveRef = useRef(false)
  const hasConflictRef = useRef(false)
  const debounceTimerRef = useRef<number | null>(null)
  const activeAbortRef = useRef<AbortController | null>(null)
  const isMountedRef = useRef(true)
  const executeSaveRef = useRef<
    ((opts?: { forceContent?: string; forceRevision?: number }) => Promise<void>) | null
  >(null)

  const maxLen = eligibility?.max_content_length ?? DEFAULT_MAX_LENGTH
  const isOverLimit = draftContent.length > maxLen
  const canEdit = Boolean(eligibility?.can_edit) && !accessDenied

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [])

  const clearNoteState = useCallback(() => {
    clearDebounce()
    draftRef.current = ''
    savedContentRef.current = ''
    savedRevisionRef.current = 0
    eligibilityRef.current = null
    hasConflictRef.current = false
    pendingSaveRef.current = false
    setDraftContent('')
    setSavedContent('')
    setSavedRevision(0)
    setLastSavedAt(null)
    setEligibility(null)
    setServerConflictNote(null)
    setConflictMessage(null)
    setConflictLoadState('idle')
    setConflictLoadError(null)
  }, [clearDebounce])

  const loadLatestConflictNote = useCallback(async () => {
    setConflictLoadState('loading')
    setConflictLoadError(null)
    setServerConflictNote(null)
    try {
      const latest = await meetingNotesApi.getMyNote(bookingId)
      if (!isMountedRef.current) return
      eligibilityRef.current = latest.eligibility
      setEligibility(latest.eligibility)
      if (
        !latest.note ||
        !Number.isInteger(latest.note.revision) ||
        latest.note.revision <= 0
      ) {
        setConflictLoadState('error')
        setConflictLoadError(
          'Unable to verify the latest server revision. Please retry before overwriting.',
        )
        return
      }
      setServerConflictNote(latest.note)
      setConflictLoadState('loaded')
    } catch (err: unknown) {
      if (!isMountedRef.current) return
      const isForbidden =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        (err as { response?: { status?: number } }).response?.status === 403
      if (isForbidden) {
        clearNoteState()
        setAccessDenied(true)
        setErrorMessage(
          getMeetingNoteErrorMessage(
            err,
            'You do not have permission to access notes for this booking.',
          ),
        )
        setSaveState('denied')
        return
      }
      setConflictLoadState('error')
      setConflictLoadError(
        getMeetingNoteErrorMessage(
          err,
          'Unable to load the latest server version. Your local draft is preserved.',
        ),
      )
    }
  }, [bookingId, clearNoteState])

  const applyServerSnapshot = useCallback(
    (note: MeetingNote | null, nextElig: MeetingNoteEligibility) => {
      const nextContent = note?.content ?? ''
      const nextRev = note?.revision ?? 0
      draftRef.current = nextContent
      savedContentRef.current = nextContent
      savedRevisionRef.current = nextRev
      eligibilityRef.current = nextElig
      hasConflictRef.current = false
      pendingSaveRef.current = false
      setDraftContent(nextContent)
      setSavedContent(nextContent)
      setSavedRevision(nextRev)
      setLastSavedAt(note?.updated_at ?? null)
      setEligibility(nextElig)
      setServerConflictNote(null)
      setConflictMessage(null)
      setConflictLoadState('idle')
      setConflictLoadError(null)
      setErrorMessage(null)
      setSaveState(nextElig.can_edit ? (note ? 'saved' : 'idle') : 'readonly')
    },
    [],
  )

  const executeSave = useCallback(
    async (opts?: { forceContent?: string; forceRevision?: number }) => {
      clearDebounce()
      const contentToSend = opts?.forceContent ?? draftRef.current
      const revToSend = opts?.forceRevision ?? savedRevisionRef.current

      if (accessDenied) return
      if (!eligibilityRef.current?.can_edit) return
      if (hasConflictRef.current && opts?.forceRevision === undefined) return
      if (contentToSend.length > (eligibilityRef.current?.max_content_length ?? DEFAULT_MAX_LENGTH)) {
        setSaveState('error')
        setErrorMessage(
          `Meeting note cannot exceed ${eligibilityRef.current?.max_content_length ?? DEFAULT_MAX_LENGTH} characters.`,
        )
        return
      }
      if (
        opts?.forceRevision === undefined &&
        contentToSend === savedContentRef.current
      ) {
        return
      }
      if (inFlightRef.current) {
        pendingSaveRef.current = true
        return
      }

      inFlightRef.current = true
      pendingSaveRef.current = false
      setSaveState('saving')
      setErrorMessage(null)

      const controller = new AbortController()
      activeAbortRef.current = controller

      try {
        const res = await meetingNotesApi.saveMyNote(
          bookingId,
          { content: contentToSend, expected_revision: revToSend },
          controller.signal,
        )
        if (!isMountedRef.current || controller.signal.aborted) return

        const savedNote = res.note
        if (savedNote) {
          savedContentRef.current = savedNote.content
          savedRevisionRef.current = savedNote.revision
          setSavedContent(savedNote.content)
          setSavedRevision(savedNote.revision)
          setLastSavedAt(savedNote.updated_at)
        }
        eligibilityRef.current = res.eligibility
        setEligibility(res.eligibility)
        hasConflictRef.current = false
        setServerConflictNote(null)
        setConflictMessage(null)
        setConflictLoadState('idle')
        setConflictLoadError(null)

        if (!res.eligibility.can_edit) {
          pendingSaveRef.current = false
          setSaveState('readonly')
        } else if (draftRef.current !== savedContentRef.current) {
          setSaveState('unsaved')
          pendingSaveRef.current = true
        } else {
          setSaveState('saved')
        }
      } catch (err) {
        if (!isMountedRef.current || controller.signal.aborted) return
        const conflict = parseMeetingNoteConflict(err)
        if (conflict?.kind === 'REVISION_CONFLICT') {
          hasConflictRef.current = true
          pendingSaveRef.current = false
          setSaveState('conflict')
          setConflictMessage(conflict.message)
          await loadLatestConflictNote()
        } else if (conflict?.kind === 'ELIGIBILITY_CONFLICT') {
          pendingSaveRef.current = false
          if (conflict.eligibility) {
            eligibilityRef.current = conflict.eligibility
            setEligibility(conflict.eligibility)
          }
          setErrorMessage(conflict.message)
          setSaveState('readonly')
        } else if (
          typeof err === 'object' &&
          err !== null &&
          'response' in err &&
          (err as { response?: { status?: number } }).response?.status === 403
        ) {
          clearNoteState()
          setAccessDenied(true)
          setErrorMessage(getMeetingNoteErrorMessage(err))
          setSaveState('denied')
        } else {
          pendingSaveRef.current = false
          setErrorMessage(getMeetingNoteErrorMessage(err))
          setSaveState('error')
        }
      } finally {
        inFlightRef.current = false
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null
        }
        if (
          isMountedRef.current &&
          pendingSaveRef.current &&
          !hasConflictRef.current &&
          eligibilityRef.current?.can_edit
        ) {
          pendingSaveRef.current = false
          void executeSaveRef.current?.()
        }
      }
    },
    [bookingId, accessDenied, clearDebounce, clearNoteState, loadLatestConflictNote],
  )

  useEffect(() => {
    executeSaveRef.current = executeSave
  }, [executeSave])

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller

    void meetingNotesApi
      .getMyNote(bookingId, controller.signal)
      .then((res) => {
        if (!isMountedRef.current || controller.signal.aborted) return
        applyServerSnapshot(res.note, res.eligibility)
      })
      .catch((err: unknown) => {
        if (!isMountedRef.current || controller.signal.aborted) return
        const msg = getMeetingNoteErrorMessage(
          err,
          'Unable to load meeting notes.',
        )
        const isForbidden =
          typeof err === 'object' &&
          err !== null &&
          'response' in err &&
          (err as { response?: { status?: number } }).response?.status === 403
        if (isForbidden) {
          clearNoteState()
          setAccessDenied(true)
          setErrorMessage(msg)
          setSaveState('denied')
        } else {
          setAccessDenied(false)
          setErrorMessage(msg)
          setSaveState('error')
        }
      })

    return () => {
      isMountedRef.current = false
      clearDebounce()
      controller.abort()
      activeAbortRef.current?.abort()
    }
  }, [bookingId, applyServerSnapshot, clearDebounce, clearNoteState])

  // Refresh authoritative eligibility on window focus / visibility without overwriting unsaved drafts
  useEffect(() => {
    const refreshEligibilityOnly = () => {
      if (document.visibilityState !== 'visible') return
      if (inFlightRef.current || accessDenied) return
      void meetingNotesApi
        .getMyNote(bookingId)
        .then((res) => {
          if (!isMountedRef.current) return
          eligibilityRef.current = res.eligibility
          setEligibility(res.eligibility)
          if (!res.eligibility.can_edit) {
            clearDebounce()
            setSaveState('readonly')
          } else if (
            draftRef.current === savedContentRef.current &&
            !hasConflictRef.current
          ) {
            if (res.note && res.note.revision !== savedRevisionRef.current) {
              applyServerSnapshot(res.note, res.eligibility)
            }
          }
        })
        .catch((err: unknown) => {
          if (!isMountedRef.current) return
          const isForbidden =
            typeof err === 'object' &&
            err !== null &&
            'response' in err &&
            (err as { response?: { status?: number } }).response?.status === 403
          if (isForbidden) {
            clearNoteState()
            setAccessDenied(true)
            setErrorMessage(
              getMeetingNoteErrorMessage(
                err,
                'You do not have permission to access notes for this booking.',
              ),
            )
            setSaveState('denied')
          }
        })
    }
    window.addEventListener('focus', refreshEligibilityOnly)
    document.addEventListener('visibilitychange', refreshEligibilityOnly)
    return () => {
      window.removeEventListener('focus', refreshEligibilityOnly)
      document.removeEventListener('visibilitychange', refreshEligibilityOnly)
    }
  }, [bookingId, accessDenied, applyServerSnapshot, clearDebounce, clearNoteState])

  // Protect against accidental reload/close with unsaved edits
  useEffect(() => {
    const hasUnsaved = draftContent !== savedContent && canEdit
    if (!hasUnsaved) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [draftContent, savedContent, canEdit])

  const handleChange = (value: string) => {
    draftRef.current = value
    setDraftContent(value)
    setErrorMessage(null)

    if (!canEdit || hasConflictRef.current) return

    if (value.length > maxLen) {
      clearDebounce()
      setSaveState('error')
      setErrorMessage(
        `Meeting note cannot exceed ${maxLen} characters (${value.length} entered).`,
      )
      return
    }

    if (value === savedContentRef.current) {
      clearDebounce()
      setSaveState(savedRevisionRef.current > 0 ? 'saved' : 'idle')
      return
    }

    setSaveState('unsaved')
    clearDebounce()
    debounceTimerRef.current = window.setTimeout(() => {
      void executeSave()
    }, AUTOSAVE_DELAY_MS)
  }

  const handleUseServerVersion = () => {
    if (conflictLoadState !== 'loaded' || !serverConflictNote || !eligibility) {
      return
    }
    applyServerSnapshot(serverConflictNote, eligibility)
  }

  const handleOverwriteWithLocal = () => {
    if (conflictLoadState !== 'loaded' || !serverConflictNote) {
      return
    }
    const latestRev = serverConflictNote.revision
    hasConflictRef.current = false
    setServerConflictNote(null)
    setConflictMessage(null)
    setConflictLoadState('idle')
    setConflictLoadError(null)
    void executeSave({
      forceContent: draftRef.current,
      forceRevision: latestRev,
    })
  }

  const renderStatusPill = () => {
    switch (saveState) {
      case 'loading':
        return (
          <span className="mn-status-pill is-loading" role="status">
            <LoaderCircle size={13} className="mn-spin" aria-hidden="true" />
            Loading...
          </span>
        )
      case 'saving':
        return (
          <span className="mn-status-pill is-saving" role="status">
            <LoaderCircle size={13} className="mn-spin" aria-hidden="true" />
            Saving...
          </span>
        )
      case 'saved':
        return (
          <span className="mn-status-pill is-saved" role="status">
            <CheckCircle2 size={13} aria-hidden="true" />
            Saved{lastSavedAt ? ` · ${formatDhakaTime(lastSavedAt)}` : ''}
          </span>
        )
      case 'unsaved':
        return (
          <span className="mn-status-pill is-unsaved" role="status">
            Unsaved changes
          </span>
        )
      case 'conflict':
        return (
          <span className="mn-status-pill is-conflict" role="alert">
            <AlertCircle size={13} aria-hidden="true" />
            Conflict detected
          </span>
        )
      case 'denied':
        return (
          <span className="mn-status-pill is-error" role="alert">
            <Lock size={13} aria-hidden="true" />
            Access denied
          </span>
        )
      case 'error':
        return (
          <span className="mn-status-pill is-error" role="alert">
            <AlertCircle size={13} aria-hidden="true" />
            Save failed
          </span>
        )
      case 'readonly':
        return (
          <span className="mn-status-pill is-readonly" role="status">
            <Lock size={13} aria-hidden="true" />
            Read-only
          </span>
        )
      default:
        return null
    }
  }

  return (
    <section
      className={`mn-card ${compact ? 'mn-card--compact' : ''}`}
      aria-label="My Meeting Notes"
    >
      <div className="mn-header">
        <div>
          <span className="mn-eyebrow">
            <FileText size={14} aria-hidden="true" />
            My Meeting Notes
          </span>
          <h3 className="mn-title">
            {meetingTitle ? meetingTitle : `Booking #${bookingId}`}
          </h3>
        </div>
        {renderStatusPill()}
      </div>

      <div className="mn-disclosure">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          Your note is private from other team members during editing. Saved
          meeting notes can be reviewed by authorized administrators and
          included in future AI meeting summaries.
        </span>
      </div>

      {eligibility?.phase === 'GRACE_PERIOD' && eligibility.edit_window_ends_at && (
        <div className="mn-banner is-info" role="status">
          <span>
            Meeting completed. You can still edit your note until{' '}
            <strong>{formatDhakaTime(eligibility.edit_window_ends_at)}</strong>{' '}
            (Asia/Dhaka) ({eligibility.grace_minutes}-minute grace period).
          </span>
        </div>
      )}

      {eligibility && !eligibility.can_edit && eligibility.blocked_reason && (
        <div className="mn-banner is-info" role="status">
          <span>{eligibility.blocked_reason}</span>
        </div>
      )}

      {errorMessage && saveState !== 'conflict' && (
        <div className="mn-banner is-error" role="alert">
          <span>{errorMessage}</span>
          {!accessDenied && canEdit && !isOverLimit && (
            <button
              type="button"
              className="mn-btn mn-btn--secondary"
              onClick={() => void executeSave()}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {saveState === 'conflict' && (
        <div className="mn-conflict-panel" role="alert">
          <strong>
            {conflictMessage ||
              'This note was updated in another session. Review both versions before saving.'}
          </strong>
          <div className="mn-conflict-grid">
            <div className="mn-conflict-box">
              <h4>Your Unsaved Version</h4>
              <pre className="mn-conflict-pre">
                {draftContent || '(empty)'}
              </pre>
            </div>
            <div className="mn-conflict-box">
              <h4>
                Latest Server Version
                {conflictLoadState === 'loaded' && serverConflictNote
                  ? ` (rev ${serverConflictNote.revision})`
                  : ''}
              </h4>
              <pre className="mn-conflict-pre">
                {conflictLoadState === 'loading'
                  ? 'Loading latest server version...'
                  : conflictLoadState === 'error'
                    ? conflictLoadError ||
                      'Unable to load the latest server version.'
                    : serverConflictNote?.content || '(empty)'}
              </pre>
            </div>
          </div>
          <div className="mn-actions">
            {conflictLoadState === 'error' && (
              <button
                type="button"
                className="mn-btn mn-btn--secondary"
                onClick={() => void loadLatestConflictNote()}
              >
                Retry Loading Server Version
              </button>
            )}
            <button
              type="button"
              className="mn-btn mn-btn--secondary"
              disabled={conflictLoadState !== 'loaded' || !serverConflictNote}
              onClick={handleUseServerVersion}
            >
              Use Server Version
            </button>
            <button
              type="button"
              className="mn-btn mn-btn--primary"
              disabled={conflictLoadState !== 'loaded' || !serverConflictNote}
              onClick={handleOverwriteWithLocal}
            >
              Overwrite with My Version
            </button>
          </div>
        </div>
      )}

      {!accessDenied && (
        <>
          <textarea
            id={`meeting-notes-textarea-${bookingId}`}
            aria-label="Meeting notes editor"
            className={`mn-textarea ${isOverLimit ? 'has-error' : ''}`}
            placeholder={
              canEdit
                ? 'Type your meeting notes in Bengali or English (autosaves after 1s)...'
                : saveState === 'loading'
                  ? 'Loading meeting notes...'
                  : !eligibility
                    ? 'Unable to load meeting notes.'
                    : 'No notes were saved for this meeting.'
            }
            value={draftContent}
            readOnly={!canEdit || saveState === 'loading'}
            onChange={(e) => handleChange(e.target.value)}
          />

          <div className="mn-meta-row">
            <span className={`mn-char-count ${isOverLimit ? 'is-over' : ''}`}>
              {draftContent.length} / {maxLen} characters
              {savedRevision > 0 ? ` · rev ${savedRevision}` : ''}
            </span>

            {canEdit && saveState !== 'conflict' && (
              <div className="mn-actions">
                {savedContent.length > 0 && draftContent.length > 0 && (
                  <button
                    type="button"
                    className="mn-btn mn-btn--secondary"
                    disabled={saveState === 'saving' || saveState === 'loading'}
                    onClick={() => handleChange('')}
                  >
                    Clear Note
                  </button>
                )}
                <button
                  type="button"
                  className="mn-btn mn-btn--primary"
                  disabled={
                    saveState === 'saving' ||
                    saveState === 'loading' ||
                    isOverLimit ||
                    draftContent === savedContent
                  }
                  onClick={() => void executeSave()}
                >
                  <Save size={15} aria-hidden="true" />
                  Save Notes
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}
