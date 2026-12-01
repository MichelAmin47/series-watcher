import { useCallback, useState } from "react";
import type { Audience, Status } from "./database.types";

const AUDIENCE_KEY = "seriewatcher.audience";

function readAudience(): Audience {
  try {
    return localStorage.getItem(AUDIENCE_KEY) === "me" ? "me" : "together";
  } catch {
    return "together";
  }
}

const COLLAPSED_KEY = "seriewatcher.collapsed";

function readCollapsed(): Status[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(COLLAPSED_KEY) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((v): v is Status => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

/** Which collapsible list sections (Uitgekeken, Gestopt) are folded; all open by default, remembered per device. */
export function useCollapsed(): [
  ReadonlySet<Status>,
  (status: Status) => void,
] {
  const [collapsed, setCollapsed] = useState<ReadonlySet<Status>>(
    () => new Set(readCollapsed()),
  );
  const toggle = useCallback((status: Status) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
      } catch {
        // Storage unavailable; the choice just is not remembered.
      }
      return next;
    });
  }, []);
  return [collapsed, toggle];
}

/** The Samen/Ik tab on the list page, remembered per device. */
export function useAudience(): [Audience, (audience: Audience) => void] {
  const [audience, setAudience] = useState<Audience>(readAudience);
  const set = useCallback((next: Audience) => {
    setAudience(next);
    try {
      localStorage.setItem(AUDIENCE_KEY, next);
    } catch {
      // Storage unavailable; the choice just is not remembered.
    }
  }, []);
  return [audience, set];
}
