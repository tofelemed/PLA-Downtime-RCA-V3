import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ERROR_CODE_INFO, ERROR_CODES } from '../model/exception-flow';

const EYEBROW = 'Connectivity';

/** "About connections" (page 56 ruling 9): today's ⓘ, the columns, the credential rule, who changes them, the feed states. */
export const CONNECTIONS_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  sections: [
    {
      heading: 'What it shows',
      text: 'Connections to plant sources (PI Web API, MQTT). Create one once the PI administrator or broker owner provides the address and credentials.',
    },
    {
      heading: 'Columns',
      terms: [
        { term: 'Name', text: 'The connection, with where it points under it: the broker, protocol, user and gateway topic prefix.' },
        { term: 'Feed', text: 'Whether an MQTT subscription is receiving: Connected, Disconnected, Parked: duplicate feed, Parked: message profile no longer supported, Paused, Stopped, Failed or No subscription yet, then how long ago its last message arrived ("Disconnected · 18 d"). No age shows when no message has arrived. PI connections read "Not a subscription".' },
        { term: 'State', text: 'Active connections are read; an inactive one keeps its settings, and its jobs stop reading until it is activated again.' },
        { term: 'Settings version', text: 'How many times the address or the credential was saved.' },
        { term: 'Credential', text: 'Stored or Not stored. Credentials are stored encrypted and never shown.' },
      ],
    },
    {
      heading: 'Who changes connections',
      text: 'Only a SuperAdmin changes connections here. The MQTT feed belongs to the data engineering team; Traverse Forge only subscribes to it.',
    },
  ],
};

/** "About the quarantine": what lands here, each problem's usual fix, the open rule, the order. */
export const QUARANTINE_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About the quarantine',
  sections: [
    { heading: 'What it shows', text: 'Source records that could not be processed, newest first: rejected MQTT messages and stored events with a code to fix. Open an item to resolve it.' },
    { heading: 'Open items', text: 'An item stays open until it is resolved by a replay or marked irrecoverable. The list shows 20 items per page.' },
    { heading: 'Problems and their usual fix', terms: ERROR_CODES.map((code) => ({ term: ERROR_CODE_INFO[code].label, text: ERROR_CODE_INFO[code].suggestion })) },
  ],
};
