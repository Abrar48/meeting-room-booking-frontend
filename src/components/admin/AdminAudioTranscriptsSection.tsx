import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  LoaderCircle,
  Lock,
  RefreshCw,
} from 'lucide-react'

import {
  ADMIN_AUDIO_DEFAULT_LIMIT,
  audioTranscriptsApi,
  parseAudioError,
} from '../../api/audioTranscripts'
import type { AudioRecordingSource, AudioTranscript } from '../../types/audioTranscript'

import '../../styles/handwritten-notes.css'
import '../../styles/audio-transcripts.css'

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

function getAuthorDisplayName(item: AudioTranscript): string {
  if (!item.author) return `User #${item.author_id}`
  const full = `${item.author.first_name} ${item.author.last_name}`.trim()
  return full || item.author.username
}

interface AdminAudioTranscriptsSectionProps {
  bookingId: number
}

export function AdminAudioTranscriptsSection({
  bookingId,
}: AdminAudioTranscriptsSectionProps) {
  const [transcripts, setTranscripts] = useState<AudioTranscript[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [accessDenied, setAccessDenied] = useState(false)

  const activeAbortRef = useRef<AbortController | null>(null)
  const requestSeqRef = useRef(0)
  const isMountedRef = useRef(true)

  const fetchInitial = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      activeAbortRef.current?.abort()
      const controller = new AbortController()
      activeAbortRef.current = controller
      const seq = requestSeqRef.current + 1
      requestSeqRef.current = seq

      if (mode === 'initial') setIsLoading(true)
      else setIsRefreshing(true)
      setErrorMessage(null)

      try {
        const data = await audioTranscriptsApi.listAdminAudioTranscripts(
          bookingId,
          { limit: ADMIN_AUDIO_DEFAULT_LIMIT, offset: 0 },
          controller.signal,
        )
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setTranscripts(data.transcripts)
        setTotalCount(data.total_count)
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
          setAccessDenied(true)
          setTranscripts([])
          setTotalCount(0)
        }
        setErrorMessage(info.message)
      } finally {
        if (isMountedRef.current && requestSeqRef.current === seq) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    [bookingId],
  )

  useEffect(() => {
    isMountedRef.current = true
    const controller = new AbortController()
    activeAbortRef.current = controller
    const seq = requestSeqRef.current + 1
    requestSeqRef.current = seq

    audioTranscriptsApi
      .listAdminAudioTranscripts(
        bookingId,
        { limit: ADMIN_AUDIO_DEFAULT_LIMIT, offset: 0 },
        controller.signal,
      )
      .then((data) => {
        if (!isMountedRef.current || requestSeqRef.current !== seq) return
        setAccessDenied(false)
        setTranscripts(data.transcripts)
        setTotalCount(data.total_count)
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
          setAccessDenied(true)
          setTranscripts([])
          setTotalCount(0)
        }
        setErrorMessage(info.message)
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
  }, [bookingId])

  return (
    <section
      className="hw-section"
      aria-label="Audio Transcripts (Read-Only)"
    >
      <div className="hw-header">
        <div>
          <span className="hw-eyebrow">
            <AudioLines size={14} aria-hidden="true" />
            Audio Transcripts · Read-Only
          </span>
          <h2 className="hw-title">Member Audio Transcripts</h2>
          <p className="hw-subtitle">
            View unverified Whisper drafts and human-reviewed transcript text
            submitted by members. Administrators have read-only access.
          </p>
        </div>

        <div className="hw-header-actions">
          {!isLoading && !errorMessage && !accessDenied && (
            <span className="hw-count-badge">{totalCount} transcripts</span>
          )}
          <span className="hw-pill is-ocr-not-requested">
            <Lock size={12} aria-hidden="true" />
            Read-Only
          </span>
          <button
            type="button"
            className="hw-btn hw-btn--secondary"
            disabled={isLoading || isRefreshing}
            onClick={() => void fetchInitial('refresh')}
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

      {!isLoading && (accessDenied || errorMessage) && (
        <div className="hw-state-box is-error" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <p>{errorMessage || 'Access denied.'}</p>
        </div>
      )}

      {!isLoading && !accessDenied && !errorMessage && transcripts.length === 0 && (
        <div className="hw-state-box">
          <AudioLines size={24} aria-hidden="true" />
          <p>No audio transcripts have been submitted for this booking.</p>
        </div>
      )}

      {!isLoading && !accessDenied && !errorMessage && transcripts.length > 0 && (
        <div className="hw-pages-list">
          {transcripts.map((item) => {
            const isConfirmed = item.review_status === 'CONFIRMED'
            return (
              <article key={item.id} className="hw-page-card">
                <div className="hw-page-header">
                  <div className="hw-admin-author">
                    <span className="hw-admin-author-name">
                      {getAuthorDisplayName(item)}
                    </span>
                    {item.author && (
                      <span className="hw-admin-author-handle">
                        @{item.author.username}
                      </span>
                    )}
                    <span className="hw-page-meta">
                      · {item.title || item.original_filename || `#${item.id}`} · Rev{' '}
                      {item.revision}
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

                <div className="aud-card-grid">
                  <div className="hw-subpanel is-ocr">
                    <div className="hw-subpanel-header">
                      <span className="hw-subpanel-label">
                        Unverified AI Transcript Draft
                      </span>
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
                    </div>
                    {item.reviewed_text ? (
                      <pre className="hw-readonly-pre">{item.reviewed_text}</pre>
                    ) : (
                      <p className="hw-empty-text">No human-reviewed text saved.</p>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
