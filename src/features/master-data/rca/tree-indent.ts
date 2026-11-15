/** The indent of one tree level in the cause and logic-tree rows: 20 px, 12 px below 640 px (page 54 rulings 10, 11). */
export const indentOf = (depth: number, wide: boolean): number => depth * (wide ? 20 : 12);

/** Where a row's name starts after its disclosure slot (24 px) and the gap (8 px): lines under the name start here. */
export const UNDER_NAME_CLASS = 'pl-8';
