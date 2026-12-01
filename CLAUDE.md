# Serie Watcher – notes for Claude Code sessions

A series backlog for Michel: what he wants to watch himself (*Ik*) and what he
wants to watch together with Zhara (*Samen*), with a status and the current
season per series. Live at https://michelamin47.github.io/series-watcher/.
Built from the Filmavond skeleton (`MichelAmin47/movienight`); see `README.md`.

## Hard rules

- **Never change Supabase from Claude Code.** No migrations, no Edge Function
  deploys, no secrets, no SQL against the hosted project — even if a Supabase
  connector or CLI is available. The project is shared with Filmavond. When a
  change is needed, stop and ask Michel with:
  - the **exact SQL** (once applied, add it as the next
    `supabase/migrations/000N_*.sql` and update `src/lib/database.types.ts` by hand);
  - the **exact file path** of an Edge Function to deploy (currently only
    `supabase/functions/series-tmdb/index.ts`, `verify_jwt = false`);
  - the **name** (never the value) of a secret.
- Never touch Filmavond's tables (`households`, `people`, `movies`, ...) other
  than reading `household_members`.
- Never commit secrets. `TMDB_TOKEN` stays a Supabase secret.
- Ask instead of inventing requirements. Episodes are deliberately not tracked,
  only seasons. Zhara has no list of her own: audiences are `me` and `together`.

## Stack

Vite + React + TypeScript + Tailwind v4 on GitHub Pages (`base: '/series-watcher/'`,
`HashRouter`), Supabase project `filmavond` (`gmxhporxvtgiagboaccf`), TMDB via
the `series-tmdb` Edge Function (`search/tv`, `tv/{id}`; defaults `language=nl-NL`).
PWA scope must stay `/series-watcher/` (other PWAs live on the same origin).

### Code layout

```
src/i18n/strings.ts   all UI text (Dutch)
src/lib/backlog.ts    pure grouping/sorting/status rules (unit tested)
src/lib/tmdb.ts       TMDB client + `shows` cache
src/lib/format.ts     labels and dates
src/state/            auth and backlog contexts
src/pages/            List, Search, ShowDetail, Settings, Login
```

## Conventions

- Code, comments, commits and docs in **English**; UI text in **Dutch**, only in
  `src/i18n/strings.ts`.
- Mobile-first, touch targets 44px or more, light and dark mode.
- `npm run build`, `npm run lint` and `npm test` must pass before every commit.
- Signed-in screens cannot be tested against the real backend from a cloud
  session: verify in a headless browser with Supabase/TMDB mocked and say so.

## Workflow

Work on a `claude/...` branch, open a pull request against `main`; Michel
merges, the merge deploys to Pages. Supabase changes: see the hard rules.
