import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../i18n/strings'
import { startNextSeasonPatch, type BacklogEntry } from '../lib/backlog'
import { ShowCardBody } from './ShowCardBody'
import { Button } from './ui'

/**
 * A finished show with a new season: tapping the card opens the show, the
 * button starts the next season (it moves to the bottom of "Bezig").
 * Not draggable; the order comes from the finished section.
 */
export function NewSeasonRow({ entry, onStart }: { entry: BacklogEntry; onStart: (entry: BacklogEntry) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const season = startNextSeasonPatch(entry).current_season!

  const start = async () => {
    setBusy(true)
    try {
      await onStart(entry)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col rounded-3xl border border-line bg-surface">
      <Link
        to={`/show/${entry.show.tmdb_id}`}
        className="flex min-h-20 items-center gap-3 rounded-3xl p-2 pr-4 hover:bg-raised"
      >
        <ShowCardBody entry={entry} />
      </Link>
      <Button className="mx-2 mb-2" disabled={busy} onClick={() => void start()}>
        {t.season.start(season)}
      </Button>
    </li>
  )
}
