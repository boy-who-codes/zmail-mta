"use client";

import { useState, useEffect, useCallback } from "react";

/**
 * Syncs an active tab state with the `?tab=` URL query parameter so browser refreshes keep the exact sub-view.
 */
export function useUrlTab<T extends string>(
  defaultTab: T,
  allowedTabs: readonly T[],
  paramName = "tab"
): [T, (next: T) => void] {
  const [tab, setTabState] = useState<T>(defaultTab);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get(paramName) as T | null;
    if (raw && allowedTabs.includes(raw)) {
      setTabState(raw);
    }
  }, [paramName]);

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set(paramName, next);
        window.history.replaceState({}, "", url.toString());
      }
    },
    [paramName]
  );

  return [tab, setTab];
}
