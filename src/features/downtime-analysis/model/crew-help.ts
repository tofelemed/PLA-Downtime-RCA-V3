import type { CardHelpContent } from '@/features/ux-kit/card-help';

/** Why the "No crew" row opens nothing, on its hover (page 16 ruling 13). */
export const NO_CREW_HINT = 'Periods without a crew rotation: no filter for them';

/**
 * The crew card's "?" (owner 13 Dec 2026, round 3: the formula and its essential rule only): what each column holds and
 * the micro-stop rule. The rows are the server's; the page adds and divides nothing.
 */
export function crewHelp(): CardHelpContent {
  return {
    title: 'About Crew comparison',
    sections: [
      {
        heading: 'Formula',
        lines: [
          'Downtime = allocated stop time of the crew’s periods (each stop second charged once); Stops = stops starting in them',
          'Share = the crew’s figure ÷ all crew rows',
          'Periods = the crew’s periods with stop time in the figure',
          'Micro-stops are left out unless “Include micro-stops” is ticked',
        ],
      },
    ],
  };
}
