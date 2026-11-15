/**
 * A Recharts legend entry's text in the chart text token (Traverse §6: tick and legend text in `text.secondary`); the
 * series colour stays on the swatch, never on the words (UI review 4.8, D16).
 */
export const legendText = (value: string) => <span style={{ color: 'var(--traverse-text-secondary)' }}>{value}</span>;
