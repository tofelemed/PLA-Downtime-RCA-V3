/** Words a text as the plant's, for a plant that does not show its sites; the text unchanged otherwise. */
export type SiteWords = (text: string) => string;

/** Phrases that need more than "site" → "plant" (our own texts and the server's reasons), tried first. */
const PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bplant(’s|'s) site calendar\b/g, 'plant$1 calendar'],
  [/\bsite or the plant default site\b/g, 'plant calendar'],
  [/\btenant- or site-wide\b/g, 'plant-wide'],
  [/ and other sites\b/g, ''],
  [/, then add its sites\b/g, ''],
  [/, their plants and the sites of the selected plant\b/g, ' and their plants'],
];

function withoutSite(text: string): string {
  const worded = PHRASES.reduce((current, [pattern, words]) => current.replace(pattern, words), text);
  return worded.replace(/\b(S|s)ite\b(?! [A-Z])/g, (_match, first: string) => (first === 'S' ? 'Plant' : 'plant'));
}

const unchanged: SiteWords = (text) => text;

/** The wording of a plant: "site calendar" reads "plant calendar" while the plant does not show its sites. */
export const siteWordsOf = (showsSites: boolean): SiteWords => (showsSites ? unchanged : withoutSite);
