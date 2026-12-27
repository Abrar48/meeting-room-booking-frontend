import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  LoaderCircle,
  Lock,
  RefreshCw,
  Replace,
  ScanText,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'

import {
  handwrittenNotesApi,
  parseHandwrittenError,
} from '../../api/handwrittenNotes'
import type {
  HandwrittenNote,
  HandwrittenNoteLimits,
} from '../../types/handwrittenNote'
import type { MeetingNoteEligibility } from '../../types/meetingNote'
import { HandwrittenPrivateImage } from '../shared/HandwrittenPrivateImage'

import '../../styles/handwritten-notes.css'

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png'])
const ALLOWED_EXTENSIONS = /\.(jpe?g|png)$/i
const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const DEFAULT_MAX_PAGES = 3

function formatOcrBadge(status: HandwrittenNote['ocr_status']): {
  label: string
  className: string
} {
  switch (status) {
    case 'PROCESSING':
      return { label: 'OCR Processing', className: 'is-ocr-processing' }
    case 'COMPLETED':
      return { label: 'OCR Completed', className: 'is-ocr-completed' }
    case 'FAILED':
      return { label: 'OCR Failed', className: 'is-ocr-failed' }
    default:
      return { label: 'OCR Not Run', className: 'is-ocr-not-requested' }
  }
}

interface PageCardState {
  draftText: string
  isDirty: boolean
  isSaving: boolean
  isRunningOcr: boolean
  isReplacing: boolean
  isDeleting: boolean
  confirmingDelete: boolean
  saveError: string | null
  saveSuccess: string | null
  ocrError: string | null
  actionError: string | null
  conflictMessage: string | null
  conflictCurrentRevision: number | null
}

function makeInitialCardState(note: HandwrittenNote): PageCardState {
  return {
    draftText: note.reviewed_text,
    isDirty: false,
    isSaving: false,
    isRunningOcr: false,
    isReplacing: false,
    isDeleting: false,
    confirmingDelete: false,
    saveError: null,
    saveSuccess: null,
    ocrError: null,
    actionError: null,
    conflictMessage: null,
    conflictCurrentRevision: null,
  }
}

interface HandwrittenNotesSectionProps {
  bookingId: number
}

export function HandwrittenNotesSection({
  bookingId,
}: HandwrittenNotesSectionProps) {
  const [notes, setNotes] = useState<HandwrittenNote[]>([])
  const [eligibility, setEligibility] = useState<MeetingNoteEligibility | null>(
    null,
  )
  const [limits, setLimits] = useState<HandwrittenNoteLimits | null>(null)
  const [cardStates, setCardStates] = useState<Record<number, PageCardState>>({})

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)

  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const replaceInputRefs = useRef<Record<number, HTMLInputElement | null>>({})
  const activeAbortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)
  const isMountedRef = useRef(true)

  const handleAccessDenied = useCallback(() => {
    activeAbortRef.current?.abort()
    setAccessDenied(true)
    setNotes([])
    setCardStates({})
    setEligibility(null)
    setLoadError('Access denied. You do not have permission to view these handwritten notes.')
  }, [])

  const fetchNotes = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      activeAbortRef.current?.abort()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq

      if (mode === 'initial') {
        setIsLoading(true)
      } else {
        setIsRefreshing(true)
      }
      setLoadError(null)

      try {
        const data = await handwrittenNotesApi.listMemberNotes(
          bookingId,
          controller.signal,
        )
        if (!isMountedRef.current || requestSeqRef.current !== seq) return

        setAccessDenied(false)
        setNotes(data.notes)
        setEligibility(data.eligibility)
        setLimits(data.limits)
        setCardStates((prev) => {
          const next: Record<number, PageCardState> = {}
          for (const note of data.notes) {
            const existing = prev[note.id]
            next[note.id] =
              existing && existing.isDirty
                ? existing
                : makeInitialCardState(note)
          }
          return next
        })
      } catch (err) {
        if (
          !isMountedRef.current ||
          requestSeqRef.current !== seq ||
          controller.signal.aborted
        ) {
          return
        }
        const info = parseHandwrittenError(
          err,
          'Unable to load handwritten meeting notes.',
        )
        if (info.status === 401 || info.status === 403) {
          handleAccessDenied()
        } else {
          setLoadError(info.message)
        }
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [bookingId, handleAccessDenied],
  )

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    handwrittenNotesApi
      .listMemberNotes(bookingId, controller.signal)
      .then((data) => {
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setNotes(data.notes)
        setEligibility(data.eligibility)
        setLimits(data.limits)
        setCardStates((prev) => {
          const next: Record<number, PageCardState> = {}
          for (const note of data.notes) {
            const existing = prev[note.id]
            next[note.id] =
              existing && existing.isDirty
                ? existing
                : makeInitialCardState(note)
          }
          return next
        })
      })
      .catch((err) => {
        if (
          !isMountedRef.current ||
          requestSeqRef.current !== seq ||
          controller.signal.aborted
        ) {
          return
        }
        const info = parseHandwrittenError(
          err,
          'Unable to load handwritten meeting notes.',
        )
        if (info.status === 401 || info.status === 403) {
          handleAccessDenied()
        } else {
          setLoadError(info.message)
        }
      })
      .finally(() => {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      })

    return () => {
      isMountedRef.current = false
      controller.abort()
    }
  }, [bookingId, handleAccessDenied])

  const patchCard = useCallback(
    (noteId: number, patch: Partial<PageCardState>, fallbackNote?: HandwrittenNote) => {
      setCardStates((prev) => {
        const current =
          prev[noteId] ??
          (fallbackNote
            ? makeInitialCardState(fallbackNote)
            : {
                draftText: '',
                isDirty: false,
                isSaving: false,
                isRunningOcr: false,
                isReplacing: false,
                isDeleting: false,
                confirmingDelete: false,
                saveError: null,
                saveSuccess: null,
                ocrError: null,
                actionError: null,
                conflictMessage: null,
                conflictCurrentRevision: null,
              })
        return {
          ...prev,
          [noteId]: { ...current, ...patch },
        }
      })
    },
    [],
  )

  const maxUploadBytes = limits?.max_upload_bytes ?? DEFAULT_MAX_UPLOAD_BYTES
  const maxPages = limits?.max_pages_per_member ?? DEFAULT_MAX_PAGES
  const maxReviewedLength =
    limits?.max_reviewed_text_length ?? eligibility?.max_content_length ?? 10000
  const canEdit = Boolean(eligibility?.can_edit)
  const canUploadMore = canEdit && notes.length < maxPages

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || isUploading || !canUploadMore) return

    setUploadError(null)
    setUploadSuccess(null)

    const validMime = ALLOWED_MIME_TYPES.has(file.type)
    const validExt = ALLOWED_EXTENSIONS.test(file.name)
    if (!validMime && !validExt) {
      setUploadError(
        'Unsupported file type. Please upload a JPEG or PNG photo of your handwritten notes.',
      )
      return
    }
    if (file.type && !validMime) {
      setUploadError(
        'Unsupported file type. Please upload a JPEG or PNG photo of your handwritten notes.',
      )
      return
    }
    if (file.size <= 0) {
      setUploadError('The selected file is empty.')
      return
    }
    if (file.size > maxUploadBytes) {
      const maxMb = (maxUploadBytes / (1024 * 1024)).toFixed(0)
      setUploadError(
        `File exceeds the maximum upload size of ${maxMb} MB. Please choose a smaller image.`,
      )
      return
    }

    setIsUploading(true)
    try {
      const res = await handwrittenNotesApi.uploadMemberNote(bookingId, file)
      if (!isMountedRef.current) return
      setNotes((prev) =>
        [...prev, res.note].sort((a, b) => a.page_number - b.page_number),
      )
      setEligibility(res.eligibility)
      setCardStates((prev) => ({
        ...prev,
        [res.note.id]: makeInitialCardState(res.note),
      }))
      setUploadSuccess(
        `Page ${res.note.page_number} uploaded. Compare carefully before confirming any text.`,
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'Unable to upload handwritten note.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) {
        setEligibility(info.eligibility)
      }
      setUploadError(info.message)
    } finally {
      if (isMountedRef.current) {
        setIsUploading(false)
      }
    }
  }

  const handleRunOcr = async (note: HandwrittenNote) => {
    if (!canEdit || note.ocr_status === 'PROCESSING') return
    patchCard(note.id, { isRunningOcr: true, ocrError: null, saveSuccess: null }, note)
    try {
      const res = await handwrittenNotesApi.runMemberOcr(bookingId, note.id)
      if (!isMountedRef.current) return
      // Never overwrite local draftText or reviewed_text on OCR completion.
      setNotes((prev) => prev.map((item) => (item.id === res.note.id ? res.note : item)))
      setEligibility(res.eligibility)
      patchCard(note.id, { isRunningOcr: false, ocrError: null }, res.note)
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'OCR extraction failed.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) {
        setEligibility(info.eligibility)
      }
      const message =
        info.errorCode === 'OCR_DISABLED' || info.status === 503
          ? `${info.message} Manual transcription is always available below.`
          : `${info.message} You can transcribe or edit manually below.`
      patchCard(note.id, { isRunningOcr: false, ocrError: message }, note)
      // Refresh metadata to reflect durable FAILED status if server updated it.
      void fetchNotes('refresh')
    }
  }

  const handleCopyDraftToEditor = (note: HandwrittenNote) => {
    if (!canEdit || !note.ocr_draft_text) return
    const current = cardStates[note.id] ?? makeInitialCardState(note)
    if (current.draftText.trim().length > 0) {
      const confirmed = window.confirm(
        'Your review editor already contains text. Replace it with the unverified AI OCR draft? You must still review and confirm it.',
      )
      if (!confirmed) return
    }
    patchCard(
      note.id,
      {
        draftText: note.ocr_draft_text,
        isDirty: true,
        saveError: null,
        saveSuccess: null,
      },
      note,
    )
  }

  const handleSaveReview = async (note: HandwrittenNote, confirm: boolean) => {
    if (!canEdit) return
    const current = cardStates[note.id] ?? makeInitialCardState(note)
    const text = current.draftText

    if (text.length > maxReviewedLength) {
      patchCard(
        note.id,
        {
          saveError: `Reviewed text cannot exceed ${maxReviewedLength.toLocaleString()} characters.`,
          saveSuccess: null,
        },
        note,
      )
      return
    }
    if (confirm && !text.trim()) {
      patchCard(
        note.id,
        {
          saveError:
            'Please enter non-empty reviewed text before confirming this handwritten note.',
          saveSuccess: null,
        },
        note,
      )
      return
    }

    patchCard(
      note.id,
      {
        isSaving: true,
        saveError: null,
        saveSuccess: null,
        conflictMessage: null,
        conflictCurrentRevision: null,
      },
      note,
    )

    try {
      const res = await handwrittenNotesApi.reviewMemberNote(bookingId, note.id, {
        reviewed_text: text,
        confirm,
        expected_revision: note.revision,
      })
      if (!isMountedRef.current) return
      setNotes((prev) => prev.map((item) => (item.id === res.note.id ? res.note : item)))
      setEligibility(res.eligibility)
      patchCard(
        note.id,
        {
          draftText: res.note.reviewed_text,
          isDirty: false,
          isSaving: false,
          saveError: null,
          saveSuccess: confirm
            ? 'Reviewed text saved and confirmed.'
            : 'Draft saved as unverified.',
          conflictMessage: null,
          conflictCurrentRevision: null,
        },
        res.note,
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'Unable to save handwritten note review.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) {
        setEligibility(info.eligibility)
      }
      if (info.status === 409 && info.currentRevision !== undefined) {
        patchCard(
          note.id,
          {
            isSaving: false,
            conflictMessage: info.message,
            conflictCurrentRevision: info.currentRevision,
            saveError: null,
            saveSuccess: null,
          },
          note,
        )
        return
      }
      patchCard(
        note.id,
        {
          isSaving: false,
          saveError: info.message,
          saveSuccess: null,
        },
        note,
      )
    }
  }

  const handleReloadLatestServerVersion = async (noteId: number) => {
    try {
      const data = await handwrittenNotesApi.listMemberNotes(bookingId)
      if (!isMountedRef.current) return
      setNotes(data.notes)
      setEligibility(data.eligibility)
      setLimits(data.limits)
      const fresh = data.notes.find((item) => item.id === noteId)
      if (fresh) {
        patchCard(noteId, makeInitialCardState(fresh), fresh)
      }
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'Unable to reload latest note version.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      patchCard(noteId, { saveError: info.message })
    }
  }

  const handleReplaceFileChange = async (
    note: HandwrittenNote,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !canEdit || note.ocr_status === 'PROCESSING') return

    const validMime = ALLOWED_MIME_TYPES.has(file.type)
    const validExt = ALLOWED_EXTENSIONS.test(file.name)
    if ((!validMime && !validExt) || (file.type && !validMime)) {
      patchCard(
        note.id,
        {
          actionError:
            'Unsupported file type. Please choose a JPEG or PNG photo to replace this page.',
        },
        note,
      )
      return
    }
    if (file.size <= 0) {
      patchCard(note.id, { actionError: 'The selected file is empty.' }, note)
      return
    }
    if (file.size > maxUploadBytes) {
      const maxMb = (maxUploadBytes / (1024 * 1024)).toFixed(0)
      patchCard(
        note.id,
        {
          actionError: `File exceeds the maximum upload size of ${maxMb} MB. Please choose a smaller image.`,
        },
        note,
      )
      return
    }

    const current = cardStates[note.id] ?? makeInitialCardState(note)
    if (note.ocr_draft_text || note.reviewed_text || current.draftText.trim()) {
      const ok = window.confirm(
        'Replacing this photo will permanently clear its AI OCR draft and reset the reviewed text and confirmation status to UNVERIFIED. Continue?',
      )
      if (!ok) return
    }

    patchCard(
      note.id,
      {
        isReplacing: true,
        actionError: null,
        saveError: null,
        saveSuccess: null,
        ocrError: null,
        confirmingDelete: false,
      },
      note,
    )
    try {
      const res = await handwrittenNotesApi.replaceHandwrittenNoteImage(
        bookingId,
        note.id,
        file,
        note.revision,
      )
      if (!isMountedRef.current) return
      setNotes((prev) => prev.map((item) => (item.id === res.note.id ? res.note : item)))
      setEligibility(res.eligibility)
      patchCard(
        res.note.id,
        {
          ...makeInitialCardState(res.note),
          saveSuccess:
            'Photo replaced. Previous OCR draft and review status were reset to UNVERIFIED.',
        },
        res.note,
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'Unable to replace handwritten note photo.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) {
        setEligibility(info.eligibility)
      }
      if (info.status === 409 && info.currentRevision !== undefined) {
        patchCard(
          note.id,
          {
            isReplacing: false,
            conflictMessage: info.message,
            conflictCurrentRevision: info.currentRevision,
          },
          note,
        )
        return
      }
      patchCard(note.id, { isReplacing: false, actionError: info.message }, note)
    }
  }

  const handleConfirmDelete = async (note: HandwrittenNote) => {
    if (!canEdit || note.ocr_status === 'PROCESSING') return
    patchCard(
      note.id,
      { isDeleting: true, actionError: null, saveError: null, saveSuccess: null },
      note,
    )
    try {
      await handwrittenNotesApi.deleteHandwrittenNote(bookingId, note.id)
      if (!isMountedRef.current) return
      setNotes((prev) => prev.filter((item) => item.id !== note.id))
      setCardStates((prev) => {
        const next = { ...prev }
        delete next[note.id]
        return next
      })
      setUploadSuccess(`Page ${note.page_number} deleted. That page slot is now free.`)
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseHandwrittenError(err, 'Unable to delete handwritten note page.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) {
        setEligibility(info.eligibility)
      }
      patchCard(
        note.id,
        { isDeleting: false, confirmingDelete: false, actionError: info.message },
        note,
      )
    }
  }

  if (accessDenied) {
    return (
      <section className="hw-section" aria-label="Handwritten Meeting Notes">
        <div className="hw-state-box is-error" role="alert">
          <Lock size={24} aria-hidden="true" />
          <p>{loadError || 'Access denied.'}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="hw-section" aria-label="Handwritten Meeting Notes">
      <div className="hw-header">
        <div>
          <span className="hw-eyebrow">
            <Camera size={14} aria-hidden="true" />
            Handwritten Notes
          </span>
          <h2 className="hw-title">Handwritten Meeting Note Photos</h2>
          <p className="hw-subtitle">
            Upload private photos of handwritten pages, run optional AI OCR, and
            human-verify every line before confirming. Handwritten notes are
            currently excluded from automated typed-note summaries.
          </p>
        </div>

        <div className="hw-header-actions">
          <span className="hw-count-badge">
            {notes.length} / {maxPages} pages
          </span>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            disabled={isLoading || isRefreshing}
            onClick={() => void fetchNotes('refresh')}
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? 'hw-spin' : undefined}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="hw-state-box">
          <LoaderCircle size={22} className="hw-spin" aria-hidden="true" />
          <p>Loading handwritten notes...</p>
        </div>
      )}

      {!isLoading && loadError && (
        <div className="hw-state-box is-error" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <p>{loadError}</p>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            onClick={() => void fetchNotes('initial')}
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !loadError && (
        <>
          {eligibility && !canEdit && (
            <div className="hw-banner is-info" role="status">
              <span className="hw-banner-msg">
                <Lock size={15} aria-hidden="true" />
                {eligibility.blocked_reason ||
                  'Editing window is closed. Uploaded handwritten notes are read-only.'}
              </span>
            </div>
          )}

          {canEdit && (
            <div className="hw-upload-box">
              <div className="hw-upload-info">
                <span className="hw-upload-title">
                  {canUploadMore
                    ? 'Upload a handwritten note page'
                    : `Maximum page limit reached (${maxPages}/${maxPages})`}
                </span>
                <span className="hw-upload-meta">
                  Accepted: JPEG or PNG · Max{' '}
                  {(maxUploadBytes / (1024 * 1024)).toFixed(0)} MB per image ·
                  Max {maxPages} pages per booking. OCR never runs automatically.
                </span>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                  className="hw-file-input"
                  id={`hw-upload-input-${bookingId}`}
                  disabled={!canUploadMore || isUploading}
                  onChange={(e) => void handleFileChange(e)}
                />
                <button
                  type="button"
                  className="hw-btn hw-btn--primary"
                  disabled={!canUploadMore || isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploading ? (
                    <LoaderCircle size={14} className="hw-spin" aria-hidden="true" />
                  ) : (
                    <Upload size={14} aria-hidden="true" />
                  )}
                  {isUploading ? 'Uploading...' : 'Upload Photo'}
                </button>
              </div>
            </div>
          )}

          {uploadError && (
            <div className="hw-banner is-error" role="alert">
              <span className="hw-banner-msg">
                <AlertCircle size={15} aria-hidden="true" />
                {uploadError}
              </span>
            </div>
          )}

          {uploadSuccess && (
            <div className="hw-banner is-success" role="status">
              <span className="hw-banner-msg">
                <CheckCircle2 size={15} aria-hidden="true" />
                {uploadSuccess}
              </span>
            </div>
          )}

          {notes.length === 0 ? (
            <div className="hw-state-box">
              <Camera size={24} aria-hidden="true" />
              <p>No handwritten note photos uploaded for this booking yet.</p>
            </div>
          ) : (
            <div className="hw-pages-list">
              {notes.map((note) => {
                const state = cardStates[note.id] ?? makeInitialCardState(note)
                const ocrBadge = formatOcrBadge(
                  state.isRunningOcr ? 'PROCESSING' : note.ocr_status,
                )
                const isConfirmed = note.review_status === 'CONFIRMED'
                const isBusy = state.isReplacing || state.isDeleting
                const canTriggerOcr =
                  canEdit && !state.isRunningOcr && !isBusy && note.ocr_status !== 'PROCESSING'
                const canMutatePhoto =
                  canEdit && !state.isRunningOcr && note.ocr_status !== 'PROCESSING'

                return (
                  <article key={note.id} className="hw-page-card">
                    <div className="hw-page-header">
                      <div className="hw-page-title-group">
                        <span className="hw-page-num">
                          Page {note.page_number}
                        </span>
                        <span className="hw-page-meta">
                          {note.original_filename} · Rev {note.revision}
                        </span>
                      </div>
                      <div className="hw-badges">
                        <span className={`hw-pill ${ocrBadge.className}`}>
                          <ScanText size={12} aria-hidden="true" />
                          {ocrBadge.label}
                        </span>
                        <span
                          className={`hw-pill ${
                            isConfirmed ? 'is-confirmed' : 'is-unverified'
                          }`}
                        >
                          {isConfirmed ? (
                            <CheckCircle2 size={12} aria-hidden="true" />
                          ) : (
                            <AlertTriangle size={12} aria-hidden="true" />
                          )}
                          {note.review_status}
                        </span>
                      </div>
                    </div>

                    {state.actionError && (
                      <div className="hw-banner is-error" role="alert">
                        <span className="hw-banner-msg">
                          <AlertCircle size={14} aria-hidden="true" />
                          {state.actionError}
                        </span>
                      </div>
                    )}

                    {state.confirmingDelete && canMutatePhoto && (
                      <div className="hw-banner is-error" role="alert">
                        <span className="hw-banner-msg">
                          <AlertTriangle size={14} aria-hidden="true" />
                          Permanently delete Page {note.page_number}, its photo, OCR
                          draft, and any reviewed text? This cannot be undone.
                        </span>
                        <div className="hw-actions-group">
                          <button
                            type="button"
                            className="hw-btn hw-btn--secondary"
                            disabled={state.isDeleting}
                            onClick={() =>
                              patchCard(note.id, { confirmingDelete: false }, note)
                            }
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="hw-btn hw-btn--danger"
                            disabled={state.isDeleting}
                            onClick={() => void handleConfirmDelete(note)}
                          >
                            {state.isDeleting ? (
                              <LoaderCircle
                                size={13}
                                className="hw-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2 size={13} aria-hidden="true" />
                            )}
                            {state.isDeleting ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="hw-grid">
                      <HandwrittenPrivateImage
                        mode="member"
                        bookingId={bookingId}
                        noteId={note.id}
                        pageNumber={note.page_number}
                        width={note.width}
                        height={note.height}
                        sizeBytes={note.size_bytes}
                        cacheKey={`${note.revision}:${note.size_bytes}:${note.original_filename}`}
                        onAccessDenied={handleAccessDenied}
                      />

                      <div className="hw-text-column">
                        {/* Optional AI OCR Section */}
                        <div className="hw-subpanel is-ocr">
                          <div className="hw-subpanel-header">
                            <span className="hw-subpanel-label">
                              Unverified AI OCR Draft
                            </span>
                            <div className="hw-actions-group">
                              {canEdit && note.ocr_draft_text && (
                                <button
                                  type="button"
                                  className="hw-btn hw-btn--secondary"
                                  onClick={() => handleCopyDraftToEditor(note)}
                                >
                                  <ClipboardCopy size={13} aria-hidden="true" />
                                  Copy draft to editor
                                </button>
                              )}
                              {canTriggerOcr && (
                                <button
                                  type="button"
                                  className="hw-btn hw-btn--dark"
                                  onClick={() => void handleRunOcr(note)}
                                >
                                  <Sparkles size={13} aria-hidden="true" />
                                  {note.ocr_status === 'FAILED' ||
                                  note.ocr_status === 'COMPLETED'
                                    ? 'Retry OCR'
                                    : 'Run OCR'}
                                </button>
                              )}
                              {state.isRunningOcr && (
                                <span className="hw-pill is-ocr-processing">
                                  <LoaderCircle
                                    size={12}
                                    className="hw-spin"
                                    aria-hidden="true"
                                  />
                                  Extracting...
                                </span>
                              )}
                            </div>
                          </div>

                          {(state.ocrError ||
                            (note.ocr_status === 'FAILED' &&
                              note.ocr_last_error_message)) && (
                            <div className="hw-banner is-error" role="alert">
                              <span className="hw-banner-msg">
                                <AlertCircle size={14} aria-hidden="true" />
                                {state.ocrError ||
                                  `${note.ocr_last_error_message} Manual transcription is always available below.`}
                              </span>
                            </div>
                          )}

                          {note.ocr_draft_text ? (
                            <pre className="hw-readonly-pre">
                              {note.ocr_draft_text}
                            </pre>
                          ) : (
                            <p className="hw-empty-text">
                              No AI OCR draft extracted yet. You can run OCR
                              above or transcribe manually below.
                            </p>
                          )}
                        </div>

                        {/* Human Review & Confirmation Section */}
                        <div
                          className={`hw-subpanel ${
                            isConfirmed ? 'is-confirmed' : ''
                          }`}
                        >
                          <div className="hw-subpanel-header">
                            <span className="hw-subpanel-label">
                              Human-Reviewed Text ({note.review_status})
                            </span>
                            <span className="hw-char-count">
                              {state.draftText.length.toLocaleString()} /{' '}
                              {maxReviewedLength.toLocaleString()} chars
                            </span>
                          </div>

                          {canEdit ? (
                            <>
                              <p className="hw-warning-note">
                                <AlertTriangle size={14} aria-hidden="true" />
                                AI OCR may misread Bengali handwriting, dates, or
                                numbers. Compare carefully with the original photo
                                before confirming.
                              </p>

                              {state.conflictMessage && (
                                <div className="hw-banner is-warning" role="alert">
                                  <span className="hw-banner-msg">
                                    <AlertTriangle size={14} aria-hidden="true" />
                                    {state.conflictMessage} Your local draft is
                                    preserved above.
                                  </span>
                                  <button
                                    type="button"
                                    className="hw-btn hw-btn--secondary"
                                    onClick={() =>
                                      void handleReloadLatestServerVersion(note.id)
                                    }
                                  >
                                    Reload Server Version
                                  </button>
                                </div>
                              )}

                              <textarea
                                className="hw-textarea"
                                aria-label={`Reviewed text for page ${note.page_number}`}
                                value={state.draftText}
                                disabled={state.isSaving}
                                placeholder="Type or paste the verified Bengali/English text from the photo..."
                                onChange={(e) =>
                                  patchCard(
                                    note.id,
                                    {
                                      draftText: e.target.value,
                                      isDirty: true,
                                      saveError: null,
                                      saveSuccess: null,
                                    },
                                    note,
                                  )
                                }
                              />

                              {state.saveError && (
                                <div className="hw-banner is-error" role="alert">
                                  <span className="hw-banner-msg">
                                    <AlertCircle size={14} aria-hidden="true" />
                                    {state.saveError}
                                  </span>
                                </div>
                              )}

                              {state.saveSuccess && (
                                <div className="hw-banner is-success" role="status">
                                  <span className="hw-banner-msg">
                                    <CheckCircle2 size={14} aria-hidden="true" />
                                    {state.saveSuccess}
                                  </span>
                                </div>
                              )}

                              <div className="hw-actions-row">
                                <span className="hw-page-meta">
                                  Editing confirmed text with Save Draft resets
                                  status to UNVERIFIED.
                                </span>
                                <div className="hw-actions-group">
                                  <button
                                    type="button"
                                    className="hw-btn hw-btn--secondary"
                                    disabled={state.isSaving}
                                    onClick={() =>
                                      void handleSaveReview(note, false)
                                    }
                                  >
                                    {state.isSaving && (
                                      <LoaderCircle
                                        size={13}
                                        className="hw-spin"
                                        aria-hidden="true"
                                      />
                                    )}
                                    Save Draft
                                  </button>
                                  <button
                                    type="button"
                                    className="hw-btn hw-btn--primary"
                                    disabled={state.isSaving}
                                    onClick={() =>
                                      void handleSaveReview(note, true)
                                    }
                                  >
                                    <CheckCircle2 size={13} aria-hidden="true" />
                                    Save &amp; Confirm
                                  </button>
                                </div>
                              </div>
                            </>
                          ) : note.reviewed_text ? (
                            <pre className="hw-readonly-pre">
                              {note.reviewed_text}
                            </pre>
                          ) : (
                            <p className="hw-empty-text">
                              No human-reviewed text saved for this page.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {canMutatePhoto && (
                      <div className="hw-page-footer">
                        <input
                          ref={(el) => {
                            replaceInputRefs.current[note.id] = el
                          }}
                          type="file"
                          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                          className="hw-file-input"
                          id={`hw-replace-input-${note.id}`}
                          disabled={isBusy}
                          onChange={(e) => void handleReplaceFileChange(note, e)}
                        />
                        <button
                          type="button"
                          className="hw-btn hw-btn--secondary"
                          disabled={isBusy}
                          onClick={() => replaceInputRefs.current[note.id]?.click()}
                        >
                          {state.isReplacing ? (
                            <LoaderCircle
                              size={13}
                              className="hw-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Replace size={13} aria-hidden="true" />
                          )}
                          {state.isReplacing ? 'Replacing...' : 'Replace Photo'}
                        </button>
                        <button
                          type="button"
                          className="hw-btn hw-btn--danger-outline"
                          disabled={isBusy}
                          onClick={() =>
                            patchCard(
                              note.id,
                              { confirmingDelete: true, actionError: null },
                              note,
                            )
                          }
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          Delete
                        </button>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}
