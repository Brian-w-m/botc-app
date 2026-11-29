# Nightfall

A phone-first app for in-person Trouble Brewing games. The app runs the
Storyteller flow; the room host is also a player.

## Interface

The Midnight Lantern interface uses a dark village palette, square pixel
frames, regular-weight DotGothic16 body text, and Press Start 2P for short
headings, private role names, and vote counts. `src/components/RoleSprite.tsx`
displays the 22 role WebP images in `public/sprites`; `src/app/icon.svg` is the
pixel lantern favicon. Entry, lobby, game, and script screens are
designed for a 390 × 844 phone viewport and adapt to wider screens. The
character reference uses a player-count selector rather than a wide table.

The game screen separates public Town activity from the private role. Role
details start concealed, can be hidden again, and are concealed when the
browser is backgrounded or the game phase changes. Night choices are shown
inside the private role view. Votes, nomination timers, and player status stay
in the public Town view. Players choose their saved seat before opening a
game on a shared device. This visual concealment complements the existing
server-side per-player projection; it is not a substitute for keeping another
player away from the device.

## Requirements

- Node.js 20+
- A Supabase project (optional for the local UI and pure engine tests)

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The landing page and game-engine unit tests work without
Supabase credentials. The create-room API returns a clear configuration error until
Supabase is configured.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Supabase setup

1. Create a Supabase project.
2. Apply all SQL migrations in `supabase/migrations` in filename order using the Supabase SQL editor or CLI.
3. Copy the project URL and anon/publishable key into `.env.local` for public room change notifications.
4. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Never expose it in client code.
5. The server-side room, player, and game endpoints use the service role after validating inputs.
   Player session tokens are random; the database stores only their SHA-256 hashes. The active
   tab keeps its token in session storage, and the browser keeps a local recovery copy indexed
   by room and display name. Select the named saved seat after opening the room, or enter the same room code and
   display name to resume it. Sessions expire after seven days and can be revoked by
   leaving a lobby. Game commands use
   database transactions, idempotency keys, and version checks.

The lobby uses public Supabase Realtime revision notifications and keeps a 2.5-second polling
fallback. Notifications contain no player or game data. Open a room in one tab, then join it
from other tabs or devices using its six-character code.

Create and join requests use database-backed rate limits (3 room creations/hour and 30 join
attempts/10 minutes per client address). In a lobby, the host can add random bots as seats.
Bots make a random legal choice for prompted night actions and votes on player nominations.
Each bot independently has one 50% chance per day to nominate a random legal target. Their
commands are resolved server-side like player commands.

## Data retention

Rooms inactive for 30 days are deleted automatically, together with their players, game,
game events and game history (all cascade from `rooms`). A room counts as active while its
newest game event, newest player join, or its own `created_at`/`updated_at` is within the last
30 days. Stale rate-limit buckets (older than 2 days) are removed in the same job.

The job is the `purge-inactive-rooms` pg_cron schedule created by
`0009_retention_cleanup.sql`, running at 00:00 UTC on the 1st of each month inside Postgres.
Because it runs monthly, an inactive room is removed somewhere between 30 and about 61 days
after its last activity. If the migration
cannot create the extension, enable **pg_cron** in Dashboard → Database → Extensions and re-run
it. Run the job manually with `select public.purge_inactive_rooms();` (returns the number of
rooms deleted) and check past runs in `cron.job_run_details`.

## Deploy to Vercel

Import this repository into Vercel, set the three environment variables, and deploy.
The app uses Next.js Route Handlers. Supabase Realtime is the intended delivery layer
for live updates; do not attempt to host a long-lived WebSocket server inside a
Vercel Function.

## Architecture

- `src/domain`: pure TypeScript game state and transition logic, independent of Next.js.
- `src/app/api`: server-side command boundary.
- `src/lib/supabase`: server-only Supabase client.
- `supabase/migrations`: schema and baseline access policies.

The initial `trouble-brewing` ruleset is registered in `src/lib/games/installed-rulesets.ts`.
It contains the 22-character roster, player-count setup, private role assignment, the initial
night information, a server-owned night/day command loop, nominations, public ballots, ghost
votes, and the principal character actions. Storyteller judgment calls use seeded server-side
choices and are recorded through game events. This is an in-progress automated Storyteller
prototype; validate every ability interaction against the official night sheets and rules
before using it for a live game. The game read endpoint projects only public state and the
requesting player’s private view. Never publish authoritative state or private player data to
a shared Realtime channel.

Opening Trouble Brewing role lineups are selected from legal seeded-random candidates. When
`GEMINI_API_KEY` is configured, Gemini scores candidates for balance and variety; the app
randomly selects among stronger candidates and avoids recent lineups from that room where
possible. Gemini also chooses legal setup details such as the Drunk's disguise, the Fortune
Teller's red herring, and Demon bluffs. During play it can choose legal Storyteller outcomes
for Mayor redirection, impaired or ambiguous information, and Spy/Recluse registration. Player
actions remain player-controlled. If Gemini is unavailable or returns an invalid choice, the
rules engine uses seeded-random legal behavior. `GEMINI_MODEL` optionally overrides the model.
Prompts use seat numbers instead of display names, but include hidden roles, statuses, and
relevant private information so Gemini can make state-aware decisions. Keep Gemini settings
server-side; never prefix the API key with `NEXT_PUBLIC_`.

## Security work required before production

- Add CAPTCHA and operational monitoring before exposing room creation publicly.
- Add account authentication only if identities must persist across games or devices.
- Review rate-limit trust boundaries against the deployment proxy and tune limits after playtests.
- Route every new state mutation through the transactional game command boundary.
- Add integration tests against a disposable Supabase project and review RLS policies.
