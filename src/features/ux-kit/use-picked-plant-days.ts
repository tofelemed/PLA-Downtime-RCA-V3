import { useCallback, useEffect, useRef, useState } from 'react';
import type { LocalDateRange } from './date-inputs';
import { usePlantDaysWindow, type PlantDaysWindow } from './use-plant-days-window';

/**
 * Picked production days → the server window (Task 1.8b): `pick` asks the plant clock for the window of the chosen
 * inclusive dates, and `onWindow` receives exactly its `start` / `end` once the answer is in. Nothing is sent while
 * it loads, so a picked date never reaches a report with a browser-computed boundary.
 */
export function usePickedPlantDays(onWindow: (window: PlantDaysWindow) => void): (days: LocalDateRange) => void {
  const [picked, setPicked] = useState<LocalDateRange | null>(null);
  const window = usePlantDaysWindow(picked);
  const latest = useRef(onWindow);
  useEffect(() => {
    latest.current = onWindow;
  });
  useEffect(() => {
    if (!window) return;
    setPicked(null);
    latest.current(window);
  }, [window]);
  return useCallback((days: LocalDateRange) => {
    if (days.start && days.end) setPicked({ start: days.start, end: days.end });
  }, []);
}
