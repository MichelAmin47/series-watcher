import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useCallback, useMemo, useRef } from 'react'
import { t } from '../i18n/strings'
import { moveEntry, type BacklogEntry } from '../lib/backlog'
import { ShowRow } from './ShowRow'

/** How long to hold a show before it is picked up, and how far a finger may wander meanwhile (a scroll). */
const PRESS_DELAY_MS = 300
const PRESS_TOLERANCE_PX = 8

/** Only up and down: the list is a single column. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 })

/**
 * The shows of one section, in their manual order. Each section has its own
 * drag context, so a show can only move within its own section.
 */
export function SortableShowList({
  entries,
  onReorder,
  id,
}: {
  entries: BacklogEntry[]
  onReorder: (ordered: BacklogEntry[]) => void
  id?: string
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { delay: PRESS_DELAY_MS, tolerance: PRESS_TOLERANCE_PX } }),
    useSensor(TouchSensor, { activationConstraint: { delay: PRESS_DELAY_MS, tolerance: PRESS_TOLERANCE_PX } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Enter opens the show (it is a link), so only Space picks it up.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  // Set when a drag starts, read (and cleared) by the click that may follow the drop.
  const dragged = useRef(false)
  const suppressClick = useCallback(() => {
    const was = dragged.current
    dragged.current = false
    return was
  }, [])

  const ids = useMemo(() => entries.map((e) => e.tmdb_id), [entries])
  const announcements = useMemo<Announcements>(() => {
    const name = (id: UniqueIdentifier) => entries.find((e) => e.tmdb_id === id)?.show.name ?? ''
    const place = (id: UniqueIdentifier | undefined) => (id === undefined ? 0 : ids.indexOf(Number(id)) + 1)
    return {
      onDragStart: ({ active }) => t.reorder.pickedUp(name(active.id), place(active.id), ids.length),
      onDragOver: ({ active, over }) =>
        over ? t.reorder.movedTo(name(active.id), place(over.id), ids.length) : undefined,
      onDragEnd: ({ active, over }) =>
        over ? t.reorder.dropped(name(active.id), place(over.id), ids.length) : t.reorder.cancelled(name(active.id)),
      onDragCancel: ({ active }) => t.reorder.cancelled(name(active.id)),
    }
  }, [entries, ids])

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    // A click may not follow (touch, keyboard): forget the drag shortly after.
    setTimeout(() => (dragged.current = false), 400)
    if (!over || active.id === over.id) return
    onReorder(moveEntry(entries, Number(active.id), Number(over.id)))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[verticalOnly]}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t.reorder.instructions } }}
      onDragStart={() => {
        dragged.current = true
        navigator.vibrate?.(15)
      }}
      onDragEnd={onDragEnd}
      onDragCancel={() => setTimeout(() => (dragged.current = false), 400)}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul id={id} className="flex flex-col gap-2">
          {entries.map((entry) => (
            <ShowRow key={entry.tmdb_id} entry={entry} suppressClick={suppressClick} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
