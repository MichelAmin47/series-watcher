import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShowRow } from '../components/ShowRow'
import { Card, Chip, PageTitle } from '../components/ui'
import { t } from '../i18n/strings'
import { ACTIVE_STATUSES, activeCount, groupByStatus } from '../lib/backlog'
import type { Audience } from '../lib/database.types'
import { useAudience } from '../lib/prefs'
import { useBacklog } from '../state/backlog'

const AUDIENCES: Audience[] = ['together', 'me']

/** The backlog, split by Samen/Ik and by status. */
export function List() {
  const { entries } = useBacklog()
  const [audience, setAudience] = useAudience()
  const [showFinished, setShowFinished] = useState(false)

  const sections = groupByStatus(entries, audience)
  const active = sections.filter((s) => ACTIVE_STATUSES.has(s.status))
  const finished = sections.filter((s) => !ACTIVE_STATUSES.has(s.status))
  const finishedCount = finished.reduce((n, s) => n + s.entries.length, 0)
  const labels = audience === 'me' ? t.statusMe : t.status

  return (
    <div className="flex flex-col gap-5">
      <PageTitle>{t.appName}</PageTitle>

      <div role="group" className="flex gap-2">
        {AUDIENCES.map((a) => (
          <Chip key={a} selected={audience === a} onClick={() => setAudience(a)} className="flex-1 justify-center px-4">
            {t.audience[a]}
            <span className="opacity-70">{activeCount(entries, a)}</span>
          </Chip>
        ))}
      </div>

      {active.length === 0 && (
        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-4xl" aria-hidden>
            🛋️
          </div>
          <p className="font-extrabold">{t.list.empty}</p>
          <p className="text-sm text-muted">{t.list.emptyHint}</p>
          <Link
            to="/add"
            className="inline-flex min-h-12 items-center rounded-2xl bg-accent px-5 font-bold text-on-accent"
          >
            {t.list.addFirst}
          </Link>
        </Card>
      )}

      {active.map((section) => (
        <section key={section.status} className="flex flex-col gap-2">
          <h2 className="flex items-baseline justify-between text-lg font-extrabold">
            {labels[section.status]}
            <span className="text-sm font-bold text-muted">{t.list.count(section.entries.length)}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {section.entries.map((entry) => (
              <ShowRow key={entry.tmdb_id} entry={entry} />
            ))}
          </ul>
        </section>
      ))}

      {finishedCount > 0 && (
        <button
          type="button"
          onClick={() => setShowFinished((v) => !v)}
          aria-expanded={showFinished}
          className="min-h-12 rounded-2xl text-sm font-bold text-muted hover:bg-raised"
        >
          {showFinished ? t.list.hideFinished : t.list.showFinished(finishedCount)}
        </button>
      )}

      {showFinished &&
        finished.map((section) => (
          <section key={section.status} className="flex flex-col gap-2">
            <h2 className="text-lg font-extrabold">{labels[section.status]}</h2>
            <ul className="flex flex-col gap-2">
              {section.entries.map((entry) => (
                <ShowRow key={entry.tmdb_id} entry={entry} />
              ))}
            </ul>
          </section>
        ))}
    </div>
  )
}
