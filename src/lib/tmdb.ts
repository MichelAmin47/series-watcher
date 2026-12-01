import type { Show, ShowInsert } from './database.types'
import { supabase } from './supabase'

/** The subset of a TMDB TV search result the app uses. */
export type TmdbShowSummary = {
  id: number
  name: string
  original_name: string
  first_air_date: string
  poster_path: string | null
  overview: string
}

type TmdbShowDetails = {
  id: number
  name: string
  original_name: string
  first_air_date: string | null
  poster_path: string | null
  overview: string
  number_of_seasons: number | null
  status: string | null
  next_episode_to_air: { air_date: string | null } | null
}

const DAY = 24 * 60 * 60 * 1000
/** Cached show data (seasons, next air date) is refreshed after this long. */
export const SHOW_TTL = 3 * DAY

/** Calls the `series-tmdb` Edge Function, which proxies TMDB's TV endpoints. */
async function tmdb<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('series-tmdb', { body: { path, params } })
  if (error) throw error
  return data as T
}

export function airYear(date: string | null | undefined): number | null {
  const year = Number.parseInt((date ?? '').slice(0, 4), 10)
  return Number.isFinite(year) ? year : null
}

export function posterUrl(posterPath: string | null, size: 'w154' | 'w342' | 'w500' = 'w342'): string | null {
  return posterPath ? `https://image.tmdb.org/t/p/${size}${posterPath}` : null
}

const searchCache = new Map<string, TmdbShowSummary[]>()

export async function searchShows(query: string): Promise<TmdbShowSummary[]> {
  const key = query.trim().toLowerCase()
  const cached = searchCache.get(key)
  if (cached) return cached
  const data = await tmdb<{ results: TmdbShowSummary[] }>('search/tv', { query: query.trim() })
  const results = data.results.map((s) => ({
    id: s.id,
    name: s.name,
    original_name: s.original_name,
    first_air_date: s.first_air_date ?? '',
    poster_path: s.poster_path,
    overview: s.overview ?? '',
  }))
  searchCache.set(key, results)
  return results
}

export function toShowRow(details: TmdbShowDetails): ShowInsert {
  return {
    tmdb_id: details.id,
    name: details.name,
    original_name: details.original_name || null,
    first_air_year: airYear(details.first_air_date),
    poster_path: details.poster_path,
    overview: details.overview || null,
    number_of_seasons: details.number_of_seasons ?? null,
    tmdb_status: details.status ?? null,
    next_air_date: details.next_episode_to_air?.air_date ?? null,
    cached_at: new Date().toISOString(),
  }
}

export function isStale(show: Show, now = Date.now()): boolean {
  return now - Date.parse(show.cached_at) > SHOW_TTL
}

/**
 * Fetches shows from TMDB and upserts them into the shared `shows` cache.
 * Ids that fail to load are left out of the result.
 */
export async function refreshShows(tmdbIds: number[]): Promise<Show[]> {
  if (tmdbIds.length === 0) return []
  const fetched = (
    await Promise.allSettled(tmdbIds.map((id) => tmdb<TmdbShowDetails>(`tv/${id}`)))
  ).flatMap((r) => (r.status === 'fulfilled' ? [toShowRow(r.value)] : []))
  if (fetched.length === 0) return []
  const saved = await supabase.from('shows').upsert(fetched).select()
  if (saved.error) throw saved.error
  return saved.data
}

/** One show, from the cache when fresh, otherwise from TMDB. */
export async function getShow(tmdbId: number): Promise<Show> {
  const { data, error } = await supabase.from('shows').select('*').eq('tmdb_id', tmdbId).maybeSingle()
  if (error) throw error
  if (data && !isStale(data)) return data
  const [fresh] = await refreshShows([tmdbId])
  if (fresh) return fresh
  if (data) return data
  throw new Error(`Show ${tmdbId} not found`)
}
