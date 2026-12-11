import { describe, expect, it } from 'vitest'
import type { BacklogEntry } from './backlog'
import { announcedLabel, seasonLine } from './format'

type Info = Parameters<typeof announcedLabel>[0]

const rookie = (show: Partial<Info['show']>): Info => ({
  status: 'done',
  current_season: 8,
  show: { number_of_seasons: 9, last_aired_season: 8, next_air_date: null, ...show },
})

describe('announcedLabel', () => {
  const now = new Date(2026, 11, 11)
  it('says when the announced season starts', () => {
    expect(announcedLabel(rookie({ next_air_date: '2027-01-06' }), now)).toBe('Seizoen 9 vanaf 6 jan 2027')
    expect(announcedLabel(rookie({ next_air_date: '2026-12-20' }), now)).toBe('Seizoen 9 vanaf 20 dec')
  })
  it('says it is announced when there is no date', () => {
    expect(announcedLabel(rookie({}), now)).toBe('Seizoen 9 aangekondigd')
  })
  it('says nothing once the season has aired (it is a new season then)', () => {
    expect(announcedLabel(rookie({ last_aired_season: 9, next_air_date: '2027-01-13' }), now)).toBeNull()
  })
})

describe('seasonLine', () => {
  it('keeps "Gezien t/m" at the last watched season for a finished show', () => {
    const e = { ...rookie({ next_air_date: '2027-01-06' }) } as Pick<BacklogEntry, 'status' | 'current_season' | 'show'>
    expect(seasonLine(e)).toBe('Gezien t/m seizoen 8')
  })
})
