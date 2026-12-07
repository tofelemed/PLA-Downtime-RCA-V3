import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalDateRange } from './date-inputs';
import { usePlantDaysAnswer, type PlantDaysWindow } from './use-plant-days-window';

/** The pick function and, when the server refused the picked days, why (the applied window stays as it was). */
export interface PickedPlantDays {
  pick: (days: LocalDateRange) => void;
  refused: unknown;
}

/**
 * Picked production days → the server window (Task 1.8b): `pick` asks the plant clock for the window of the chosen
 * inclusive dates, and `onWindow` receives exactly its `start` / `end` once the answer is in. Nothing is sent while
 * it loads, so a picked date never reaches a report with a browser-computed boundary. A refused pick is `refused`
 * until the next pick (1.9 review fix 15); `onWindow` is not called, so the applied window stays visible.
 */
export function usePickedPlantDays(onWindow: (window: PlantDaysWindow) => void): PickedPlantDays {
  const [picked, setPicked] = useState<LocalDateRange | null>(null);
  const { window, error } = usePlantDaysAnswer(picked);
  const latest = useRef(onWindow);
  useEffect(() => {
    latest.current = onWindow;
  });
  useEffect(() => {
    if (!window) return;
    setPicked(null);
    latest.current(window);
  }, [window]);
  const pick = useCallback((days: LocalDateRange) => {
    if (days.start && days.end) setPicked({ start: days.start, end: days.end });
  }, []);
  return { pick, refused: picked ? error : null };
}
