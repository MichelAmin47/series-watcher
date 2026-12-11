# Serie Watcher

A small web app where Michel keeps a backlog of TV series: the ones he wants to
watch himself (*Ik*) and the ones he wants to watch together with Zhara
(*Samen*). Per series it tracks a status and the season you are at. The UI is in
Dutch.

Live: https://michelamin47.github.io/series-watcher/

Built from the same skeleton as [Filmavond](https://github.com/MichelAmin47/movienight)
and running on the same Supabase project, so the same login works.

## Architecture

```
Browser (Vite + React, GitHub Pages)
  ├── Supabase Auth      magic-link login (shared with Filmavond)
  ├── Supabase Postgres  shows, series_backlog (RLS via Filmavond's households)
  └── Edge Function      `series-tmdb` → TMDB API v3 TV endpoints (token stays server-side)
```

- **Frontend** – Vite, React, TypeScript, Tailwind CSS v4. Mobile-first, follows
  the system light/dark setting. `HashRouter` and `base: '/series-watcher/'`.
  Installable as a PWA.
- **Database and auth** – the Supabase project `filmavond`. Access to the
  backlog goes through Filmavond's `household_members` and
  `public.is_household_member()`; the publishable key in `.env.production` is
  safe to commit. Schema: `supabase/migrations/` (reference copies).
- **TV data** – TMDB, only through the `series-tmdb` Edge Function, which allows
  `search/tv` and `tv/{id}` and uses the existing `TMDB_TOKEN` secret.

### Data model

| Table | Purpose |
| --- | --- |
| `shows` | Shared TMDB cache: name, year, poster, number of seasons, TMDB status, next air date, last aired season. Refreshed in the background after 3 days, on the day the next episode is due, and when `last_aired_season` is still null |
| `series_backlog` | `(household_id, tmdb_id)` → `audience` (`me` / `together`), `status` (`want` / `watching` / `done` / `dropped`), `current_season`, `position` |

A finished show whose `last_aired_season` (the last regular season with an
aired episode) passes `current_season` moves to the *Nieuw seizoen* section at
the top of its tab, with a button to start that season. A season TMDB only
announces (counted in `number_of_seasons`, not aired yet) keeps the show in
*Uitgekeken* with a "Seizoen N vanaf …" label. Marking a show as finished keeps
its `current_season`.

The order within a section (one audience and status) is manual: hold a show for
~300 ms and drag it (dnd-kit; Space and the arrow keys work too). `position`
holds that order, lower first and empty last. New shows, and shows whose status
or audience changes, go to the bottom of their section; after a drop only the
rows whose position changed are saved.

## Development

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node 22) |
| `npm run dev` | Dev server at http://localhost:5173/series-watcher/ |
| `npm run build` | Type-check and production build |
| `npm run lint` | oxlint |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright browser tests against `dist/` (run `npm run build` first), Supabase mocked |

### Browser tests

`e2e/` drives the production build in headless Chromium, desktop and an
emulated iPhone (touch). `e2e/mock-backend.ts` stands in for Supabase and the
`series-tmdb` function with in-memory data, and every other outbound request is
blocked, so the tests never touch the hosted project. They cover login, the
list and its sections, the show page (status, season, audience, remove),
search and add, drag & drop (mouse, touch, keyboard, failed save), and new
seasons (the *Nieuw seizoen* section and its start button, announced versus
aired, the refresh on the day a season starts).

## Deploy

Push to `main` → GitHub Actions runs lint, unit tests, the build and the browser
tests, and only deploys to GitHub Pages when all of them pass
(Settings → Pages → Source: *GitHub Actions*). A failed run uploads the
Playwright report as an artifact. Pull requests run the same checks.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.
