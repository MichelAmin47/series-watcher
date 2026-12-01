import type { Audience, BacklogItem, BacklogPatch, Show, Status } from './database.types'

/** A backlog row joined with its show. */
export type BacklogEntry = BacklogItem & { show: Show }

/** The order of the sections on the list page. */
export const STATUS_ORDER: Status[] = ['watching', 'want', 'done', 'dropped']

/** Sections that are always visible; the others sit behind a toggle. */
export const ACTIVE_STATUSES: ReadonlySet<Status> = new Set(['watching', 'want'])

export type Section = { status: Status; entries: BacklogEntry[] }

/**
 * A finished show (status `done`) whose last watched season is behind the
 * number of seasons TMDB now knows about.
 */
export function hasNewSeason(entry: Pick<BacklogEntry, 'status' | 'current_season' | 'show'>): boolean {
  const total = entry.show.number_of_seasons
  if (entry.status !== 'done' || !total || !entry.current_season) return false
  return total > entry.current_season
}

/**
 * The manual order: by `position`, rows without one at the bottom, ties (and
 * rows without a position) in the order they were added.
 */
export function compareEntries(a: BacklogEntry, b: BacklogEntry): number {
  if (a.position !== b.position) {
    if (a.position === null) return 1
    if (b.position === null) return -1
    return a.position - b.position
  }
  return a.added_at.localeCompare(b.added_at) || a.tmdb_id - b.tmdb_id
}

/** Splits the entries for one audience into status sections, in display order. Empty sections are left out. */
export function groupByStatus(entries: BacklogEntry[], audience: Audience): Section[] {
  return STATUS_ORDER.map((status) => ({
    status,
    entries: entries.filter((e) => e.audience === audience && e.status === status).sort(compareEntries),
  })).filter((section) => section.entries.length > 0)
}

/**
 * What else changes when the status is changed, so the season stays sensible:
 * starting a show starts at season 1, finishing it means all seasons known so
 * far were watched, and putting it back on the wish list clears the season.
 */
export function statusPatch(entry: Pick<BacklogEntry, 'current_season' | 'show'>, status: Status): BacklogPatch {
  const total = entry.show.number_of_seasons
  switch (status) {
    case 'want':
      return { status, current_season: null }
    case 'watching':
      return { status, current_season: entry.current_season ?? 1 }
    case 'done':
      return { status, current_season: total ? Math.max(total, entry.current_season ?? 0) : entry.current_season }
    case 'dropped':
      return { status }
  }
}

/** Keeps the season between 1 and the number of seasons, when that is known. */
export function clampSeason(season: number, total: number | null): number {
  const upper = total && total > 0 ? total : Number.POSITIVE_INFINITY
  return Math.min(Math.max(1, Math.round(season)), upper)
}

/** Counts the entries per audience that are still on the active list. */
export function activeCount(entries: BacklogEntry[], audience: Audience): number {
  return entries.filter((e) => e.audience === audience && ACTIVE_STATUSES.has(e.status)).length
}

/** The position that puts a show at the bottom of a section. `exceptId` is left out (the show being moved). */
export function nextPosition(entries: BacklogEntry[], audience: Audience, status: Status, exceptId?: number): number {
  let max = -1
  for (const e of entries) {
    if (e.audience !== audience || e.status !== status || e.tmdb_id === exceptId) continue
    if (e.position !== null && e.position > max) max = e.position
  }
  return max + 1
}

/**
 * The extra fields an update needs so the order stays right: a show that
 * changes section (status or audience) goes to the bottom of the new section.
 */
export function placementPatch(
  entries: BacklogEntry[],
  entry: Pick<BacklogEntry, 'tmdb_id' | 'audience' | 'status'>,
  patch: BacklogPatch,
): { position?: number } {
  const audience = patch.audience ?? entry.audience
  const status = patch.status ?? entry.status
  if (audience === entry.audience && status === entry.status) return {}
  return { position: nextPosition(entries, audience, status, entry.tmdb_id) }
}

/** Moves the show `activeId` to where `overId` is, like dragging it there. Returns a new array. */
export function moveEntry<T extends { tmdb_id: number }>(ordered: T[], activeId: number, overId: number): T[] {
  const from = ordered.findIndex((e) => e.tmdb_id === activeId)
  const to = ordered.findIndex((e) => e.tmdb_id === overId)
  if (from < 0 || to < 0 || from === to) return ordered
  const next = ordered.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export type PositionChange = { tmdb_id: number; position: number }

/** Numbers a section 0, 1, 2, ... in the given order and returns only the rows whose position changes. */
export function positionChanges(ordered: Pick<BacklogEntry, 'tmdb_id' | 'position'>[]): PositionChange[] {
  return ordered.flatMap((e, position) => (e.position === position ? [] : [{ tmdb_id: e.tmdb_id, position }]))
}
