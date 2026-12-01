import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Poster } from '../components/Poster'
import { ErrorNote, PageTitle, Spinner, TextInput } from '../components/ui'
import { t } from '../i18n/strings'
import { airYear, searchShows, type TmdbShowSummary } from '../lib/tmdb'
import { useBacklog } from '../state/backlog'

const DEBOUNCE_MS = 350

type Result = { query: string; shows: TmdbShowSummary[] } | { query: string; error: true }

export function Search() {
  const { entries } = useBacklog()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const trimmed = query.trim()

  useEffect(() => {
    if (trimmed.length < 2) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      searchShows(trimmed)
        .then((shows) => !cancelled && setResult({ query: trimmed, shows }))
        .catch(() => !cancelled && setResult({ query: trimmed, error: true }))
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [trimmed])

  const current = result && result.query === trimmed ? result : null
  const onList = new Map(entries.map((e) => [e.tmdb_id, e.audience]))

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>{t.search.title}</PageTitle>
      <TextInput
        type="search"
        autoFocus
        enterKeyHint="search"
        aria-label={t.search.label}
        placeholder={t.search.placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {trimmed.length < 2 ? (
        <p className="text-muted">{t.search.hint}</p>
      ) : !current ? (
        <Spinner />
      ) : 'error' in current ? (
        <ErrorNote>{t.common.genericError}</ErrorNote>
      ) : current.shows.length === 0 ? (
        <p className="text-muted">{t.search.empty(trimmed)}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {current.shows.map((show) => {
            const audience = onList.get(show.id)
            return (
              <li key={show.id}>
                <Link
                  to={`/show/${show.id}`}
                  className="flex min-h-20 items-center gap-3 rounded-3xl border border-line bg-surface p-2 pr-4 hover:bg-raised"
                >
                  <Poster path={show.poster_path} title={show.name} size="w154" className="w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{show.name}</p>
                    <p className="truncate text-sm text-muted">
                      {[airYear(show.first_air_date), show.original_name !== show.name ? show.original_name : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {audience && (
                      <p className="mt-1 text-xs font-bold text-accent">{t.search.onList(t.audience[audience])}</p>
                    )}
                  </div>
                  <span aria-hidden className="text-xl text-muted">
                    ›
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
