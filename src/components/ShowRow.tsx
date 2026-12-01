import { Link } from 'react-router-dom'
import { t } from '../i18n/strings'
import { hasNewSeason, type BacklogEntry } from '../lib/backlog'
import { seasonLine, shortDate, upcomingAirDate } from '../lib/format'
import { Poster } from './Poster'

/** A show on the list: poster, name, where we are, and a badge for news. */
export function ShowRow({ entry }: { entry: BacklogEntry }) {
  const { show } = entry
  const line = seasonLine(entry)
  const airDate = entry.status !== 'dropped' ? upcomingAirDate(show) : null
  return (
    <li>
      <Link
        to={`/show/${show.tmdb_id}`}
        className="flex min-h-20 items-center gap-3 rounded-3xl border border-line bg-surface p-2 pr-4 hover:bg-raised"
      >
        <Poster path={show.poster_path} title={show.name} size="w154" className="w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{show.name}</p>
          <p className="truncate text-sm text-muted">
            {[show.first_air_year, line].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
            {hasNewSeason(entry) && (
              <span className="rounded-full bg-star px-2.5 py-0.5 text-xs font-extrabold text-black">
                {t.season.newSeason}
              </span>
            )}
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
      </Link>
    </li>
  )
}
