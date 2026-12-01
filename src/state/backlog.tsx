import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { BacklogEntry } from '../lib/backlog'
import type { Audience, BacklogPatch, Show } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { getShow, isStale, refreshShows } from '../lib/tmdb'

type BacklogState = {
  loading: boolean
  error: string | null
  /** Null when the account is not a member of any household. */
  householdId: string | null
  entries: BacklogEntry[]
  refresh: () => Promise<void>
  add: (tmdbId: number, audience: Audience) => Promise<void>
  update: (tmdbId: number, patch: BacklogPatch) => Promise<void>
  remove: (tmdbId: number) => Promise<void>
}

const BacklogContext = createContext<BacklogState | null>(null)

/** At most this many stale shows are re-fetched from TMDB per app start. */
const REFRESH_BATCH = 15

function messageOf(e: unknown): string {
  // Supabase errors are plain objects with a `message`, not always `Error`s.
  const message = (e as { message?: unknown } | null)?.message
  return typeof message === 'string' ? message : String(e)
}

async function loadBacklog(userId: string): Promise<{ householdId: string | null; entries: BacklogEntry[] }> {
  const membership = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .order('created_at')
    .limit(1)
  if (membership.error) throw membership.error
  const householdId = membership.data[0]?.household_id ?? null
  if (!householdId) return { householdId, entries: [] }

  const rows = await supabase.from('series_backlog').select('*, show:shows(*)').eq('household_id', householdId)
  if (rows.error) throw rows.error
  return { householdId, entries: rows.data as BacklogEntry[] }
}

export function BacklogProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [householdId, setHouseholdId] = useState<string | null>(null)
  const [entries, setEntries] = useState<BacklogEntry[]>([])

  const refresh = useCallback(async () => {
    try {
      const data = await loadBacklog(userId)
      setHouseholdId(data.householdId)
      setEntries(data.entries)
      setError(null)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Season counts and air dates change: quietly refresh stale shows in the
  // background, a batch at a time. A failure just keeps the old data.
  const [refreshedOnce, setRefreshedOnce] = useState(false)
  useEffect(() => {
    if (loading || refreshedOnce || entries.length === 0) return
    setRefreshedOnce(true)
    const stale = entries
      .filter((e) => isStale(e.show) && e.status !== 'dropped')
      .slice(0, REFRESH_BATCH)
      .map((e) => e.tmdb_id)
    if (stale.length === 0) return
    refreshShows(stale)
      .then((shows) => {
        const byId = new Map(shows.map((s) => [s.tmdb_id, s]))
        setEntries((current) => current.map((e) => (byId.has(e.tmdb_id) ? { ...e, show: byId.get(e.tmdb_id)! } : e)))
      })
      .catch(() => {})
  }, [loading, refreshedOnce, entries])

  const add = useCallback(
    async (tmdbId: number, audience: Audience) => {
      if (!householdId) throw new Error('No household')
      // The backlog row references `shows`, so the show goes in first.
      const show: Show = await getShow(tmdbId)
      const row = await supabase
        .from('series_backlog')
        .upsert({ household_id: householdId, tmdb_id: tmdbId, audience, updated_at: new Date().toISOString() })
        .select()
        .single()
      if (row.error) throw row.error
      const entry: BacklogEntry = { ...row.data, show }
      setEntries((current) => [...current.filter((e) => e.tmdb_id !== tmdbId), entry])
    },
    [householdId],
  )

  const update = useCallback(
    async (tmdbId: number, patch: BacklogPatch) => {
      if (!householdId) throw new Error('No household')
      const updated_at = new Date().toISOString()
      const row = await supabase
        .from('series_backlog')
        .update({ ...patch, updated_at })
        .eq('household_id', householdId)
        .eq('tmdb_id', tmdbId)
      if (row.error) throw row.error
      setEntries((current) => current.map((e) => (e.tmdb_id === tmdbId ? { ...e, ...patch, updated_at } : e)))
    },
    [householdId],
  )

  const remove = useCallback(
    async (tmdbId: number) => {
      if (!householdId) throw new Error('No household')
      const row = await supabase.from('series_backlog').delete().eq('household_id', householdId).eq('tmdb_id', tmdbId)
      if (row.error) throw row.error
      setEntries((current) => current.filter((e) => e.tmdb_id !== tmdbId))
    },
    [householdId],
  )

  const value = useMemo(
    () => ({ loading, error, householdId, entries, refresh, add, update, remove }),
    [loading, error, householdId, entries, refresh, add, update, remove],
  )
  return <BacklogContext.Provider value={value}>{children}</BacklogContext.Provider>
}

export function useBacklog(): BacklogState {
  const value = useContext(BacklogContext)
  if (!value) throw new Error('useBacklog outside BacklogProvider')
  return value
}
