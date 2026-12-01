import { describe, expect, it } from 'vitest'
import {
  activeCount,
  clampSeason,
  groupByStatus,
  hasNewSeason,
  moveEntry,
  nextPosition,
  placementPatch,
  positionChanges,
  statusPatch,
  type BacklogEntry,
} from './backlog'
import type { Show } from './database.types'

function show(id: number, seasons: number | null = 3): Show {
  return {
    tmdb_id: id,
    name: `Show ${id}`,
    original_name: null,
    first_air_year: 2020,
    poster_path: null,
    overview: null,
    number_of_seasons: seasons,
    tmdb_status: 'Returning Series',
    next_air_date: null,
    cached_at: '2026-12-01T00:00:00Z',
  }
}

function entry(id: number, patch: Partial<BacklogEntry> = {}): BacklogEntry {
  return {
    household_id: 'h',
    tmdb_id: id,
    audience: 'together',
    status: 'want',
    current_season: null,
    position: null,
    added_at: `2026-01-${String(id).padStart(2, '0')}T00:00:00Z`,
    updated_at: `2026-02-${String(id).padStart(2, '0')}T00:00:00Z`,
    show: show(id),
    ...patch,
  }
}

describe('hasNewSeason', () => {
  it('is true when a finished show got more seasons', () => {
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 2 }))).toBe(true)
  })
  it('is false when all seasons were watched', () => {
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 3 }))).toBe(false)
  })
  it('only applies to finished shows', () => {
    expect(hasNewSeason(entry(1, { status: 'watching', current_season: 1 }))).toBe(false)
  })
  it('is false when the season count is unknown', () => {
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 1, show: show(1, null) }))).toBe(false)
  })
})

describe('groupByStatus', () => {
  const entries = [
    entry(1, { position: 1 }),
    entry(2, { status: 'watching', current_season: 1, position: 0 }),
    entry(3, { position: 0 }),
    entry(4, { audience: 'me', position: 0 }),
    entry(5, { status: 'done', current_season: 3, position: 0 }),
    entry(6, { status: 'done', current_season: 1, position: 1 }),
  ]

  it('filters by audience and orders the sections', () => {
    const sections = groupByStatus(entries, 'together')
    expect(sections.map((s) => s.status)).toEqual(['watching', 'want', 'done'])
    expect(groupByStatus(entries, 'me').map((s) => s.entries.map((e) => e.tmdb_id))).toEqual([[4]])
  })

  it('follows the manual position', () => {
    const want = groupByStatus(entries, 'together').find((s) => s.status === 'want')!
    expect(want.entries.map((e) => e.tmdb_id)).toEqual([3, 1])
  })

  it('does not move finished shows with a new season to the top', () => {
    const done = groupByStatus(entries, 'together').find((s) => s.status === 'done')!
    expect(done.entries.map((e) => e.tmdb_id)).toEqual([5, 6])
    expect(hasNewSeason(done.entries[1])).toBe(true)
  })

  it('puts rows without a position at the bottom, in the order they were added', () => {
    const list = [entry(7), entry(8, { position: 5 }), entry(2), entry(9, { position: 0 })]
    expect(groupByStatus(list, 'together')[0].entries.map((e) => e.tmdb_id)).toEqual([9, 8, 2, 7])
  })

  it('falls back to the order added when positions tie', () => {
    const list = [entry(3, { position: 0 }), entry(1, { position: 0 })]
    expect(groupByStatus(list, 'together')[0].entries.map((e) => e.tmdb_id)).toEqual([1, 3])
  })
})

describe('nextPosition', () => {
  const entries = [
    entry(1, { position: 0 }),
    entry(2, { position: 4 }),
    entry(3, { position: null }),
    entry(4, { position: 9, audience: 'me' }),
    entry(5, { position: 7, status: 'watching' }),
  ]
  it('is one past the highest position in the section', () => {
    expect(nextPosition(entries, 'together', 'want')).toBe(5)
    expect(nextPosition(entries, 'me', 'want')).toBe(10)
  })
  it('is 0 for an empty section', () => {
    expect(nextPosition(entries, 'me', 'done')).toBe(0)
  })
  it('ignores the show being moved', () => {
    expect(nextPosition(entries, 'together', 'want', 2)).toBe(1)
  })
})

describe('placementPatch', () => {
  const entries = [entry(1, { position: 0 }), entry(2, { status: 'watching', position: 3 })]
  it('moves a show to the bottom of its new status section', () => {
    expect(placementPatch(entries, entries[0], { status: 'watching' })).toEqual({ position: 4 })
  })
  it('moves a show to the bottom of the other audience', () => {
    expect(placementPatch(entries, entries[0], { audience: 'me' })).toEqual({ position: 0 })
  })
  it('keeps the position when the section stays the same', () => {
    expect(placementPatch(entries, entries[0], { current_season: 2 })).toEqual({})
    expect(placementPatch(entries, entries[0], { status: 'want' })).toEqual({})
  })
})

describe('moveEntry', () => {
  const list = [entry(1), entry(2), entry(3), entry(4)]
  const ids = (l: BacklogEntry[]) => l.map((e) => e.tmdb_id)
  it('moves down', () => {
    expect(ids(moveEntry(list, 1, 3))).toEqual([2, 3, 1, 4])
  })
  it('moves up', () => {
    expect(ids(moveEntry(list, 4, 2))).toEqual([1, 4, 2, 3])
  })
  it('leaves the list alone for unknown ids or no move', () => {
    expect(moveEntry(list, 1, 1)).toBe(list)
    expect(moveEntry(list, 1, 99)).toBe(list)
  })
})

describe('positionChanges', () => {
  it('returns only the rows whose position changes', () => {
    const ordered = [
      { tmdb_id: 2, position: 1 },
      { tmdb_id: 1, position: 0 },
      { tmdb_id: 3, position: 2 },
    ]
    expect(positionChanges(ordered)).toEqual([
      { tmdb_id: 2, position: 0 },
      { tmdb_id: 1, position: 1 },
    ])
  })
  it('numbers rows without a position', () => {
    expect(positionChanges([{ tmdb_id: 5, position: null }])).toEqual([{ tmdb_id: 5, position: 0 }])
  })
})

describe('statusPatch', () => {
  it('starts at season 1', () => {
    expect(statusPatch(entry(1), 'watching')).toEqual({ status: 'watching', current_season: 1 })
  })
  it('keeps the season when already watching', () => {
    expect(statusPatch(entry(1, { current_season: 2 }), 'watching')).toEqual({ status: 'watching', current_season: 2 })
  })
  it('marks all known seasons as watched when finished', () => {
    expect(statusPatch(entry(1, { current_season: 1 }), 'done')).toEqual({ status: 'done', current_season: 3 })
  })
  it('keeps the season when finishing a show with unknown season count', () => {
    expect(statusPatch(entry(1, { current_season: 2, show: show(1, null) }), 'done')).toEqual({
      status: 'done',
      current_season: 2,
    })
  })
  it('clears the season when moved back to the wish list', () => {
    expect(statusPatch(entry(1, { current_season: 2 }), 'want')).toEqual({ status: 'want', current_season: null })
  })
  it('leaves the season alone when dropped', () => {
    expect(statusPatch(entry(1, { current_season: 2 }), 'dropped')).toEqual({ status: 'dropped' })
  })
})

describe('clampSeason', () => {
  it('stays between 1 and the total', () => {
    expect(clampSeason(0, 3)).toBe(1)
    expect(clampSeason(5, 3)).toBe(3)
    expect(clampSeason(2, 3)).toBe(2)
  })
  it('has no upper limit when the total is unknown', () => {
    expect(clampSeason(9, null)).toBe(9)
  })
})

describe('activeCount', () => {
  it('counts watching and wanted shows per audience', () => {
    const entries = [entry(1), entry(2, { status: 'watching' }), entry(3, { status: 'done' }), entry(4, { audience: 'me' })]
    expect(activeCount(entries, 'together')).toBe(2)
    expect(activeCount(entries, 'me')).toBe(1)
  })
})
