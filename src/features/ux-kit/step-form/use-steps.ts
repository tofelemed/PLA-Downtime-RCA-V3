import { useCallback, useState } from 'react';

export interface StepsState {
  /** the shown step, from 0 */
  current: number;
  /** the furthest step reached: steps up to it may be reopened from the indicator */
  reached: number;
  goTo: (index: number) => void;
  next: () => void;
  back: () => void;
}

/** The position in a step-wise form of `count` steps; a step past the furthest reached opens only through Next. */
export function useSteps(count: number): StepsState {
  const [current, setCurrent] = useState(0);
  const [reached, setReached] = useState(0);
  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= count || index > reached) return;
      setCurrent(index);
    },
    [count, reached],
  );
  const next = useCallback(() => {
    setCurrent((at) => {
      const to = Math.min(at + 1, count - 1);
      setReached((far) => Math.max(far, to));
      return to;
    });
  }, [count]);
  const back = useCallback(() => setCurrent((at) => Math.max(at - 1, 0)), []);
  return { current, reached, goTo, next, back };
}
