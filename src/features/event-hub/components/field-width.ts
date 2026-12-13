/** Field widths of the event form (owner 13 Dec 2026: inputs fit their content, never a full-width short field). */
export const FIELD_WIDTH = {
  /** a select of names or classes */
  select: 'w-full sm:w-60',
  /** a select whose choices are short sentences */
  wide: 'w-full sm:w-80',
  /** a number, a percent or a unit */
  short: 'w-full sm:w-32',
  /** a note or a description */
  text: 'w-full sm:max-w-xl',
} as const;
