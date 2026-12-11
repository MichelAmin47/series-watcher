-- The last regular season of which at least one episode has aired, from
-- TMDB's tv/{id} (last_episode_to_air.season_number; specials, season 0, are
-- ignored). 0 means no regular season has aired yet.
--
-- `number_of_seasons` already counts announced seasons, so only this column
-- tells whether a finished show really has a new season to watch.
--
-- Nullable on purpose and not backfilled: null means "not fetched since this
-- column was added", which the app treats as stale and refreshes from TMDB.
--
-- REFERENCE ONLY: already applied to the hosted project. Do not run it again.

alter table public.shows add column last_aired_season integer;
