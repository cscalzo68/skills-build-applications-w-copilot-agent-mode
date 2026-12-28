import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type ActivityTotal = {
  _id: Types.ObjectId;
  totalPoints: number;
};

const objectIdPattern = /^[\da-f]{24}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && objectIdPattern.test(value);
}

function requestError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Activity must be an object', 400);
  }

  const { userId, teamId, type, minutes } = input;
  if (!isObjectId(userId) || !isObjectId(teamId)) {
    throw requestError('userId and teamId must be valid ObjectIds', 400);
  }
  if (typeof type !== 'string' || !type.trim() ||
      typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw requestError('Activity type and positive minutes are required', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId),
    Team.findById(teamId),
  ]);
  if (!user) throw requestError('User not found', 404);
  if (!team) throw requestError('Team not found', 404);

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw requestError('Team must be an object', 400);
  }

  const { name, mascot, members } = input;
  if (typeof name !== 'string' || !name.trim()) {
    throw requestError('Team name is required', 400);
  }
  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw requestError('Team mascot is required', 400);
  }
  if (members !== undefined && !Array.isArray(members)) {
    throw requestError('Team members must be an array of User ObjectIds', 400);
  }

  const memberIds = new Set<string>();
  for (const memberId of members ?? []) {
    if (!isObjectId(memberId)) {
      throw requestError('Team members must be valid User ObjectIds', 400);
    }
    memberIds.add(memberId.toLowerCase());
  }

  const uniqueMemberIds = [...memberIds];
  const existingMembers = uniqueMemberIds.length
    ? await User.find({ _id: { $in: uniqueMemberIds } }).select('_id')
    : [];
  if (existingMembers.length !== uniqueMemberIds.length) {
    throw requestError('One or more team members were not found', 404);
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: existingMembers.map((member) => member._id),
  });
}

export async function getLeaderboard() {
  const [teams, activityTotals] = await Promise.all([
    Team.find().select('_id name').lean(),
    Activity.aggregate<ActivityTotal>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map<string, number>();
  for (const total of activityTotals) {
    pointsByTeam.set(total._id.toString(), total.totalPoints);
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) =>
      right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName),
    )
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw requestError('User not found', 404);

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const recentActivity = activities[0];
  const focusByActivityType: Record<string, string> = {
    run: 'endurance',
    cycle: 'endurance',
    strength: 'strength',
    walk: 'mobility',
  };
  const recentFocus = recentActivity
    ? focusByActivityType[recentActivity.type.toLowerCase()] ?? recentActivity.type
    : undefined;
  const goalFocus = user.fitnessGoal;
  const hasGoalMatch = workouts.some((workout) => workout.focus.toLowerCase() === goalFocus.toLowerCase());
  const preferredFocus = hasGoalMatch ? goalFocus : recentFocus;
  if (!preferredFocus) return [];

  const reason = preferredFocus === goalFocus
    ? recentActivity && recentFocus === preferredFocus
      ? `Matches your ${goalFocus} goal and recent ${recentActivity.type} activity.`
      : `Matches your ${goalFocus} fitness goal.`
    : `Based on your recent ${recentActivity?.type} activity.`;

  return workouts
    .filter((workout) => workout.focus.toLowerCase() === preferredFocus.toLowerCase())
    .map((workout) => ({ ...workout, reason }));
}

export { User };
