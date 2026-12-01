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

function compareEntries(status: Status) {
  return (a: BacklogEntry, b: BacklogEntry) => {
    if (status === 'done') {
      // New seasons first, then the most recently changed.
      const fresh = Number(hasNewSeason(b)) - Number(hasNewSeason(a))
      if (fresh !== 0) return fresh
    }
    // `want` keeps the order things were added in (oldest first, like a queue);
    // everything else shows the most recently changed first.
    if (status === 'want') return a.added_at.localeCompare(b.added_at)
    return b.updated_at.localeCompare(a.updated_at)
  }
}

/** Splits the entries for one audience into status sections, in display order. Empty sections are left out. */
export function groupByStatus(entries: BacklogEntry[], audience: Audience): Section[] {
  return STATUS_ORDER.map((status) => ({
    status,
    entries: entries.filter((e) => e.audience === audience && e.status === status).sort(compareEntries(status)),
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
