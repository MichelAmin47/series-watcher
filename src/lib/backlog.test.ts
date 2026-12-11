import { describe, expect, it } from 'vitest'
import {
  activeCount,
  announcedSeason,
  clampSeason,
  groupByStatus,
  hasNewSeason,
  isStale,
  lastAiredSeason,
  localDate,
  mergeOrder,
  moveEntry,
  newSeasonEntries,
  nextPosition,
  placementPatch,
  positionChanges,
  sectionOf,
  startNextSeasonPatch,
  statusPatch,
  type BacklogEntry,
} from './backlog'
import type { Show } from './database.types'

function show(id: number, seasons: number | null = 3, extra: Partial<Show> = {}): Show {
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
    last_aired_season: seasons,
    cached_at: '2026-12-01T00:00:00Z',
    ...extra,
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
  it('is true when a later season has aired', () => {
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 2 }))).toBe(true)
  })
  it('is false when all aired seasons were watched', () => {
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 3 }))).toBe(false)
  })
  it('is false for a season that is announced but has not aired', () => {
    const announced = show(1, 4, { last_aired_season: 3, next_air_date: '2027-01-06' })
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 3, show: announced }))).toBe(false)
  })
  it('only applies to finished shows', () => {
    expect(hasNewSeason(entry(1, { status: 'watching', current_season: 1 }))).toBe(false)
  })
  it('is false while the aired season is unknown', () => {
    const unknown = show(1, 3, { last_aired_season: null })
    expect(hasNewSeason(entry(1, { status: 'done', current_season: 1, show: unknown }))).toBe(false)
  })
})

describe('The Rookie: season 8 watched, season 9 announced for 6 January', () => {
  const beforeAiring = show(7, 9, { last_aired_season: 8, next_air_date: '2027-01-06', cached_at: '2026-12-10T08:00:00Z' })
  const rookie = (s: Show, patch: Partial<BacklogEntry> = {}) =>
    entry(7, { status: 'done', current_season: 8, position: 0, show: s, ...patch })

  it('keeps season 8 when it is marked as finished', () => {
    expect(statusPatch({ current_season: 8, show: beforeAiring }, 'done')).toEqual({ status: 'done', current_season: 8 })
  })

  it('before 6 January: announced, stays in Uitgekeken', () => {
    const e = rookie(beforeAiring)
    expect(hasNewSeason(e)).toBe(false)
    expect(announcedSeason(e)).toEqual({ season: 9, airDate: '2027-01-06' })
    expect(newSeasonEntries([e], 'together')).toEqual([])
    expect(groupByStatus([e], 'together')[0]).toMatchObject({ status: 'done', entries: [e] })
    expect(isStale(beforeAiring, new Date(2026, 11, 11, 12))).toBe(false)
  })

  it('on 6 January the cached show is stale, so it is fetched again', () => {
    expect(isStale(beforeAiring, new Date(2027, 0, 5, 23, 0))).toBe(true) // TTL passed as well
    const fresh = { ...beforeAiring, cached_at: '2027-01-05T08:00:00Z' }
    expect(isStale(fresh, new Date(2027, 0, 5, 20))).toBe(false)
    expect(isStale(fresh, new Date(2027, 0, 6, 0, 30))).toBe(true)
  })

  it('after 6 January: TMDB reports season 9 as aired, so it is a new season', () => {
    const tmdb = { last_episode_to_air: { season_number: 9 }, seasons: [] }
    const afterAiring = { ...beforeAiring, last_aired_season: lastAiredSeason(tmdb), next_air_date: '2027-01-13' }
    const e = rookie(afterAiring)
    expect(hasNewSeason(e)).toBe(true)
    expect(announcedSeason(e)).toBeNull()
    expect(newSeasonEntries([e], 'together')).toEqual([e])
    expect(groupByStatus([e], 'together')).toEqual([])
    expect(startNextSeasonPatch(e)).toEqual({ status: 'watching', current_season: 9 })
  })
})

describe('announcedSeason', () => {
  it('has no date when TMDB has none', () => {
    const s = show(1, 4, { last_aired_season: 3 })
    expect(announcedSeason(entry(1, { status: 'done', current_season: 3, show: s }))).toEqual({ season: 4, airDate: null })
  })
  it('is null when nothing new is announced, or for shows not finished', () => {
    expect(announcedSeason(entry(1, { status: 'done', current_season: 3 }))).toBeNull()
    const s = show(1, 4, { last_aired_season: 3 })
    expect(announcedSeason(entry(1, { status: 'watching', current_season: 3, show: s }))).toBeNull()
  })
})

describe('lastAiredSeason', () => {
  it('takes the season of the last aired episode', () => {
    expect(lastAiredSeason({ last_episode_to_air: { season_number: 8 } })).toBe(8)
  })
  it('ignores specials and falls back to the latest regular season that started', () => {
    const details = {
      last_episode_to_air: { season_number: 0 },
      seasons: [
        { season_number: 0, air_date: '2026-12-01' },
        { season_number: 1, air_date: '2024-01-01' },
        { season_number: 2, air_date: '2025-01-01' },
        { season_number: 3, air_date: '2027-03-01' },
      ],
    }
    expect(lastAiredSeason(details, '2026-12-11')).toBe(2)
  })
  it('is 0 when nothing has aired', () => {
    expect(lastAiredSeason({ last_episode_to_air: null, seasons: [{ season_number: 1, air_date: null }] })).toBe(0)
  })
})

describe('isStale', () => {
  const now = new Date(2026, 11, 11, 12)
  it('is stale after the TTL', () => {
    expect(isStale(show(1, 3, { cached_at: '2026-12-01T00:00:00Z' }), now)).toBe(true)
    expect(isStale(show(1, 3, { cached_at: now.toISOString() }), now)).toBe(false)
  })
  it('is stale when the aired season was never fetched', () => {
    expect(isStale(show(1, 3, { cached_at: now.toISOString(), last_aired_season: null }), now)).toBe(true)
  })
  it('is stale when the next episode was due today or earlier', () => {
    const fresh = { cached_at: now.toISOString() }
    expect(isStale(show(1, 3, { ...fresh, next_air_date: localDate(now) }), now)).toBe(true)
    expect(isStale(show(1, 3, { ...fresh, next_air_date: '2026-12-01' }), now)).toBe(true)
    expect(isStale(show(1, 3, { ...fresh, next_air_date: '2026-12-12' }), now)).toBe(false)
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

  it('moves finished shows with a new season out of the finished section', () => {
    const done = groupByStatus(entries, 'together').find((s) => s.status === 'done')!
    expect(done.entries.map((e) => e.tmdb_id)).toEqual([5])
    expect(newSeasonEntries(entries, 'together').map((e) => e.tmdb_id)).toEqual([6])
    expect(newSeasonEntries(entries, 'me')).toEqual([])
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

describe('newSeasonEntries', () => {
  it('keeps the order of the finished section', () => {
    const list = [
      entry(1, { status: 'done', current_season: 1, position: 2 }),
      entry(2, { status: 'done', current_season: 3, position: 0 }),
      entry(3, { status: 'done', current_season: 2, position: 1 }),
    ]
    expect(newSeasonEntries(list, 'together').map((e) => e.tmdb_id)).toEqual([3, 1])
  })
})

describe('mergeOrder', () => {
  it('puts the reordered visible shows back around the hidden ones', () => {
    const full = [entry(1), entry(2), entry(3), entry(4)]
    // 2 is hidden (new season); 4 was dragged to the top of the visible part.
    const visible = [entry(4), entry(1), entry(3)]
    expect(mergeOrder(full, visible).map((e) => e.tmdb_id)).toEqual([4, 2, 1, 3])
  })
  it('gives unique positions to the whole section', () => {
    const list = [
      entry(1, { status: 'done', current_season: 3, position: 0 }),
      entry(2, { status: 'done', current_season: 1, position: 1 }),
      entry(3, { status: 'done', current_season: 3, position: 2 }),
    ]
    const visible = groupByStatus(list, 'together')[0].entries
    const merged = mergeOrder(sectionOf(list, list[0]), moveEntry(visible, 3, 1))
    expect(merged.map((e) => e.tmdb_id)).toEqual([3, 2, 1])
    expect(positionChanges(merged)).toEqual([
      { tmdb_id: 3, position: 0 },
      { tmdb_id: 1, position: 2 },
    ])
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
  it('keeps the season when finished', () => {
    expect(statusPatch(entry(1, { current_season: 1 }), 'done')).toEqual({ status: 'done', current_season: 1 })
  })
  it('fills an empty season with the last aired one when finished, not an announced one', () => {
    const s = show(1, 4, { last_aired_season: 3 })
    expect(statusPatch(entry(1, { show: s }), 'done')).toEqual({ status: 'done', current_season: 3 })
  })
  it('falls back to the number of seasons when nothing is known to have aired', () => {
    expect(statusPatch(entry(1, { show: show(1, 4, { last_aired_season: null }) }), 'done')).toEqual({
      status: 'done',
      current_season: 4,
    })
    expect(statusPatch(entry(1, { show: show(1, null) }), 'done')).toEqual({ status: 'done', current_season: null })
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
