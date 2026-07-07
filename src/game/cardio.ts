import type { CardioActivity } from './session';

export const CARDIO_ACTIVITIES: Array<{
  id: CardioActivity;
  name: string;
  emoji: string;
  tagline: string;
}> = [
  { id: 'walk', name: 'Walk', emoji: '🚶', tagline: 'Every step counts' },
  { id: 'run', name: 'Run', emoji: '🏃', tagline: "Chase that runner's high" },
  { id: 'bike', name: 'Bike', emoji: '🚴', tagline: 'Ride indoors or out' },
];
