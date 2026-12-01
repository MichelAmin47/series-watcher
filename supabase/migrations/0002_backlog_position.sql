-- Manual order of the list: a position per show within its section, where a
-- section is one (household, audience, status). Lower comes first. The app
-- rewrites the positions of one section after a drag and drop, and puts a show
-- at the bottom of its section when it is added or its status/audience changes.
--
-- Nullable on purpose: a row without a position (for instance one added by an
-- older cached version of the app) sorts at the bottom of its section.
--
-- REFERENCE ONLY: already applied to the hosted project. Do not run it again.

alter table public.series_backlog add column position integer;

-- Backfill with the order the app showed until now:
--   watching, dropped: most recently changed first
--   want:              oldest first (a queue)
--   done:              shows with a new season first, then most recently changed
update public.series_backlog b
set position = ranked.position
from (
  select
    sb.household_id,
    sb.tmdb_id,
    (row_number() over (
      partition by sb.household_id, sb.audience, sb.status
      order by
        case
          when sb.status = 'done'
            and s.number_of_seasons is not null
            and sb.current_season is not null
            and s.number_of_seasons > sb.current_season
          then 0 else 1
        end,
        case when sb.status = 'want' then sb.added_at end asc,
        sb.updated_at desc,
        sb.tmdb_id
    ))::integer - 1 as position
  from public.series_backlog sb
  join public.shows s on s.tmdb_id = sb.tmdb_id
) ranked
where b.household_id = ranked.household_id
  and b.tmdb_id = ranked.tmdb_id;
