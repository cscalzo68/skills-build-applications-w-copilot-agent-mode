# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep route-specific React components focused on rendering. Use the shared API client with relative `/api` paths so Vite proxies requests to Express; show accessible loading, error, and empty states.
- Logic tier decision: Keep Express routes thin and put validation and business rules in `octofitService.ts`. Return the documented JSON shapes and deliberate 4xx responses for invalid or unknown records; do not add authentication.
- Data tier decision: Use the existing Mongoose `User`, `Team`, `Activity`, and `Workout` models with ObjectId references. Keep demo seeding idempotent and upsert only its own records; never clear unrelated data.
- Activity tracking approach: Require a non-empty activity type, positive minutes, and well-formed IDs that resolve to an existing user and team. Store the submitted references and activity details, award one point per minute, and set `occurredAt` on creation.
- Team management approach: Require a non-empty name, preserve the submitted name and mascot, and store member references in the `members` array. Reject a missing name with `400`.
- Leaderboard approach: Sum activity points by team, return teams with no activity at zero points, sort by total points descending (team name ascending for ties), and assign sequential 1-based ranks.
- Workout suggestions approach: Find the user by email, prefer workouts matching the user's fitness goal, and use recent activity as the fallback signal. Put matching suggestions first and explain the goal or activity behind the first suggestion; return a 4xx for an unknown email.

## Test plan

Run the focused contract tests first; failures identify behavior or data constraints that are not implemented or have regressed. Then run both builds to catch type-checking and bundling issues.

| Check | Command | What a failure indicates |
| --- | --- | --- |
| Data contract | `npm run test:data --prefix octofit-tracker/backend` | A Mongoose model is missing required fields, references, or defaults, or demo seeding is incomplete, destructive, or not idempotent. |
| API contract | `npm run test:api --prefix octofit-tracker/backend` | An endpoint has the wrong response/status, accepts invalid activity or team input, calculates or orders points incorrectly, or returns irrelevant workout suggestions. |
| Frontend contract | `npm test --prefix octofit-tracker/frontend` | A route fails to render API data, request the expected user, or expose accessible loading, empty, or error states. |
| Backend build | `npm run build --prefix octofit-tracker/backend` | Backend TypeScript has type or compile errors. |
| Frontend build | `npm run build --prefix octofit-tracker/frontend` | Frontend TypeScript or Vite production bundling has errors. |
