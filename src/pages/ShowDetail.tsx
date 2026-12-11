import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Poster } from '../components/Poster'
import { Button, Card, Chip, ErrorNote, Spinner, Toast } from '../components/ui'
import { t } from '../i18n/strings'
import { clampSeason, hasNewSeason, STATUS_ORDER, statusPatch } from '../lib/backlog'
import type { Audience, BacklogPatch, Show } from '../lib/database.types'
import { announcedLabel, shortDate, tmdbStatusLabel, upcomingAirDate } from '../lib/format'
import { getShow } from '../lib/tmdb'
import { useBacklog } from '../state/backlog'

const AUDIENCES: Audience[] = ['together', 'me']

/** Always back to the list, also when the show was opened from search. */
function BackLink() {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => navigate('/')}
      className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start rounded-full px-3 font-bold text-muted hover:bg-raised"
    >
      ‹ {t.common.back}
    </button>
  )
}

export function ShowDetail() {
  const tmdbId = Number(useParams().tmdbId)
  const { entries, add, update, remove } = useBacklog()
  const entry = entries.find((e) => e.tmdb_id === tmdbId)

  // A show on the list comes with its cached data; anything else is looked up.
  const [loaded, setLoaded] = useState<{ id: number; show: Show | null } | null>(null)
  useEffect(() => {
    if (entry || !Number.isFinite(tmdbId)) return
    let cancelled = false
    getShow(tmdbId)
      .then((show) => !cancelled && setLoaded({ id: tmdbId, show }))
      .catch(() => !cancelled && setLoaded({ id: tmdbId, show: null }))
    return () => {
      cancelled = true
    }
  }, [entry, tmdbId])

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 1800)
    return () => window.clearTimeout(timer)
  }, [toast])

  const show = entry?.show ?? (loaded?.id === tmdbId ? loaded.show : undefined)
  if (show === undefined) return <Spinner />
  if (show === null)
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <ErrorNote>{t.detail.notFound}</ErrorNote>
      </div>
    )

  async function run(action: () => Promise<void>, done?: string) {
    setBusy(true)
    setError(false)
    try {
      await action()
      if (done) setToast(done)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const save = (patch: BacklogPatch) => run(() => update(tmdbId, patch), t.detail.saved)
  const total = show.number_of_seasons
  const announced = entry ? announcedLabel({ ...entry, show }) : null
  // An announced season already says when it starts.
  const airDate = announced ? null : upcomingAirDate(show)
  const facts = [
    show.first_air_year,
    total ? t.season.seasons(total) : null,
    tmdbStatusLabel(show.tmdb_status),
  ].filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      {toast && <Toast>{toast}</Toast>}
      <BackLink />

      <div className="flex gap-4">
        <Poster path={show.poster_path} title={show.name} className="w-28 shrink-0 sm:w-36" />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-extrabold text-balance">{show.name}</h1>
          {show.original_name && show.original_name !== show.name && (
            <p className="text-sm text-muted">{show.original_name}</p>
          )}
          <p className="text-sm font-bold text-muted">{facts.join(' · ')}</p>
          {airDate && <p className="text-sm font-bold">{t.season.nextAir(shortDate(airDate))}</p>}
          {entry && hasNewSeason(entry) && (
            <span className="self-start rounded-full bg-star px-2.5 py-0.5 text-xs font-extrabold text-black">
              {t.season.newSeason}
            </span>
          )}
          {announced && (
            <span className="self-start rounded-full bg-raised px-2.5 py-0.5 text-xs font-bold">{announced}</span>
          )}
        </div>
      </div>

      <p className="leading-relaxed">{show.overview || t.detail.noOverview}</p>

      {error && <ErrorNote>{t.common.genericError}</ErrorNote>}

      {!entry ? (
        <Card className="flex flex-col gap-3">
          <h2 className="font-extrabold">{t.detail.addTitle}</h2>
          <div className="flex gap-2">
            {AUDIENCES.map((a) => (
              <Button
                key={a}
                className="flex-1"
                disabled={busy}
                onClick={() => void run(() => add(tmdbId, a), t.detail.added)}
              >
                {t.detail.addFor(t.audience[a])}
              </Button>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-extrabold text-muted">{t.detail.who}</h2>
            <div role="group" aria-label={t.detail.who} className="flex gap-2">
              {AUDIENCES.map((a) => (
                <Chip
                  key={a}
                  selected={entry.audience === a}
                  onClick={() => !busy && entry.audience !== a && void save({ audience: a })}
                  className="flex-1 justify-center px-4"
                >
                  {t.audienceLong[a]}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-extrabold text-muted">{t.detail.status}</h2>
            <div role="group" aria-label={t.detail.status} className="grid grid-cols-2 gap-2">
              {STATUS_ORDER.map((s) => (
                <Chip
                  key={s}
                  selected={entry.status === s}
                  onClick={() => !busy && entry.status !== s && void save(statusPatch(entry, s))}
                  className="justify-center px-3"
                >
                  {(entry.audience === 'me' ? t.statusMe : t.status)[s]}
                </Chip>
              ))}
            </div>
          </div>

          {entry.status !== 'want' && (
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-extrabold text-muted">{t.season.label}</h2>
              <div className="flex items-center gap-3">
                <Button
                  variant="secondary"
                  aria-label={t.season.lower}
                  disabled={busy || !entry.current_season || entry.current_season <= 1}
                  onClick={() => void save({ current_season: clampSeason((entry.current_season ?? 1) - 1, total) })}
                  className="w-14 text-2xl"
                >
                  −
                </Button>
                <p className="flex-1 text-center text-lg font-extrabold" aria-live="polite">
                  {entry.current_season
                    ? total
                      ? t.season.of(entry.current_season, total)
                      : t.season.current(entry.current_season)
                    : t.season.none}
                </p>
                <Button
                  variant="secondary"
                  aria-label={t.season.higher}
                  disabled={busy || (!!total && (entry.current_season ?? 0) >= total)}
                  onClick={() => void save({ current_season: clampSeason((entry.current_season ?? 0) + 1, total) })}
                  className="w-14 text-2xl"
                >
                  +
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            {confirmRemove && <p className="text-sm text-danger">{t.detail.removeConfirm}</p>}
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => (confirmRemove ? void run(() => remove(tmdbId)) : setConfirmRemove(true))}
            >
              {t.detail.remove}
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
