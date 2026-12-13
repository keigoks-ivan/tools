import { rescueStations } from './relief-rescue.mjs';
import { worksStations } from './relief-works.mjs';

export const stations=[...rescueStations,...worksStations];
