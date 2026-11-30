import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Connection';

/** "About the subscription" (page 56 ruling 9): each status, job and lease, the six facts, restart pending. */
export const SUBSCRIPTION_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About the subscription',
  sections: [
    { heading: 'What it shows', text: 'Whether this connection is receiving: the status, the job that holds the subscription, and when the last message, persist and heartbeat arrived.' },
    {
      heading: 'Statuses',
      terms: [
        { term: 'Connected', text: 'The client is connected to the broker under a live lease and receiving.' },
        { term: 'Disconnected', text: 'The client lost the broker; it reconnects on its own.' },
        { term: 'Parked: duplicate feed', text: 'Another connection already subscribes to the same feed; this one waits.' },
        { term: 'Parked: legacy profile switched off', text: 'The connection uses a message profile from before the MQTT gateway, and this deployment runs the gateway only; it waits until an administrator switches the legacy intake back on.' },
        { term: 'Receiving but cannot persist', text: 'Messages arrive but cannot be stored; nothing is lost from the broker session yet.' },
        { term: 'No live lease (waiting for the data intake)', text: 'No data intake holds the subscription right now.' },
        { term: 'Paused, Draining, Stopped', text: 'Set by a command: paused keeps the broker session, draining finishes what is in flight, stopped drops the broker session.' },
        { term: 'No subscription yet', text: 'The subscription starts within 10 s of activating the connection.' },
      ],
    },
    { heading: 'Basis', text: 'Message and persist times restart when the data intake restarts; the last observation is stored. Times older than now read "ago"; a time ahead of the Traverse Forge clock says so.' },
    { heading: 'Restart pending', text: 'The settings were saved after the subscription started; it picks up the new settings version when it restarts.' },
    { heading: 'Commands', text: 'Pause, Resume, Drain, Stop and Start each ask for a reason, kept in the audit trail.' },
  ],
};

/** "About the counters": today's ⓘ in words without code names, and which counts open a list (ruling 16). */
export const COUNTERS_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  sections: [
    { heading: 'Basis', text: 'Counted since the data intake last restarted (reset when it restarts); stored observations are not affected.' },
    { heading: 'Open items', text: 'Quarantined (open) and Parked (open) are the items open now; each opens this connection’s Quarantine tab.' },
    { heading: 'No list', text: 'Received, Accepted, Duplicate, Stale, Conflict and Rejected at decode are counts since the last restart; they keep no rows to open.' },
  ],
};

/** "About the connection test": a connect-only test of the broker. */
export const CONNECTION_TEST_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  sections: [
    {
      heading: 'What it tests',
      text: 'A connect-only test (the broker’s CONNACK answer) with a throwaway client id: nothing is subscribed or stored. It proves the broker, credentials and TLS; whether messages arrive is shown by the subscription above (last message, counters).',
    },
  ],
};
