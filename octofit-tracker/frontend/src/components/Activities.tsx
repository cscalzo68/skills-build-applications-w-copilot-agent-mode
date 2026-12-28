import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Activity = { type: string; minutes: number; points: number };
type ActivitiesResponse = { activities: Activity[] };
const loadActivities = async () => (await getJson<ActivitiesResponse>('/api/activities')).activities;

export default function Activities() {
  return (
    <CapabilityCard
      title="Activities"
      description="Track student activity minutes and points."
      emptyText="No activities yet."
      load={loadActivities}
      renderItem={(activity) => `${activity.type} - ${activity.minutes} minutes, ${activity.points} points`}
    />
  );
}
