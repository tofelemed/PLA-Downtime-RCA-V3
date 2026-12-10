/** The create forms' label for the code: the unique key the MQTT gateway matches on (owner 10 Dec). */
export const GATEWAY_CODE_LABEL = 'Gateway code';

/** Shown under a gateway code field when the name gives no code to propose (e.g. a name in Persian script). */
export const TYPE_GATEWAY_CODE_HINT = 'Type a gateway code (Latin letters and digits)';
/** The same for a code that is not a gateway key (streams, RCA library). */
export const TYPE_CODE_HINT = 'Type a code (Latin letters and digits)';

const CODE_MAX = 50;

export interface CodeProposalOptions {
  /** whether the target accepts ':' (reason codes do; unit streams do not) */
  colon?: boolean;
}

/**
 * A code proposed from a name that every target pattern accepts: upper case; every run of characters the target refuses
 * as one dash (letters, digits, `.` `_` `-`, and `:` where allowed, are kept); a letter or digit first and last; at most
 * 50. Empty when the name has no Latin letter or digit (the field then asks for a typed code).
 */
export function codeFromName(name: string, options: CodeProposalOptions = {}): string {
  const refused = options.colon === false ? /[^A-Z0-9._-]+/g : /[^A-Z0-9._:-]+/g;
  return name
    .trim()
    .toUpperCase()
    .replace(refused, '-')
    .replace(/^[^A-Z0-9]+/, '')
    .slice(0, CODE_MAX)
    .replace(/[^A-Z0-9]+$/, '');
}

/**
 * The patch for a new name on a create form: the code follows the name while it is empty or still the code the old name
 * gave; a code the user typed stays. The code is shown and editable, never generated out of sight.
 */
export function nameWithFollowingCode(
  current: { code: string; name: string },
  name: string,
  options: CodeProposalOptions = {},
): { name: string; code?: string } {
  const following = current.code === '' || current.code === codeFromName(current.name, options);
  return following ? { name, code: codeFromName(name, options) } : { name };
}

/** True when a name is typed but gives no code and none is typed: the field shows the "Type a … code" hint. */
export function needsTypedCode(record: { code: string; name: string }, options: CodeProposalOptions = {}): boolean {
  return record.name.trim() !== '' && record.code.trim() === '' && codeFromName(record.name, options) === '';
}
