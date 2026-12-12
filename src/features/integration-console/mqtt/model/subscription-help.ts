import type { CardHelpContent } from '@/features/ux-kit/card-help';

const EYEBROW = 'Connection';

/** "About the subscription": the statuses, the four facts, restart pending, the commands. */
export const SUBSCRIPTION_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  title: 'About the subscription',
  sections: [
    { heading: 'What it shows', text: 'Whether this connection is receiving, when the last PLA and downtime message arrived, and how many messages arrived and were rejected.' },
    {
      heading: 'Statuses',
      terms: [
        { term: 'Connected', text: 'Traverse Forge is connected to the broker and receiving.' },
        { term: 'Disconnected', text: 'The broker connection was lost; it reconnects on its own.' },
        { term: 'Paused', text: 'Stopped by a command; the broker keeps the messages until it resumes.' },
        { term: 'Failed', text: 'The subscription stopped with an error, shown under the title.' },
        { term: 'Parked: duplicate feed', text: 'Another connection already reads the same topics; this one waits.' },
        { term: 'Receiving but cannot persist', text: 'Messages arrive but cannot be stored; the broker still holds them.' },
        { term: 'No subscription yet', text: 'The subscription starts within 10 s of activating the connection.' },
      ],
    },
    {
      heading: 'Facts',
      terms: [
        { term: 'Last PLA message, Last downtime message', text: 'When the newest stored message of each topic arrived, on the plant clock. "None received" until the first one.' },
        { term: 'Received', text: 'Messages received since the data intake last restarted.' },
        { term: 'Rejected, still open', text: 'Messages of this connection waiting in Rejected messages. List opens them.' },
      ],
    },
    { heading: 'Restart pending', text: 'The settings were saved after the subscription started; they apply when it restarts.' },
    { heading: 'Commands', text: 'Pause, Resume, Drain, Stop and Start each ask for a reason, kept in the audit trail.' },
  ],
};

/** "About the connection test": a connect-only test of the broker. */
export const CONNECTION_TEST_HELP: CardHelpContent = {
  eyebrow: EYEBROW,
  sections: [
    {
      heading: 'What it tests',
      text: 'A connect-only test with a throwaway client id: nothing is subscribed or stored. It proves the broker, user, password and TLS; whether messages arrive is shown by the subscription above.',
    },
  ],
};
