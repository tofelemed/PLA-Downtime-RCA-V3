import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** "About signals" (page 56 ruling 9): today's text without "server". */
export const SIGNALS_HELP: CardHelpContent = {
  eyebrow: 'Connection',
  sections: [
    {
      heading: 'What it shows',
      text: "The measurements this connection delivers (rates, counters, states), every version. A name opens its trend in the historian; a row's preview shows the stored quantity for a period.",
    },
  ],
};

/** The MQTT backfill note (page 56 ruling 14): Traverse Forge never publishes; the data engineering team does. */
export const MQTT_BACKFILL_TEXT =
  'MQTT has no source backfill. Correct the settings, then replay the retained raw messages from the quarantine, or ask the data engineering team to publish the data again.';

/** "About stored samples": the period, the preview, the first 50 samples, and how missing data comes back. */
export function storedSamplesHelp(allowBackfill: boolean): CardHelpContent {
  return {
    eyebrow: 'Connection',
    title: 'About stored samples',
    sections: [
      { heading: 'What it shows', text: 'The quantity of this signal over the chosen period (at most 31 days) and the stored samples behind it, the boundary neighbours marked.' },
      allowBackfill
        ? { heading: 'Backfill', text: 'Backfill from source reads up to 90 days from PI again; the run shows its state here.' }
        : { heading: 'MQTT backfill', text: MQTT_BACKFILL_TEXT },
    ],
  };
}
