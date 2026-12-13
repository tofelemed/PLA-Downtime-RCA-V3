const LIST = '/measurement-uncertainty';

const withUnit = (path: string, unitId: string) => (unitId ? `${path}?unitId=${encodeURIComponent(unitId)}` : path);

/** The unit's budget list (`?unitId=`), which New budget's parent link, Cancel and "Open budgets" return to. */
export const budgetListOf = (unitId: string) => withUnit(LIST, unitId);

/** The New budget sub page of the unit (owner 13 Dec 2026). */
export const newBudgetOf = (unitId: string) => withUnit(`${LIST}/new`, unitId);
