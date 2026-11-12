import { useLayoutEffect, useState, type RefObject } from 'react';

/** Whether a scroll box is wider inside than outside, and whether it is scrolled to its start or end. */
export interface OverflowEdges {
  overflowing: boolean;
  atStart: boolean;
  atEnd: boolean;
}

const FITS: OverflowEdges = { overflowing: false, atStart: true, atEnd: true };
/** sub-pixel widths: a box 1 px wider inside still fits */
const SLACK = 1;

function edgesOf(box: HTMLElement): OverflowEdges {
  const max = box.scrollWidth - box.clientWidth;
  if (max <= SLACK) return FITS;
  // RTL boxes report a negative scrollLeft
  const left = Math.abs(box.scrollLeft);
  return { overflowing: true, atStart: left <= SLACK, atEnd: left >= max - SLACK };
}

const sameEdges = (a: OverflowEdges, b: OverflowEdges) => a.overflowing === b.overflowing && a.atStart === b.atStart && a.atEnd === b.atEnd;

/**
 * The sideways overflow of a scroll box, kept current on scroll and on resize of the box or its content
 * (ResizeObserver where the browser has it). Without layout (jsdom) the box fits.
 */
export function useOverflowEdges(ref: RefObject<HTMLElement>): OverflowEdges {
  const [edges, setEdges] = useState<OverflowEdges>(FITS);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const measure = () => setEdges((current) => {
      const next = edgesOf(box);
      return sameEdges(current, next) ? current : next;
    });
    measure();
    box.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(box);
    if (box.firstElementChild) observer?.observe(box.firstElementChild);
    return () => {
      box.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [ref]);
  return edges;
}
