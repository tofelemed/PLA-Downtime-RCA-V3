import type { components } from '../schema';

/** The server plant clock (`GET /v2/plant-clock`, Task 1.3): zone, production day, week and month keys. */
export type PlantClockView = components['schemas']['PlantClockV2View'];
/** The UTC window of an inclusive run of production days, with one window per day. */
export type PlantDayRange = NonNullable<PlantClockView['range']>;
/** One production day of a range: its date and its half-open UTC window, as the server cuts it. */
export type PlantDay = PlantDayRange['days'][number];
