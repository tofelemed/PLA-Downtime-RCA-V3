import type { CardHelpContent } from '@/features/ux-kit/card-help';

/**
 * "About the message profile" (page 56 rulings 7, 9 and 14): what the feeds say, where PLA messages end up (the note of
 * the former Production loss events tab), the save rule, and who owns the feed.
 */
export const MESSAGE_PROFILE_HELP: CardHelpContent = {
  eyebrow: 'Connection',
  title: 'About the message profile',
  sections: [
    { heading: 'Who owns the feed', text: 'The MQTT feed belongs to the data engineering team; Traverse Forge only subscribes to it. When they change a message, change the topic or the field mapping here to match.' },
    {
      heading: 'Feeds',
      terms: [
        { term: 'Purpose', text: 'PLA (production loss accounting) or downtime; changing it resets the field mapping to that template.' },
        { term: 'Topic', text: 'The topic OT publishes on; + matches one level, # the rest.' },
        { term: 'Unit and product', text: 'PLA: where each message is booked. Downtime: the unit of the duration field.' },
        { term: 'Field mapping', text: 'Where each field sits in the message.' },
        { term: 'Example message for OT', text: 'The message this feed reads, as JSON to hand to OT.' },
      ],
    },
    {
      heading: 'Where PLA messages end up',
      text: 'Each PLA message becomes a production loss event in the Event Hub: the day’s shortfall of the feed’s unit, with the figures OT declared. Code the reason there; the period accounting reads it from the event. "Production loss events" at the band’s end opens them.',
    },
    { heading: 'Saving', text: 'Save profile stores every change at once; Discard changes drops them. Leaving the tab with unsaved changes asks first. At most 8 feeds per connection.' },
  ],
};
