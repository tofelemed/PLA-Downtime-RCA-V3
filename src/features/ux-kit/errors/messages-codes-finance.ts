import type { ErrorMessage } from './error-message';

/** Finance (valuation policy, valuation rates) and code library refusals not covered by the shared maps. */
export const CODES_FINANCE_MESSAGES: Readonly<Record<string, ErrorMessage>> = {
  CURRENCY_UNDECIDED: {
    title: 'This version has no reporting currency',
    text: 'Create a new version reported in USD, then approve that one.',
  },
  CURRENCY_NOT_REPORTED: { title: 'Values are entered in USD only', text: 'Enter the value in USD, the only currency of Traverse Forge.' },
  CURRENCY_UNMAPPED: { title: 'This value is not in USD', text: 'The value is not in USD, so it is not valued.' },
};
