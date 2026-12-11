import { t } from '../i18n/strings'
import { announcedSeason, type BacklogEntry } from './backlog'
import type { Show } from './database.types'

/** "12 mrt" for this year, "12 mrt 2027" otherwise. */
export function shortDate(iso: string, now = new Date()): string {
  const date = new Date(`${iso}T12:00:00`)
  const sameYear = date.getFullYear() === now.getFullYear()
  return date.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Whether TMDB still expects new episodes. */
export function tmdbStatusLabel(status: string | null): string | null {
  if (!status) return null
  if (status === 'Ended') return t.tmdbStatus.ended
  if (status === 'Canceled') return t.tmdbStatus.canceled
  return t.tmdbStatus.running
}

/** One line about where we are with a show, or null when there is nothing to say. */
export function seasonLine(entry: Pick<BacklogEntry, 'status' | 'current_season' | 'show'>): string | null {
  const total = entry.show.number_of_seasons
  if (entry.status === 'watching' && entry.current_season) {
    return total ? t.season.of(entry.current_season, total) : t.season.current(entry.current_season)
  }
  if ((entry.status === 'done' || entry.status === 'dropped') && entry.current_season) {
    return t.season.upTo(entry.current_season)
  }
  return total ? t.season.seasons(total) : null
}

/** The next announced air date, only when it is today or later. */
export function upcomingAirDate(show: Show, today = new Date().toISOString().slice(0, 10)): string | null {
  return show.next_air_date && show.next_air_date >= today ? show.next_air_date : null
}

/**
 * For a finished show whose next season is announced but not airing yet:
 * "Seizoen 9 vanaf 6 jan", or "Seizoen 9 aangekondigd" without a date.
 */
export function announcedLabel(entry: Parameters<typeof announcedSeason>[0], now = new Date()): string | null {
  const announced = announcedSeason(entry)
  if (!announced) return null
  return announced.airDate
    ? t.season.announcedFrom(announced.season, shortDate(announced.airDate, now))
    : t.season.announced(announced.season)
}
