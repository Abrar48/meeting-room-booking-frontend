import { useCallback, useEffect, useRef, useState } from 'react'
import type { AudioRecordingSource } from '../types/audioTranscript'

function pickRecorderMimeType(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'audio/webm', ext: 'webm' }
  }
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  ]
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c
    }
  }
  return { mimeType: '', ext: 'webm' }
}

interface RecordedAudioResult {
  file: File
  previewUrl: string
  durationSeconds: number
  source: AudioRecordingSource
}

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [recordingMode, setRecordingMode] = useState<AudioRecordingSource | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [recorderError, setRecorderError] = useState<string | null>(null)
  const [recordedAudio, setRecordedAudio] = useState<RecordedAudioResult | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamsRef = useRef<MediaStream[]>([])
  const audioCtxRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef<number>(0)
  const activeUrlRef = useRef<string | null>(null)

  const cleanupStreams = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    for (const stream of streamsRef.current) {
      for (const track of stream.getTracks()) {
        track.stop()
      }
    }
    streamsRef.current = []
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    mediaRecorderRef.current = null
  }, [])

  const discardRecordedAudio = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current)
      activeUrlRef.current = null
    }
    setRecordedAudio(null)
  }, [])

  useEffect(() => {
    return () => {
      cleanupStreams()
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current)
        activeUrlRef.current = null
      }
    }
  }, [cleanupStreams])

  useEffect(() => {
    if (!isRecording) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isRecording])

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    } else {
      cleanupStreams()
      setIsRecording(false)
    }
  }, [cleanupStreams])

  const startRecording = useCallback(
    async (mode: 'TAB_AND_MIC' | 'MICROPHONE') => {
      setRecorderError(null)
      discardRecordedAudio()

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof MediaRecorder === 'undefined'
      ) {
        setRecorderError(
          'Audio recording is not supported in this browser. Please upload an audio file instead.',
        )
        return
      }

      let displayStream: MediaStream
      let micStream: MediaStream
      let audioCtx: AudioContext

      try {
        let recordStream: MediaStream

        if (mode === 'TAB_AND_MIC') {
          if (typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
            setRecorderError(
              'Tab/system audio capture is not supported in this browser. Try Mic Only or Upload Audio.',
            )
            return
          }

          displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true,
          })
          streamsRef.current.push(displayStream)

          const displayAudioTracks = displayStream.getAudioTracks()
          if (displayAudioTracks.length === 0) {
            cleanupStreams()
            setRecorderError(
              'No tab or system audio was shared. When selecting your meeting tab or screen, make sure to enable "Share tab audio" (or system audio).',
            )
            return
          }

          micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamsRef.current.push(micStream)

          audioCtx = new AudioContext()
          audioCtxRef.current = audioCtx
          const destination = audioCtx.createMediaStreamDestination()

          const displaySource = audioCtx.createMediaStreamSource(
            new MediaStream(displayAudioTracks),
          )
          displaySource.connect(destination)

          const micSource = audioCtx.createMediaStreamSource(micStream)
          micSource.connect(destination)

          recordStream = destination.stream

          // Stop recording automatically if user clicks browser's "Stop sharing" button
          displayAudioTracks[0].addEventListener('ended', () => {
            if (mediaRecorderRef.current?.state !== 'inactive') {
              mediaRecorderRef.current?.stop()
            }
          })
        } else {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamsRef.current.push(micStream)
          recordStream = micStream
        }

        const { mimeType, ext } = pickRecorderMimeType()
        const recorder = mimeType
          ? new MediaRecorder(recordStream, { mimeType })
          : new MediaRecorder(recordStream)

        chunksRef.current = []
        startedAtRef.current = Date.now()
        setElapsedSeconds(0)
        setRecordingMode(mode)
        setIsRecording(true)
        mediaRecorderRef.current = recorder

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data)
          }
        }

        recorder.onstop = () => {
          const durationSeconds = Math.max(
            1,
            Math.round((Date.now() - startedAtRef.current) / 1000),
          )
          const resolvedType =
            recorder.mimeType?.split(';')[0] || mimeType.split(';')[0] || 'audio/webm'
          const blob = new Blob(chunksRef.current, { type: resolvedType })
          chunksRef.current = []
          cleanupStreams()
          setIsRecording(false)

          if (blob.size > 0) {
            const stamp = new Date().toISOString().replace(/[:.]/g, '-')
            const prefix = mode === 'TAB_AND_MIC' ? 'online-meeting' : 'mic-note'
            const file = new File([blob], `${prefix}-${stamp}.${ext}`, {
              type: resolvedType,
            })
            const url = URL.createObjectURL(blob)
            activeUrlRef.current = url
            setRecordedAudio({
              file,
              previewUrl: url,
              durationSeconds,
              source: mode,
            })
          }
        }

        recorder.start(1000)
        timerRef.current = window.setInterval(() => {
          setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000))
        }, 500)
      } catch (err) {
        cleanupStreams()
        setIsRecording(false)
        setRecordingMode(null)
        const name = err instanceof DOMException ? err.name : ''
        if (name === 'NotAllowedError' || name === 'AbortError') {
          setRecorderError('Recording permission was cancelled or denied.')
        } else {
          setRecorderError(
            err instanceof Error
              ? err.message
              : 'Unable to start audio recording.',
          )
        }
      }
    },
    [cleanupStreams, discardRecordedAudio],
  )

  return {
    isRecording,
    recordingMode,
    elapsedSeconds,
    recorderError,
    recordedAudio,
    startRecording,
    stopRecording,
    discardRecordedAudio,
    clearRecorderError: () => setRecorderError(null),
  }
}
