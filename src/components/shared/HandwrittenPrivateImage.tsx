import { useEffect, useState } from 'react'
import { AlertCircle, Expand, LoaderCircle, RefreshCw, X } from 'lucide-react'

import { handwrittenNotesApi, parseHandwrittenError } from '../../api/handwrittenNotes'

interface HandwrittenPrivateImageProps {
  mode: 'member' | 'admin'
  bookingId: number
  noteId: number
  pageNumber: number
  width: number
  height: number
  sizeBytes: number
  cacheKey?: string | number
  onAccessDenied?: () => void
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function HandwrittenPrivateImage({
  mode,
  bookingId,
  noteId,
  pageNumber,
  width,
  height,
  sizeBytes,
  cacheKey,
  onAccessDenied,
}: HandwrittenPrivateImageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [isExpanded, setIsExpanded] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let activeUrl: string | null = null
    let cancelled = false

    const load = async () => {
      setIsLoading(true)
      setErrorMessage(null)
      setBlobUrl(null)
      try {
        const blob =
          mode === 'admin'
            ? await handwrittenNotesApi.fetchAdminImageBlob(
                bookingId,
                noteId,
                controller.signal,
              )
            : await handwrittenNotesApi.fetchMemberImageBlob(
                bookingId,
                noteId,
                controller.signal,
              )
        if (cancelled) return
        activeUrl = URL.createObjectURL(blob)
        setBlobUrl(activeUrl)
      } catch (err) {
        if (cancelled || controller.signal.aborted) return
        const info = parseHandwrittenError(
          err,
          'Unable to load private handwritten note image.',
        )
        if (info.status === 401 || info.status === 403) {
          onAccessDenied?.()
        }
        setErrorMessage(info.message)
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      controller.abort()
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl)
      }
    }
  }, [mode, bookingId, noteId, reloadTick, cacheKey, onAccessDenied])

  useEffect(() => {
    if (!isExpanded) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsExpanded(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isExpanded])

  return (
    <div className="hw-image-panel">
      <div className="hw-image-frame">
        {isLoading && (
          <div className="hw-image-placeholder">
            <LoaderCircle size={20} className="hw-spin" aria-hidden="true" />
            <span>Loading private photo...</span>
          </div>
        )}

        {!isLoading && errorMessage && (
          <div className="hw-image-placeholder" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <span>{errorMessage}</span>
            <button
              type="button"
              className="hw-btn hw-btn--secondary"
              onClick={() => setReloadTick((prev) => prev + 1)}
            >
              <RefreshCw size={13} aria-hidden="true" />
              Retry Image
            </button>
          </div>
        )}

        {!isLoading && !errorMessage && blobUrl && (
          <button
            type="button"
            className="hw-image-btn"
            aria-label={`Expand handwritten page ${pageNumber} photo`}
            onClick={() => setIsExpanded(true)}
          >
            <img
              src={blobUrl}
              alt={`Handwritten meeting note page ${pageNumber}`}
            />
          </button>
        )}
      </div>

      <div className="hw-image-caption">
        <span>
          {width}×{height} · {formatBytes(sizeBytes)}
        </span>
        {blobUrl && (
          <button
            type="button"
            className="hw-btn hw-btn--ghost"
            onClick={() => setIsExpanded(true)}
          >
            <Expand size={13} aria-hidden="true" />
            Expand
          </button>
        )}
      </div>

      {isExpanded && blobUrl && (
        <div
          className="hw-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Handwritten note page ${pageNumber}`}
          onClick={() => setIsExpanded(false)}
        >
          <div
            className="hw-lightbox-content"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="hw-lightbox-bar">
              <span>Handwritten Note — Page {pageNumber}</span>
              <button
                type="button"
                className="hw-btn hw-btn--secondary"
                onClick={() => setIsExpanded(false)}
                aria-label="Close expanded photo"
              >
                <X size={14} aria-hidden="true" />
                Close
              </button>
            </div>
            <img
              src={blobUrl}
              alt={`Expanded handwritten meeting note page ${pageNumber}`}
              className="hw-lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  )
}
