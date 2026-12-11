import type { Audience, BacklogItem, BacklogPatch, Show, Status } from './database.types'

/** A backlog row joined with its show. */
export type BacklogEntry = BacklogItem & { show: Show }

/** The order of the sections on the list page. */
export const STATUS_ORDER: Status[] = ['watching', 'want', 'done', 'dropped']

/** Sections that are always visible; the others sit behind a toggle. */
export const ACTIVE_STATUSES: ReadonlySet<Status> = new Set(['watching', 'want'])

export type Section = { status: Status; entries: BacklogEntry[] }

const DAY = 24 * 60 * 60 * 1000
/** Cached show data (seasons, next air date) is refreshed after this long. */
export const SHOW_TTL = 3 * DAY

/** "2027-01-06" for the given moment, in the local time zone. */
export function localDate(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * Whether a cached show should be fetched from TMDB again: it is older than
 * the TTL, it was cached before `last_aired_season` existed, or its next
 * episode was due today or earlier (so something aired since the last fetch).
 */
export function isStale(
  show: Pick<Show, 'cached_at' | 'last_aired_season' | 'next_air_date'>,
  now: Date = new Date(),
): boolean {
  if (now.getTime() - Date.parse(show.cached_at) > SHOW_TTL) return true
  if (show.last_aired_season === null) return true
  return show.next_air_date !== null && show.next_air_date <= localDate(now)
}

/** The parts of TMDB's tv/{id} that say which seasons have aired. */
export type TmdbAiring = {
  last_episode_to_air?: { season_number?: number | null } | null
  seasons?: { season_number: number; air_date: string | null }[] | null
}

/**
 * The last regular season with an aired episode, or 0 when none has aired.
 * Specials (season 0) are ignored: when the last aired episode is a special,
 * the latest regular season that has started is used instead.
 */
export function lastAiredSeason(details: TmdbAiring, today: string = localDate()): number {
  const last = details.last_episode_to_air?.season_number
  if (last && last > 0) return last
  let started = 0
  for (const s of details.seasons ?? []) {
    if (s.season_number > started && s.air_date && s.air_date <= today) started = s.season_number
  }
  return started
}

type SeasonInfo = Pick<BacklogEntry, 'status' | 'current_season'> & {
  show: Pick<Show, 'number_of_seasons' | 'last_aired_season' | 'next_air_date'>
}

/** A finished show (status `done`) with an aired season after the last one watched. */
export function hasNewSeason(entry: SeasonInfo): boolean {
  const aired = entry.show.last_aired_season
  if (entry.status !== 'done' || !entry.current_season || aired === null) return false
  return aired > entry.current_season
}

/**
 * A finished show whose next season TMDB already counts but has not started
 * airing: the season number and its first air date when known. Null otherwise.
 */
export function announcedSeason(entry: SeasonInfo): { season: number; airDate: string | null } | null {
  const { number_of_seasons: total, last_aired_season: aired, next_air_date } = entry.show
  const current = entry.current_season
  if (entry.status !== 'done' || !current || !total || aired === null) return null
  if (total <= current || aired > current) return null
  return { season: current + 1, airDate: next_air_date }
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

/**
 * Splits the entries for one audience into status sections, in display order.
 * Finished shows with a new season are left out (see `newSeasonEntries`), and
 * so are empty sections.
 */
export function groupByStatus(entries: BacklogEntry[], audience: Audience): Section[] {
  return STATUS_ORDER.map((status) => ({
    status,
    entries: entries
      .filter((e) => e.audience === audience && e.status === status && !hasNewSeason(e))
      .sort(compareEntries),
  })).filter((section) => section.entries.length > 0)
}

/** The finished shows of one audience with a new season, in their order from the finished section. */
export function newSeasonEntries(entries: BacklogEntry[], audience: Audience): BacklogEntry[] {
  return entries.filter((e) => e.audience === audience && hasNewSeason(e)).sort(compareEntries)
}

/** The whole section (audience and status) a show belongs to, in manual order, hidden shows included. */
export function sectionOf(entries: BacklogEntry[], entry: Pick<BacklogEntry, 'audience' | 'status'>): BacklogEntry[] {
  return entries.filter((e) => e.audience === entry.audience && e.status === entry.status).sort(compareEntries)
}

/**
 * Puts a reordered visible part of a section back into the whole section:
 * the visible shows take their new order in the slots they held, the hidden
 * ones (finished shows with a new season) keep theirs. So positions stay
 * unique and the hidden shows return to the same place.
 */
export function mergeOrder<T extends { tmdb_id: number }>(full: T[], visible: T[]): T[] {
  const ids = new Set(visible.map((e) => e.tmdb_id))
  let next = 0
  return full.map((e) => (ids.has(e.tmdb_id) ? visible[next++] : e))
}

/**
 * What else changes when the status is changed, so the season stays sensible:
 * starting a show starts at season 1, finishing it keeps the season (or, when
 * there is none, takes the last aired season), and putting it back on the
 * wish list clears the season.
 *
 * Finishing does not jump to `number_of_seasons`: TMDB counts announced
 * seasons there, and marking those as watched would hide them once they air.
 */
export function statusPatch(
  entry: Pick<BacklogEntry, 'current_season'> & { show: Pick<Show, 'number_of_seasons' | 'last_aired_season'> },
  status: Status,
): BacklogPatch {
  switch (status) {
    case 'want':
      return { status, current_season: null }
    case 'watching':
      return { status, current_season: entry.current_season ?? 1 }
    case 'done': {
      if (entry.current_season) return { status, current_season: entry.current_season }
      const aired = entry.show.last_aired_season
      return { status, current_season: aired || entry.show.number_of_seasons || null }
    }
    case 'dropped':
      return { status }
  }
}

/** The change that starts the new season of a finished show: watching, one season on. */
export function startNextSeasonPatch(entry: Pick<BacklogEntry, 'current_season'>): BacklogPatch {
  return { status: 'watching', current_season: (entry.current_season ?? 0) + 1 }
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
