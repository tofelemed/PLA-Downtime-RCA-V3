import { useCallback, useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from './use-debounced-value';

/** An emitted text seen back: the same text, or the text trimmed by the owner (e.g. a search kept trimmed). */
const echoes = (emitted: string, value: string) => emitted === value || emitted.trim() === value;

const echoIndex = (pending: readonly string[], value: string) => pending.findIndex((emitted) => echoes(emitted, value));

/**
 * Typed text that drives an outside value (a URL parameter, filter state): shown at once, emitted after `delayMs` of no
 * typing, never the same text twice in a row. The text follows `value` only when it changes from outside (Back, a link,
 * a reset). A change that is our own emission seen back is ignored: react-router commits a URL write in a transition, so
 * the echo can land after more was typed and would otherwise drop those characters and move the caret to the end.
 */
export function useDebouncedText(value: string, onChange: (text: string) => void, delayMs = 300) {
  const [text, setText] = useState(value);
  const [seenValue, setSeenValue] = useState(value);
  /** emitted texts not yet seen back in `value`, oldest first */
  const pending = useRef<string[]>([]);
  const lastEmitted = useRef(value);
  const onChangeRef = useRef(onChange);
  if (value !== seenValue) {
    setSeenValue(value);
    if (echoIndex(pending.current, value) < 0) setText(value);
  }
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const at = echoIndex(pending.current, value);
    if (at >= 0) {
      pending.current = pending.current.slice(at + 1);
      return;
    }
    pending.current = [];
    lastEmitted.current = value;
  }, [value]);
  const emit = useCallback((next: string) => {
    if (next === lastEmitted.current) return;
    lastEmitted.current = next;
    pending.current = [...pending.current, next];
    onChangeRef.current(next);
  }, []);
  const debounced = useDebouncedValue(text, delayMs);
  useEffect(() => emit(debounced), [debounced, emit]);
  const clear = useCallback(() => {
    setText('');
    emit('');
  }, [emit]);
  return { text, setText, clear };
}
