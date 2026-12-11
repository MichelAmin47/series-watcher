import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isStale, nextPosition, placementPatch, positionChanges, type BacklogEntry } from '../lib/backlog'
import type { Audience, BacklogPatch, Show } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { getShow, refreshShows } from '../lib/tmdb'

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
  /**
   * Saves the new order of one section (the shows in their new order).
   * Updates the list at once and puts it back when saving fails.
   */
  reorder: (ordered: BacklogEntry[]) => Promise<void>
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
  // The latest entries, for callbacks that need them without re-creating themselves.
  const entriesRef = useRef(entries)
  useEffect(() => {
    entriesRef.current = entries
  }, [entries])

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
      // New shows go to the bottom of the wish list.
      const position = nextPosition(entriesRef.current, audience, 'want', tmdbId)
      const row = await supabase
        .from('series_backlog')
        .upsert({
          household_id: householdId,
          tmdb_id: tmdbId,
          audience,
          position,
          updated_at: new Date().toISOString(),
        })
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
      const entry = entriesRef.current.find((e) => e.tmdb_id === tmdbId)
      // A show that changes section goes to the bottom of the new one.
      const placement = entry ? placementPatch(entriesRef.current, entry, patch) : {}
      const changes = { ...patch, ...placement, updated_at }
      const row = await supabase
        .from('series_backlog')
        .update(changes)
        .eq('household_id', householdId)
        .eq('tmdb_id', tmdbId)
      if (row.error) throw row.error
      setEntries((current) => current.map((e) => (e.tmdb_id === tmdbId ? { ...e, ...changes } : e)))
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

  const reorder = useCallback(
    async (ordered: BacklogEntry[]) => {
      if (!householdId) throw new Error('No household')
      const changes = positionChanges(ordered)
      if (changes.length === 0) return
      const previous = new Map(ordered.map((e) => [e.tmdb_id, e.position]))
      const next = new Map(changes.map((c) => [c.tmdb_id, c.position]))
      const apply = (positions: Map<number, number | null>) =>
        setEntries((current) =>
          current.map((e) => (positions.has(e.tmdb_id) ? { ...e, position: positions.get(e.tmdb_id)! } : e)),
        )

      apply(next)
      // One small update per moved row; `updated_at` stays, it means "status changed".
      const results = await Promise.all(
        changes.map((c) =>
          supabase
            .from('series_backlog')
            .update({ position: c.position })
            .eq('household_id', householdId)
            .eq('tmdb_id', c.tmdb_id),
        ),
      )
      const failed = results.find((r) => r.error)
      if (failed) {
        // Put the whole section back. Rows that did save get their old
        // position back on the server too, so screen and database agree.
        apply(previous)
        const saved = changes.filter((_, i) => !results[i].error)
        await Promise.all(
          saved.map((c) =>
            supabase
              .from('series_backlog')
              .update({ position: previous.get(c.tmdb_id) ?? null })
              .eq('household_id', householdId)
              .eq('tmdb_id', c.tmdb_id),
          ),
        )
        throw failed.error
      }
    },
    [householdId],
  )

  const value = useMemo(
    () => ({ loading, error, householdId, entries, refresh, add, update, remove, reorder }),
    [loading, error, householdId, entries, refresh, add, update, remove, reorder],
  )
  return <BacklogContext.Provider value={value}>{children}</BacklogContext.Provider>
}

export function useBacklog(): BacklogState {
  const value = useContext(BacklogContext)
  if (!value) throw new Error('useBacklog outside BacklogProvider')
  return value
}
