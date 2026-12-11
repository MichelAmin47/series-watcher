/**
 * An in-memory stand-in for Supabase (PostgREST, auth and the `series-tmdb`
 * Edge Function), so the browser tests run against the real production build
 * without ever reaching the hosted project. Every request to the Supabase URL
 * is answered here; any other request that leaves localhost is aborted.
 */
import { readFileSync } from 'node:fs'
import type { BrowserContext, Route } from '@playwright/test'

/** The Supabase URL baked into the production build. */
export const SUPABASE_URL = readFileSync(new URL('../.env.production', import.meta.url), 'utf8').match(
  /^VITE_SUPABASE_URL=(.+)$/m,
)![1].trim()
const PROJECT_REF = new URL(SUPABASE_URL).hostname.split('.')[0]

export const HOUSEHOLD = 'h1'
const USER = { id: 'u1', email: 'test@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }

export type Show = {
  tmdb_id: number
  name: string
  original_name: string | null
  first_air_year: number | null
  poster_path: string | null
  overview: string | null
  number_of_seasons: number | null
  tmdb_status: string | null
  next_air_date: string | null
  last_aired_season: number | null
  cached_at: string
}
export type Row = {
  household_id: string
  tmdb_id: number
  audience: 'me' | 'together'
  status: 'want' | 'watching' | 'done' | 'dropped'
  current_season: number | null
  position: number | null
  added_at: string
  updated_at: string
}
export type Request = { method: string; table: string; id?: number; body?: unknown }

export function show(id: number, name: string, seasons: number | null = 3, extra: Partial<Show> = {}): Show {
  return {
    tmdb_id: id,
    name,
    original_name: null,
    first_air_year: 2020,
    poster_path: null,
    overview: `About ${name}.`,
    number_of_seasons: seasons,
    tmdb_status: 'Returning Series',
    next_air_date: null,
    last_aired_season: seasons,
    // Fresh, so the app does not refresh them in the background.
    cached_at: new Date().toISOString(),
    ...extra,
  }
}

export function row(id: number, status: Row['status'], position: number | null, extra: Partial<Row> = {}): Row {
  return {
    household_id: HOUSEHOLD,
    tmdb_id: id,
    audience: 'together',
    status,
    current_season: status === 'want' ? null : 1,
    position,
    added_at: `2026-01-${String(id % 28 + 1).padStart(2, '0')}T00:00:00Z`,
    updated_at: '2026-02-01T00:00:00Z',
    ...extra,
  }
}

/** A household with shows in every section, plus enough to make the list scroll on a phone. */
export function defaultData(): { shows: Show[]; rows: Row[] } {
  const shows = [
    show(1, 'Alpha'), show(2, 'Bravo'), show(3, 'Charlie'), show(4, 'Delta'),
    show(10, 'Watching One'), show(11, 'Watching Two'),
    show(20, 'Done Old'), show(21, 'Done New Season'), show(30, 'Dropped Show'), show(40, 'Ik Show'),
  ]
  const rows = [
    row(1, 'want', 0), row(2, 'want', 1), row(3, 'want', 2), row(4, 'want', 3),
    row(10, 'watching', 0), row(11, 'watching', 1),
    row(20, 'done', 0, { current_season: 3 }), row(21, 'done', 1, { current_season: 1 }),
    row(30, 'dropped', 0),
    row(40, 'want', 0, { audience: 'me' }),
  ]
  for (let i = 0; i < 10; i++) {
    shows.push(show(100 + i, `Filler ${i}`))
    rows.push(row(100 + i, 'want', 4 + i))
  }
  return { shows, rows }
}

/** A TMDB `tv/{id}` response, as `series-tmdb` passes it on. */
export type TmdbShow = {
  id: number
  name: string
  original_name: string
  first_air_date: string
  poster_path: string | null
  overview: string
  number_of_seasons: number
  status: string
  next_episode_to_air: { air_date: string } | null
  last_episode_to_air: { season_number: number } | null
}

/** What `series-tmdb` returns for `search/tv` and `tv/{id}`. */
function defaultTmdb(): TmdbShow[] {
  return [
    { id: 500, name: 'Echo', original_name: 'Echo', first_air_date: '2024-03-01', poster_path: null, overview: 'A new show.',
      number_of_seasons: 2, status: 'Returning Series', next_episode_to_air: null, last_episode_to_air: { season_number: 2 } },
  ]
}

export class MockBackend {
  shows: Show[]
  rows: Row[]
  /** The shows `series-tmdb` knows; `search/tv` returns all of them. */
  tmdb: TmdbShow[] = defaultTmdb()
  /** Every `tv/{id}` the app fetched, in order. */
  tmdbFetches: number[] = []
  /** Every write the app sent, in order. */
  writes: Request[] = []
  /** When set, writes to `series_backlog` fail with a 500. */
  failWrites = false

  constructor(data = defaultData()) {
    this.shows = data.shows
    this.rows = data.rows
  }

  backlogFor(id: number): Row | undefined {
    return this.rows.find((r) => r.tmdb_id === id)
  }

  /** Signs the browser in and routes all network traffic. */
  async attach(context: BrowserContext, { signedIn = true } = {}) {
    if (signedIn) {
      const key = `sb-${PROJECT_REF}-auth-token`
      const session = {
        access_token: 'test', refresh_token: 'test', token_type: 'bearer', expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER,
      }
      await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(session)])
    }
    // Nothing may leave the machine except through the mock.
    await context.route(
      (url) => url.hostname !== 'localhost' && url.hostname !== '127.0.0.1',
      (route) => route.abort('blockedbyclient'),
    )
    await context.route(`${SUPABASE_URL}/**`, (route) => this.handle(route))
  }

  private async handle(route: Route) {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    const eq = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, '')

    if (url.pathname.startsWith('/auth/')) return json(url.pathname.endsWith('/user') ? USER : {})

    if (url.pathname === '/functions/v1/series-tmdb') {
      const { path } = req.postDataJSON() as { path: string }
      if (path === 'search/tv') return json({ results: this.tmdb })
      const found = this.tmdb.find((s) => `tv/${s.id}` === path)
      if (found) this.tmdbFetches.push(found.id)
      return found ? json(found) : json({ message: 'not found' }, 404)
    }

    const table = url.pathname.replace('/rest/v1/', '')
    const id = eq('tmdb_id') ? Number(eq('tmdb_id')) : undefined

    if (table === 'household_members') return json([{ household_id: HOUSEHOLD }])

    if (table === 'shows') {
      if (method === 'GET') {
        const found = this.shows.filter((s) => id === undefined || s.tmdb_id === id)
        return wantsObject ? json(found[0] ?? null, found[0] ? 200 : 406) : json(found)
      }
      const body = [req.postDataJSON()].flat() as Show[]
      for (const s of body) this.shows = [...this.shows.filter((x) => x.tmdb_id !== s.tmdb_id), s]
      return json(body)
    }

    if (table === 'series_backlog') {
      if (method === 'GET') {
        return json(this.rows.map((r) => ({ ...r, show: this.shows.find((s) => s.tmdb_id === r.tmdb_id) })))
      }
      const body = req.postDataJSON() as Partial<Row> | null
      this.writes.push({ method, table, id: id ?? body?.tmdb_id, body })
      if (this.failWrites) return json({ message: 'mock failure' }, 500)
      if (method === 'PATCH') {
        Object.assign(this.backlogFor(id!)!, body)
        return route.fulfill({ status: 204, body: '' })
      }
      if (method === 'DELETE') {
        this.rows = this.rows.filter((r) => r.tmdb_id !== id)
        return route.fulfill({ status: 204, body: '' })
      }
      if (method === 'POST') {
        const created: Row = { ...row(body!.tmdb_id!, 'want', null), added_at: new Date().toISOString(), ...body }
        this.rows = [...this.rows.filter((r) => r.tmdb_id !== created.tmdb_id), created]
        return json(wantsObject ? created : [created], 201)
      }
    }

    return json({ message: `mock: unhandled ${method} ${url.pathname}` }, 404)
  }
}
