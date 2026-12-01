# Serie Watcher – notes for Claude Code sessions

A series backlog for Michel: what he wants to watch himself (*Ik*) and what he
wants to watch together with Zhara (*Samen*), with a status and the current
season per series. Live at https://michelamin47.github.io/series-watcher/.
Built from the Filmavond skeleton (`MichelAmin47/movienight`); see `README.md`.

## Hard rules

- **Supabase changes only with Michel's explicit approval.** The project is
  shared with Filmavond (and other apps), so never run migrations, deploy Edge
  Functions, set secrets or write SQL against the hosted project on your own
  initiative. When a change is needed, stop and present it to Michel:
  - the **exact SQL** (add it as the next `supabase/migrations/000N_*.sql` and
    update `src/lib/database.types.ts` by hand);
  - the **exact file path** of an Edge Function to deploy (currently only
    `supabase/functions/series-tmdb/index.ts`, `verify_jwt = false`);
  - the **name** (never the value) of a secret.

  Michel then either applies it himself or explicitly tells you to apply it
  with the Supabase connector or CLI, for that change only. Approval for one
  change is not approval for the next. Read-only checks (listing tables or
  functions, reading logs) are fine without asking.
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
- `npm run build`, `npm run lint`, `npm test` and `npm run test:e2e` must pass
  before every commit. The deploy workflow runs all four and does not deploy
  when one fails. New screens or flows get a test in `e2e/` (Supabase mocked
  in `e2e/mock-backend.ts`).
- Signed-in screens cannot be tested against the real backend from a cloud
  session: verify with the mocked browser tests in `e2e/` and say so.

## Workflow

Work on a `claude/...` branch, open a pull request against `main`; Michel
merges, the merge deploys to Pages. Supabase changes: see the hard rules.
