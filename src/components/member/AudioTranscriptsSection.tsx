import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  ClipboardCopy,
  LoaderCircle,
  Lock,
  Mic,
  MonitorSpeaker,
  RefreshCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'

import { audioTranscriptsApi, parseAudioError } from '../../api/audioTranscripts'
import { useAudioRecorder } from '../../hooks/useAudioRecorder'
import type {
  AudioRecordingSource,
  AudioTranscript,
  AudioTranscriptLimits,
} from '../../types/audioTranscript'
import type { MeetingNoteEligibility } from '../../types/meetingNote'

import '../../styles/handwritten-notes.css'
import '../../styles/audio-transcripts.css'

const DEFAULT_MAX_BYTES = 25 * 1024 * 1024
const DEFAULT_MAX_ITEMS = 3
const ALLOWED_EXT_REGEX = /\.(webm|mp3|m4a|wav|ogg|mp4|mpeg|mpga)$/i

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatSourceLabel(source: AudioRecordingSource): string {
  switch (source) {
    case 'TAB_AND_MIC':
      return 'Tab + Mic'
    case 'MICROPHONE':
      return 'Mic Only'
    default:
      return 'Upload'
  }
}

interface CardState {
  draftText: string
  isDirty: boolean
  isSaving: boolean
  isDeleting: boolean
  confirmingDelete: boolean
  saveError: string | null
  saveSuccess: string | null
  conflictMessage: string | null
}

function makeCardState(item: AudioTranscript): CardState {
  return {
    draftText: item.reviewed_text,
    isDirty: false,
    isSaving: false,
    isDeleting: false,
    confirmingDelete: false,
    saveError: null,
    saveSuccess: null,
    conflictMessage: null,
  }
}

interface AudioTranscriptsSectionProps {
  bookingId: number
}

export function AudioTranscriptsSection({ bookingId }: AudioTranscriptsSectionProps) {
  const [transcripts, setTranscripts] = useState<AudioTranscript[]>([])
  const [eligibility, setEligibility] = useState<MeetingNoteEligibility | null>(null)
  const [limits, setLimits] = useState<AudioTranscriptLimits | null>(null)
  const [cardStates, setCardStates] = useState<Record<number, CardState>>({})

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)

  const [titleInput, setTitleInput] = useState('')
  const [selectedUpload, setSelectedUpload] = useState<{
    file: File
    previewUrl: string
  } | null>(null)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const uploadUrlRef = useRef<string | null>(null)
  const activeAbortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)
  const isMountedRef = useRef(true)

  const recorder = useAudioRecorder()

  const clearSelectedUpload = useCallback(() => {
    if (uploadUrlRef.current) {
      URL.revokeObjectURL(uploadUrlRef.current)
      uploadUrlRef.current = null
    }
    setSelectedUpload(null)
  }, [])

  useEffect(() => {
    return () => {
      if (uploadUrlRef.current) {
        URL.revokeObjectURL(uploadUrlRef.current)
        uploadUrlRef.current = null
      }
    }
  }, [])

  const handleAccessDenied = useCallback(() => {
    activeAbortRef.current?.abort()
    setAccessDenied(true)
    setTranscripts([])
    setCardStates({})
    setEligibility(null)
    setLoadError('Access denied. You do not have permission to access audio transcripts.')
  }, [])

  const fetchTranscripts = useCallback(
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
        const data = await audioTranscriptsApi.listAudioTranscripts(
          bookingId,
          controller.signal,
        )
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setTranscripts(data.transcripts)
        setEligibility(data.eligibility)
        setLimits(data.limits)
        setCardStates((prev) => {
          const next: Record<number, CardState> = {}
          for (const item of data.transcripts) {
            const existing = prev[item.id]
            next[item.id] = existing && existing.isDirty ? existing : makeCardState(item)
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
        const info = parseAudioError(err, 'Unable to load audio transcripts.')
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

    audioTranscriptsApi
      .listAudioTranscripts(bookingId, controller.signal)
      .then((data) => {
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setTranscripts(data.transcripts)
        setEligibility(data.eligibility)
        setLimits(data.limits)
        setCardStates((prev) => {
          const next: Record<number, CardState> = {}
          for (const item of data.transcripts) {
            const existing = prev[item.id]
            next[item.id] = existing && existing.isDirty ? existing : makeCardState(item)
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
        const info = parseAudioError(err, 'Unable to load audio transcripts.')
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
    (id: number, patch: Partial<CardState>, fallback?: AudioTranscript) => {
      setCardStates((prev) => {
        const current =
          prev[id] ??
          (fallback
            ? makeCardState(fallback)
            : {
                draftText: '',
                isDirty: false,
                isSaving: false,
                isDeleting: false,
                confirmingDelete: false,
                saveError: null,
                saveSuccess: null,
                conflictMessage: null,
              })
        return { ...prev, [id]: { ...current, ...patch } }
      })
    },
    [],
  )

  const maxBytes = limits?.max_upload_bytes ?? DEFAULT_MAX_BYTES
  const maxItems = limits?.max_per_booking_per_member ?? DEFAULT_MAX_ITEMS
  const maxReviewedLength =
    limits?.max_reviewed_text_length ?? eligibility?.max_content_length ?? 10000
  const canEdit = Boolean(eligibility?.can_edit)
  const canAddMore = canEdit && transcripts.length < maxItems

  const pendingPreview = recorder.recordedAudio
    ? {
        file: recorder.recordedAudio.file,
        previewUrl: recorder.recordedAudio.previewUrl,
        durationSeconds: recorder.recordedAudio.durationSeconds,
        source: recorder.recordedAudio.source,
      }
    : selectedUpload
      ? {
          file: selectedUpload.file,
          previewUrl: selectedUpload.previewUrl,
          durationSeconds: undefined,
          source: 'UPLOAD' as AudioRecordingSource,
        }
      : null

  const handleUploadPick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !canAddMore) return

    setActionError(null)
    setActionSuccess(null)
    recorder.discardRecordedAudio()
    recorder.clearRecorderError()

    if (!ALLOWED_EXT_REGEX.test(file.name)) {
      setActionError(
        'Unsupported audio format. Allowed: .webm, .mp3, .m4a, .wav, .ogg, .mp4, .mpeg, .mpga.',
      )
      return
    }
    if (file.size <= 0) {
      setActionError('The selected audio file is empty.')
      return
    }
    if (file.size > maxBytes) {
      const maxMb = (maxBytes / (1024 * 1024)).toFixed(0)
      setActionError(`Audio file exceeds the maximum size of ${maxMb} MB.`)
      return
    }

    clearSelectedUpload()
    const url = URL.createObjectURL(file)
    uploadUrlRef.current = url
    setSelectedUpload({ file, previewUrl: url })
  }

  const handleTranscribe = async () => {
    if (!pendingPreview || isTranscribing || !canAddMore) return
    setIsTranscribing(true)
    setActionError(null)
    setActionSuccess(null)

    try {
      const res = await audioTranscriptsApi.transcribeAudioFile(
        bookingId,
        pendingPreview.file,
        {
          title: titleInput,
          duration_seconds: pendingPreview.durationSeconds,
          recording_source: pendingPreview.source,
        },
      )
      if (!isMountedRef.current) return
      setTranscripts((prev) => [...prev, res.transcript])
      setEligibility(res.eligibility)
      setCardStates((prev) => ({
        ...prev,
        [res.transcript.id]: makeCardState(res.transcript),
      }))
      setTitleInput('')
      recorder.discardRecordedAudio()
      clearSelectedUpload()
      setActionSuccess(
        'Audio transcribed. Please review the draft carefully and confirm before relying on it.',
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseAudioError(err, 'Audio transcription failed.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) setEligibility(info.eligibility)
      setActionError(info.message)
    } finally {
      if (isMountedRef.current) setIsTranscribing(false)
    }
  }

  const handleReviewSave = async (item: AudioTranscript, confirm: boolean) => {
    if (!canEdit) return
    const current = cardStates[item.id] ?? makeCardState(item)
    if (confirm && !current.draftText.trim()) {
      patchCard(
        item.id,
        {
          saveError: 'Please enter non-empty reviewed text before confirming.',
          saveSuccess: null,
        },
        item,
      )
      return
    }
    if (current.draftText.length > maxReviewedLength) {
      patchCard(
        item.id,
        {
          saveError: `Reviewed text cannot exceed ${maxReviewedLength.toLocaleString()} characters.`,
          saveSuccess: null,
        },
        item,
      )
      return
    }

    patchCard(
      item.id,
      { isSaving: true, saveError: null, saveSuccess: null, conflictMessage: null },
      item,
    )
    try {
      const res = await audioTranscriptsApi.reviewAudioTranscript(bookingId, item.id, {
        reviewed_text: current.draftText,
        confirm,
        expected_revision: item.revision,
      })
      if (!isMountedRef.current) return
      setTranscripts((prev) =>
        prev.map((t) => (t.id === res.transcript.id ? res.transcript : t)),
      )
      setEligibility(res.eligibility)
      patchCard(
        item.id,
        {
          ...makeCardState(res.transcript),
          saveSuccess: confirm
            ? 'Transcript confirmed successfully.'
            : 'Draft saved as unverified.',
        },
        res.transcript,
      )
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseAudioError(err, 'Unable to save transcript review.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) setEligibility(info.eligibility)
      if (info.status === 409 && info.currentRevision !== undefined) {
        patchCard(
          item.id,
          { isSaving: false, conflictMessage: info.message },
          item,
        )
        return
      }
      patchCard(item.id, { isSaving: false, saveError: info.message }, item)
    }
  }

  const handleDelete = async (item: AudioTranscript) => {
    if (!canEdit) return
    patchCard(item.id, { isDeleting: true, saveError: null }, item)
    try {
      await audioTranscriptsApi.deleteAudioTranscript(bookingId, item.id)
      if (!isMountedRef.current) return
      setTranscripts((prev) => prev.filter((t) => t.id !== item.id))
      setCardStates((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      setActionSuccess('Audio transcript deleted.')
    } catch (err) {
      if (!isMountedRef.current) return
      const info = parseAudioError(err, 'Unable to delete audio transcript.')
      if (info.status === 401 || info.status === 403) {
        handleAccessDenied()
        return
      }
      if (info.eligibility) setEligibility(info.eligibility)
      patchCard(
        item.id,
        { isDeleting: false, confirmingDelete: false, saveError: info.message },
        item,
      )
    }
  }

  if (accessDenied) {
    return (
      <section className="hw-section" aria-label="Audio Meeting Notes">
        <div className="hw-state-box is-error" role="alert">
          <Lock size={24} aria-hidden="true" />
          <p>{loadError || 'Access denied.'}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="hw-section" aria-label="Audio Meeting Notes">
      <div className="hw-header">
        <div>
          <span className="hw-eyebrow">
            <AudioLines size={14} aria-hidden="true" />
            Audio Notes
          </span>
          <h2 className="hw-title">Audio Recording &amp; Transcription</h2>
          <p className="hw-subtitle">
            Record online meetings (tab + microphone), record in-person via
            microphone, or upload an audio file to transcribe with Whisper AI.
            Raw audio is never stored permanently.
          </p>
        </div>

        <div className="hw-header-actions">
          <span className="hw-count-badge">
            {transcripts.length} / {maxItems} transcripts
          </span>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            disabled={isLoading || isRefreshing}
            onClick={() => void fetchTranscripts('refresh')}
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
          <p>Loading audio transcripts...</p>
        </div>
      )}

      {!isLoading && loadError && (
        <div className="hw-state-box is-error" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <p>{loadError}</p>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            onClick={() => void fetchTranscripts('initial')}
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
                  'Editing window is closed. Audio transcripts are read-only.'}
              </span>
            </div>
          )}

          {canAddMore && !recorder.isRecording && (
            <div className="aud-controls-box">
              <div className="aud-title-row">
                <input
                  type="text"
                  className="aud-title-input"
                  value={titleInput}
                  maxLength={120}
                  placeholder="Optional title (e.g., Part 1 or Google Meet Audio)"
                  aria-label="Audio transcript title"
                  onChange={(e) => setTitleInput(e.target.value)}
                />
                <span className="hw-page-meta">
                  Max {(maxBytes / (1024 * 1024)).toFixed(0)} MB · .webm, .mp3,
                  .m4a, .wav, .ogg, .mp4
                </span>
              </div>

              <div className="hw-actions-group">
                <button
                  type="button"
                  className="hw-btn hw-btn--primary"
                  disabled={isTranscribing}
                  onClick={() => {
                    clearSelectedUpload()
                    setActionError(null)
                    void recorder.startRecording('TAB_AND_MIC')
                  }}
                >
                  <MonitorSpeaker size={14} aria-hidden="true" />
                  Record Online Meeting (Tab + Mic)
                </button>
                <button
                  type="button"
                  className="hw-btn hw-btn--dark"
                  disabled={isTranscribing}
                  onClick={() => {
                    clearSelectedUpload()
                    setActionError(null)
                    void recorder.startRecording('MICROPHONE')
                  }}
                >
                  <Mic size={14} aria-hidden="true" />
                  Record Mic Only
                </button>
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept=".webm,.mp3,.m4a,.wav,.ogg,.mp4,.mpeg,.mpga,audio/*"
                  className="hw-file-input"
                  id={`aud-upload-input-${bookingId}`}
                  disabled={isTranscribing}
                  onChange={handleUploadPick}
                />
                <button
                  type="button"
                  className="hw-btn hw-btn--secondary"
                  disabled={isTranscribing}
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  Upload Audio File
                </button>
              </div>
            </div>
          )}

          {recorder.isRecording && (
            <div className="aud-recording-panel" role="status">
              <div className="aud-recording-status">
                <span className="aud-rec-dot" aria-hidden="true" />
                <span>
                  Recording (
                  {recorder.recordingMode === 'TAB_AND_MIC'
                    ? 'Tab + Mic'
                    : 'Mic Only'}
                  ) · {formatDuration(recorder.elapsedSeconds)}
                </span>
              </div>
              <button
                type="button"
                className="hw-btn hw-btn--danger"
                onClick={recorder.stopRecording}
              >
                <Square size={13} aria-hidden="true" />
                Stop Recording
              </button>
            </div>
          )}

          {recorder.recorderError && (
            <div className="hw-banner is-error" role="alert">
              <span className="hw-banner-msg">
                <AlertCircle size={15} aria-hidden="true" />
                {recorder.recorderError}
              </span>
            </div>
          )}

          {pendingPreview && !recorder.isRecording && (
            <div className="aud-preview-panel">
              <div className="aud-preview-header">
                <strong>
                  Ready to transcribe: {pendingPreview.file.name} (
                  {formatBytes(pendingPreview.file.size)})
                </strong>
                <span className="aud-source-pill">
                  {formatSourceLabel(pendingPreview.source)}
                </span>
              </div>
              <audio
                controls
                src={pendingPreview.previewUrl}
                className="aud-audio-player"
              />
              <div className="hw-actions-group">
                <button
                  type="button"
                  className="hw-btn hw-btn--primary"
                  disabled={isTranscribing}
                  onClick={() => void handleTranscribe()}
                >
                  {isTranscribing ? (
                    <LoaderCircle size={14} className="hw-spin" aria-hidden="true" />
                  ) : (
                    <AudioLines size={14} aria-hidden="true" />
                  )}
                  {isTranscribing ? 'Transcribing...' : 'Transcribe Audio'}
                </button>
                <button
                  type="button"
                  className="hw-btn hw-btn--secondary"
                  disabled={isTranscribing}
                  onClick={() => {
                    recorder.discardRecordedAudio()
                    clearSelectedUpload()
                  }}
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {actionError && (
            <div className="hw-banner is-error" role="alert">
              <span className="hw-banner-msg">
                <AlertCircle size={15} aria-hidden="true" />
                {actionError}
              </span>
            </div>
          )}

          {actionSuccess && (
            <div className="hw-banner is-success" role="status">
              <span className="hw-banner-msg">
                <CheckCircle2 size={15} aria-hidden="true" />
                {actionSuccess}
              </span>
            </div>
          )}

          {transcripts.length === 0 ? (
            <div className="hw-state-box">
              <AudioLines size={24} aria-hidden="true" />
              <p>No audio transcripts recorded or uploaded for this booking yet.</p>
            </div>
          ) : (
            <div className="hw-pages-list">
              {transcripts.map((item) => {
                const state = cardStates[item.id] ?? makeCardState(item)
                const isConfirmed = item.review_status === 'CONFIRMED'

                return (
                  <article key={item.id} className="hw-page-card">
                    <div className="hw-page-header">
                      <div className="hw-page-title-group">
                        <span className="hw-page-num">
                          {item.title || item.original_filename || `Transcript #${item.id}`}
                        </span>
                        <span className="hw-page-meta">
                          {formatDuration(item.duration_seconds)} ·{' '}
                          {formatBytes(item.size_bytes)} · Rev {item.revision}
                        </span>
                      </div>
                      <div className="hw-badges">
                        <span className="aud-source-pill">
                          {formatSourceLabel(item.recording_source)}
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
                          {item.review_status}
                        </span>
                      </div>
                    </div>

                    {state.confirmingDelete && canEdit && (
                      <div className="hw-banner is-error" role="alert">
                        <span className="hw-banner-msg">
                          <AlertTriangle size={14} aria-hidden="true" />
                          Permanently delete this transcript and its reviewed text?
                        </span>
                        <div className="hw-actions-group">
                          <button
                            type="button"
                            className="hw-btn hw-btn--secondary"
                            disabled={state.isDeleting}
                            onClick={() =>
                              patchCard(item.id, { confirmingDelete: false }, item)
                            }
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="hw-btn hw-btn--danger"
                            disabled={state.isDeleting}
                            onClick={() => void handleDelete(item)}
                          >
                            {state.isDeleting ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="aud-card-grid">
                      <div className="hw-subpanel is-ocr">
                        <div className="hw-subpanel-header">
                          <span className="hw-subpanel-label">
                            Unverified AI Transcript Draft
                          </span>
                          {canEdit && item.raw_transcript_text && (
                            <button
                              type="button"
                              className="hw-btn hw-btn--secondary"
                              onClick={() =>
                                patchCard(
                                  item.id,
                                  {
                                    draftText: item.raw_transcript_text,
                                    isDirty: true,
                                    saveError: null,
                                    saveSuccess: null,
                                  },
                                  item,
                                )
                              }
                            >
                              <ClipboardCopy size={13} aria-hidden="true" />
                              Copy to editor
                            </button>
                          )}
                        </div>
                        {item.raw_transcript_text ? (
                          <pre className="hw-readonly-pre">
                            {item.raw_transcript_text}
                          </pre>
                        ) : (
                          <p className="hw-empty-text">No raw transcript draft.</p>
                        )}
                      </div>

                      <div
                        className={`hw-subpanel ${isConfirmed ? 'is-confirmed' : ''}`}
                      >
                        <div className="hw-subpanel-header">
                          <span className="hw-subpanel-label">
                            Human-Reviewed Text ({item.review_status})
                          </span>
                          <span className="hw-char-count">
                            {state.draftText.length.toLocaleString()} /{' '}
                            {maxReviewedLength.toLocaleString()} chars
                          </span>
                        </div>

                        {canEdit ? (
                          <>
                            {state.conflictMessage && (
                              <div className="hw-banner is-warning" role="alert">
                                <span className="hw-banner-msg">
                                  <AlertTriangle size={14} aria-hidden="true" />
                                  {state.conflictMessage}
                                </span>
                              </div>
                            )}
                            <textarea
                              className="hw-textarea"
                              aria-label={`Reviewed transcript ${item.title || item.id}`}
                              value={state.draftText}
                              disabled={state.isSaving}
                              placeholder="Review and edit the Bengali/English transcript before confirming..."
                              onChange={(e) =>
                                patchCard(
                                  item.id,
                                  {
                                    draftText: e.target.value,
                                    isDirty: true,
                                    saveError: null,
                                    saveSuccess: null,
                                  },
                                  item,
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
                              <button
                                type="button"
                                className="hw-btn hw-btn--danger-outline"
                                disabled={state.isSaving || state.isDeleting}
                                onClick={() =>
                                  patchCard(item.id, { confirmingDelete: true }, item)
                                }
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                Delete
                              </button>
                              <div className="hw-actions-group">
                                <button
                                  type="button"
                                  className="hw-btn hw-btn--secondary"
                                  disabled={state.isSaving}
                                  onClick={() => void handleReviewSave(item, false)}
                                >
                                  Save Draft
                                </button>
                                <button
                                  type="button"
                                  className="hw-btn hw-btn--primary"
                                  disabled={state.isSaving}
                                  onClick={() => void handleReviewSave(item, true)}
                                >
                                  <CheckCircle2 size={13} aria-hidden="true" />
                                  Confirm Transcript
                                </button>
                              </div>
                            </div>
                          </>
                        ) : item.reviewed_text ? (
                          <pre className="hw-readonly-pre">{item.reviewed_text}</pre>
                        ) : (
                          <p className="hw-empty-text">
                            No human-reviewed text saved.
                          </p>
                        )}
                      </div>
                    </div>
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
