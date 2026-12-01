import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../i18n/strings'
import { hasNewSeason, type BacklogEntry } from '../lib/backlog'
import { seasonLine, shortDate, upcomingAirDate } from '../lib/format'
import { Poster } from './Poster'

/**
 * A show on the list: poster, name, where we are, and a badge for news.
 * A tap opens the show; a long press picks it up to drag it to another place
 * in its section (see SortableShowList).
 */
export function ShowRow({ entry, suppressClick }: { entry: BacklogEntry; suppressClick: () => boolean }) {
  const { show } = entry
  const line = seasonLine(entry)
  const airDate = entry.status !== 'dropped' ? upcomingAirDate(show) : null
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: entry.tmdb_id })

  // The link keeps its own role and tab stop; only the dnd-kit hints are used.
  const { role: _role, tabIndex: _tabIndex, ...a11y } = attributes

  const onClick = (event: MouseEvent) => {
    // The click that ends a drag must not open the show.
    if (suppressClick()) event.preventDefault()
  }
  const onContextMenu = (event: MouseEvent) => {
    // A long press on a touch screen would open the link menu instead of dragging.
    const pointerType = (event.nativeEvent as PointerEvent).pointerType
    if (isDragging || (pointerType && pointerType !== 'mouse')) event.preventDefault()
  }

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative ${isDragging ? 'z-10' : ''}`}
    >
      <Link
        to={`/show/${show.tmdb_id}`}
        draggable={false}
        onClick={onClick}
        onContextMenu={onContextMenu}
        {...a11y}
        {...listeners}
        className={`flex min-h-20 touch-manipulation items-center gap-3 rounded-3xl border border-line bg-surface p-2 pr-4 select-none [-webkit-touch-callout:none] hover:bg-raised ${
          isDragging ? 'scale-[1.03] bg-raised shadow-xl ring-2 ring-accent' : ''
        } transition-[scale,box-shadow]`}
      >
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
