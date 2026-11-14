/** A source's title (page 57 ruling 6): the seeded `import` source in words, other sources by the name typed for them. */
export function sourceTitleOf(sourceSystem: string): string {
  return sourceSystem === 'import' ? 'API and file imports (import)' : sourceSystem;
}
