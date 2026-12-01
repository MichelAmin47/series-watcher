-- Serie Watcher schema. Lives in the same Supabase project as Filmavond
-- (`filmavond`) and reuses its households, household_members and the
-- public.is_household_member() helper, so the same login works.
--
-- REFERENCE ONLY: already applied to the hosted project. Do not run it again.

-- Shared TMDB cache of TV shows, keyed by TMDB id.
create table public.shows (
  tmdb_id integer primary key,
  name text not null,
  original_name text,
  first_air_year integer,
  poster_path text,
  overview text,
  number_of_seasons integer,
  -- TMDB status: 'Returning Series', 'Ended', 'Canceled', 'In Production', ...
  tmdb_status text,
  -- Air date of the next announced episode, if any.
  next_air_date date,
  cached_at timestamptz not null default now()
);

alter table public.shows enable row level security;

create policy "auth read shows" on public.shows
  for select to authenticated using (true);
create policy "auth insert shows" on public.shows
  for insert to authenticated with check (true);
create policy "auth update shows" on public.shows
  for update to authenticated using (true) with check (true);

-- The backlog: one row per show per household.
--   audience: 'me' (Michel alone) or 'together' (Michel and Zhara)
--   status:   'want' → 'watching' → 'done', or 'dropped'
--   current_season: the season being watched, or the last one finished
create table public.series_backlog (
  household_id uuid not null references public.households(id) on delete cascade,
  tmdb_id integer not null references public.shows(tmdb_id),
  audience text not null check (audience in ('me', 'together')),
  status text not null default 'want' check (status in ('want', 'watching', 'done', 'dropped')),
  current_season smallint check (current_season >= 1),
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id, tmdb_id)
);

create index series_backlog_tmdb_id_idx on public.series_backlog (tmdb_id);

alter table public.series_backlog enable row level security;

create policy "members manage series backlog" on public.series_backlog
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
