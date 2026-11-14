import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

export interface ObjectSearchOption {
  value: string;
  label: string;
}

interface Args {
  options: readonly ObjectSearchOption[];
  selected: readonly string[];
  /** called once, when the list closes, and only if the choice changed */
  onChange: (next: string[]) => void;
  /** one object (an object page's selector): a choice replaces the draft and closes the list at once */
  single?: boolean;
  /** opt-in (multi mode, page 59): at most `count` can be ticked; a further tick is ignored */
  max?: { count: number };
}

const sameChoice = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value) => b.includes(value));

/** The draft with `value` ticked or unticked; a tick past `max` is ignored (page 59). */
function toggled(current: readonly string[], value: string, max: number | undefined): string[] {
  if (current.includes(value)) return current.filter((entry) => entry !== value);
  return max !== undefined && current.length >= max ? [...current] : [...current, value];
}

/**
 * State of the band's object selector: the typed filter, the ticked values (a draft until the list closes, as
 * the filter bar's other lists), the active option for the keyboard, and closing on Escape or a click outside.
 * With `single`, a choice is applied at once.
 */
export function useObjectSearch({ options, selected, onChange, single = false, max }: Args) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<string[]>(() => [...selected]);
  const [active, setActive] = useState(0);
  const selectedKey = selected.join(',');
  // the parent's choice wins whenever it changes (a shared link, Back, another control)
  useEffect(() => setDraft(selectedKey ? selectedKey.split(',') : []), [selectedKey]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? options.filter((option) => option.label.toLowerCase().includes(needle)) : options;
  }, [options, query]);

  const apply = useCallback((next: readonly string[]) => {
    setOpen(false);
    setQuery('');
    if (!sameChoice(next, selected)) onChange(options.filter((option) => next.includes(option.value)).map((option) => option.value));
  }, [selected, options, onChange]);
  const close = useCallback(() => apply(draft), [apply, draft]);

  const toggle = (value: string) => {
    if (single) {
      setDraft([value]);
      return apply([value]);
    }
    setDraft((current) => toggled(current, value, max?.count));
  };
  const type = (text: string) => {
    setQuery(text);
    setActive(0);
    setOpen(true);
  };
  const openList = () => {
    if (open) return;
    setQuery('');
    setActive(0);
    setOpen(true);
  };
  const showAll = () => (open ? close() : openList());
  const onKeyDown = (event: KeyboardEvent) => keyAction(event, { open, active, shown, setActive, setOpen, toggle, close });
  return { open, query, draft, active, shown, close, toggle, type, showAll, openList, onKeyDown, setActive };
}

interface KeyState {
  open: boolean;
  active: number;
  shown: readonly ObjectSearchOption[];
  setActive: (index: number) => void;
  setOpen: (open: boolean) => void;
  toggle: (value: string) => void;
  close: () => void;
}

/** Each key's action; true when the key was used (its default is then prevented). Tab closes but moves on. */
const KEYS: Readonly<Record<string, (state: KeyState) => boolean>> = {
  ArrowDown: (state) => {
    if (state.open) state.setActive(Math.min(state.active + 1, state.shown.length - 1));
    else state.setOpen(true);
    return true;
  },
  ArrowUp: (state) => {
    if (state.open) state.setActive(Math.max(state.active - 1, 0));
    return state.open;
  },
  Enter: (state) => {
    const option = state.open ? state.shown[state.active] : undefined;
    if (option) state.toggle(option.value);
    return option !== undefined;
  },
  Escape: (state) => {
    if (state.open) state.close();
    return state.open;
  },
  Tab: (state) => {
    if (state.open) state.close();
    return false;
  },
};

/** Arrow keys move through the list (the first opens it), Enter ticks, Escape and Tab close. */
function keyAction(event: KeyboardEvent, state: KeyState): void {
  if (KEYS[event.key]?.(state)) event.preventDefault();
}

/** Closes the list (and applies the choice) on a pointer press outside `ref`. */
export function useCloseOnOutsidePress(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener('mousedown', onPress);
    return () => document.removeEventListener('mousedown', onPress);
  }, [open, close]);
  return ref;
}
