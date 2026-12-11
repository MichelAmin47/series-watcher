import { useState } from "react";
import { Link } from "react-router-dom";
import { NewSeasonRow } from "../components/NewSeasonRow";
import { SortableShowList } from "../components/SortableShowList";
import { Card, Chip, ErrorNote, PageTitle } from "../components/ui";
import { t } from "../i18n/strings";
import {
  ACTIVE_STATUSES,
  activeCount,
  groupByStatus,
  mergeOrder,
  newSeasonEntries,
  sectionOf,
  startNextSeasonPatch,
  type BacklogEntry,
} from "../lib/backlog";
import type { Audience } from "../lib/database.types";
import { useAudience, useCollapsed } from "../lib/prefs";
import { useBacklog } from "../state/backlog";

const AUDIENCES: Audience[] = ["together", "me"];

/** The backlog, split by Samen/Ik and by status. */
export function List() {
  const { entries, reorder, update } = useBacklog();
  const [reorderFailed, setReorderFailed] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const [audience, setAudience] = useAudience();
  const [collapsed, toggleCollapsed] = useCollapsed();

  const sections = groupByStatus(entries, audience);
  const newSeason = newSeasonEntries(entries, audience);
  const active = sections.filter((s) => ACTIVE_STATUSES.has(s.status));
  const finished = sections.filter((s) => !ACTIVE_STATUSES.has(s.status));
  const labels = audience === "me" ? t.statusMe : t.status;

  // The list moves at once; on a failure it jumps back and says so. Shows
  // hidden from the section (moved up to "Nieuw seizoen") keep their place.
  const onReorder = (ordered: BacklogEntry[]) => {
    if (ordered.length === 0) return;
    setReorderFailed(false);
    reorder(mergeOrder(sectionOf(entries, ordered[0]), ordered)).catch(() => setReorderFailed(true));
  };

  const onStart = async (entry: BacklogEntry) => {
    setStartFailed(false);
    try {
      await update(entry.tmdb_id, startNextSeasonPatch(entry));
    } catch {
      setStartFailed(true);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageTitle>{t.appName}</PageTitle>

      <div role="group" className="flex gap-2">
        {AUDIENCES.map((a) => (
          <Chip
            key={a}
            selected={audience === a}
            onClick={() => setAudience(a)}
            className="flex-1 justify-center px-4"
          >
            {t.audience[a]}
            <span className="opacity-70">{activeCount(entries, a)}</span>
            {newSeasonEntries(entries, a).length > 0 && (
              <>
                <span aria-hidden data-testid="new-season-dot" className="size-2 rounded-full bg-star" />
                <span className="sr-only">{t.list.hasNewSeason}</span>
              </>
            )}
          </Chip>
        ))}
      </div>

      {reorderFailed && <ErrorNote>{t.list.reorderFailed}</ErrorNote>}
      {startFailed && <ErrorNote>{t.list.startFailed}</ErrorNote>}

      {newSeason.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="flex items-baseline justify-between text-lg font-extrabold">
            {t.season.newSeason}
            <span className="text-sm font-bold text-muted">{t.list.count(newSeason.length)}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {newSeason.map((entry) => (
              <NewSeasonRow key={entry.tmdb_id} entry={entry} onStart={onStart} />
            ))}
          </ul>
        </section>
      )}

      {active.length === 0 && (
        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="text-4xl" aria-hidden>
            🛋️
          </div>
          <p className="font-extrabold">{t.list.empty}</p>
          <p className="text-sm text-muted">{t.list.emptyHint}</p>
          <Link
            to="/add"
            className="inline-flex min-h-12 items-center rounded-2xl bg-accent px-5 font-bold text-on-accent"
          >
            {t.list.addFirst}
          </Link>
        </Card>
      )}

      {active.map((section) => (
        <section key={section.status} className="flex flex-col gap-2">
          <h2 className="flex items-baseline justify-between text-lg font-extrabold">
            {labels[section.status]}
            <span className="text-sm font-bold text-muted">
              {t.list.count(section.entries.length)}
            </span>
          </h2>
          <SortableShowList entries={section.entries} onReorder={onReorder} />
        </section>
      ))}

      {finished.map((section) => {
        const open = !collapsed.has(section.status);
        const listId = `section-${section.status}`;
        return (
          <section key={section.status} className="flex flex-col gap-2">
            <h2>
              <button
                type="button"
                onClick={() => toggleCollapsed(section.status)}
                aria-expanded={open}
                aria-controls={listId}
                className="flex min-h-11 w-full items-center justify-between text-left text-lg font-extrabold"
              >
                {labels[section.status]}
                <span className="flex items-center gap-2 text-sm font-bold text-muted">
                  {t.list.count(section.entries.length)}
                  <span
                    aria-hidden
                    className={`inline-block text-xl leading-none transition-transform ${open ? "rotate-90" : ""}`}
                  >
                    ›
                  </span>
                </span>
              </button>
            </h2>
            {open && (
              <SortableShowList id={listId} entries={section.entries} onReorder={onReorder} />
            )}
          </section>
        );
      })}
    </div>
  );
}
