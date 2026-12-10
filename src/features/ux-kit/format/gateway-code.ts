/** The create forms' label for the code: the unique key the MQTT gateway matches on (owner 10 Dec). */
export const GATEWAY_CODE_LABEL = 'Gateway code';

const CODE_MAX = 50;

/** A code proposed from a name: upper case; every run of characters other than letters, digits and . _ : - as one dash. */
export function codeFromName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, CODE_MAX);
}

/**
 * The patch for a new name on a create form: the code follows the name while it is empty or still the code the old name
 * gave; a code the user typed stays. The code is shown and editable, never generated out of sight.
 */
export function nameWithFollowingCode(current: { code: string; name: string }, name: string): { name: string; code?: string } {
  const following = current.code === '' || current.code === codeFromName(current.name);
  return following ? { name, code: codeFromName(name) } : { name };
}
