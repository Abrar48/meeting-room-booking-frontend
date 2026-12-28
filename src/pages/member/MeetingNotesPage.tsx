import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { AudioTranscriptsSection } from '../../components/member/AudioTranscriptsSection'
import { HandwrittenNotesSection } from '../../components/member/HandwrittenNotesSection'
import { MeetingNotesEditor } from '../../components/member/MeetingNotesEditor'
import { useAuth } from '../../hooks/useAuth'
import { ROUTES } from '../../routes/routePaths'

import '../../styles/meeting-notes.css'

export default function MeetingNotesPage() {
  const { user } = useAuth()
  const { bookingId } = useParams<{ bookingId: string }>()
  const parsedId = Number(bookingId)
  const isValidId = Number.isInteger(parsedId) && parsedId > 0

  return (
    <div className="mn-page">
      <Link to={ROUTES.MY_TEAM_REQUESTS} className="mn-page-back">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to My Team Requests
      </Link>

      {isValidId ? (
        <>
          <MeetingNotesEditor
            key={`typed:${user?.id ?? 'anon'}:${parsedId}`}
            bookingId={parsedId}
          />
          <HandwrittenNotesSection
            key={`hw:${user?.id ?? 'anon'}:${parsedId}`}
            bookingId={parsedId}
          />
          <AudioTranscriptsSection
            key={`aud:${user?.id ?? 'anon'}:${parsedId}`}
            bookingId={parsedId}
          />
        </>
      ) : (
        <section className="mn-card" role="alert">
          <h1 className="mn-title">Invalid Booking</h1>
          <p className="mn-disclosure" style={{ margin: 0 }}>
            The requested booking identifier is not valid.
          </p>
        </section>
      )}
    </div>
  )
}
