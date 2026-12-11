import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import type { BacklogEntry } from '../lib/backlog'
import { ShowCardBody } from './ShowCardBody'

/**
 * A show on the list: poster, name, where we are, and badges for news.
 * A tap opens the show; a long press picks it up to drag it to another place
 * in its section (see SortableShowList).
 */
export function ShowRow({ entry, suppressClick }: { entry: BacklogEntry; suppressClick: () => boolean }) {
  const { show } = entry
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
        <ShowCardBody entry={entry} />
      </Link>
    </li>
  )
}
