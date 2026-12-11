import { t } from '../i18n/strings'
import type { BacklogEntry } from '../lib/backlog'
import { announcedLabel, seasonLine, shortDate, upcomingAirDate } from '../lib/format'
import { Poster } from './Poster'

/** The inside of a show card: poster, name, where we are, badges, and the chevron. */
export function ShowCardBody({ entry }: { entry: BacklogEntry }) {
  const { show } = entry
  const line = seasonLine(entry)
  const announced = announcedLabel(entry)
  // An announced season already says when it starts.
  const airDate = entry.status !== 'dropped' && !announced ? upcomingAirDate(show) : null

  return (
    <>
      <Poster
        path={show.poster_path}
        title={show.name}
        size="w154"
        className="pointer-events-none w-14 shrink-0 rounded-xl"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-extrabold">{show.name}</p>
        <p className="truncate text-sm text-muted">{[show.first_air_year, line].filter(Boolean).join(' · ')}</p>
        <div className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
          {announced && <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-bold">{announced}</span>}
          {airDate && (
            <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-bold">
              {t.season.nextAir(shortDate(airDate))}
            </span>
          )}
        </div>
      </div>
      <span aria-hidden className="text-xl text-muted">
        ›
      </span>
    </>
  )
}
