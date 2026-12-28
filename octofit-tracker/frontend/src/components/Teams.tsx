import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Team = { name: string; members: string[] };
type TeamsResponse = { teams: Team[] };
const loadTeams = async () => (await getJson<TeamsResponse>('/api/teams')).teams;

export default function Teams() {
  return (
    <CapabilityCard
      title="Teams"
      description="Manage teams and members."
      emptyText="No teams yet."
      load={loadTeams}
      renderItem={(team) => `${team.name} - ${team.members.length} members`}
    />
  );
}
