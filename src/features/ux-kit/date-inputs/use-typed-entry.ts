import { type KeyboardEvent, useEffect, useState } from 'react';

/** What typed text reads as: the value it stands for, or why it does not read. */
export interface TypedReading {
  value: string;
  error: string | null;
}

export interface TypedEntryOptions {
  /** the value the field holds now */
  value: string;
  onChange: (value: string) => void;
  /** reads typed text (blank reads as whatever a blank field stands for) */
  read: (text: string) => TypedReading;
  /** typed text that is a whole entry (`YYYY-MM-DD`, `HH:MM`): taken as soon as it is typed, when it reads */
  complete: (text: string) => boolean;
  /** the text shown for a value, in the plant format and digits */
  show: (value: string) => string;
}

/**
 * The typed text of a plant-format date or time field (X23 ruling A). A complete entry is taken as it is typed; any other
 * text is read when the field is left or Enter is pressed, and unreadable text stays visible with its message. Enter
 * reaches the surrounding form when the text is already taken, so it submits as before; it is held only to take a value.
 */
export function useTypedEntry({ value, onChange, read, complete, show }: TypedEntryOptions) {
  const shown = show(value);
  const [text, setText] = useState(shown);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(shown);
    setError(null);
  }, [shown]);

  const take = (typed: string, quiet: boolean) => {
    const reading = read(typed);
    if (reading.error) {
      if (!quiet) setError(reading.error);
      return;
    }
    setError(null);
    setText(show(reading.value));
    if (reading.value !== value) onChange(reading.value);
  };

  const type = (typed: string) => {
    setText(typed);
    if (complete(typed)) take(typed, true);
  };
  const commit = () => take(text, false);
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || text === shown) return;
    event.preventDefault();
    commit();
  };
  return { text, error, type, commit, onKeyDown };
}
