# Exercise Buddy — Phase 2: Functional Workouts

Single-user workout companion. Static hosting only — no backend, no server state.

## Stack

- React + Vite + TypeScript
- Tailwind CSS v4 (`@tailwindcss/vite`)
- react-router-dom
- lucide-react (icons)
- Manrope (Google Fonts)

## How it works

- **Program** — [`src/data/program.json`](src/data/program.json) defines a repeating
  weekly cycle: six circuit days (each chains 7 exercises — e.g. jumping jacks,
  squats, push-ups, lunges, glute bridges, sit-ups, plank — totalling ≥15 minutes
  including rest between exercises) plus one rest day. A rep table across 12 weeks
  (a full 3-month program) ramps volume gradually (35 → 100 squats, 50s → 140s plank).
  [`src/lib/program.ts`](src/lib/program.ts) resolves any calendar date to a circuit
  and estimates session duration; after week 12 the cycle repeats with progressive
  overload (+2 reps / +10s per round).
- **Weight-loss goal** — the plan is calibrated to support losing 3 kg in a month:
  high-intensity exercises, 6 workout days per week, and MET-based kcal estimates
  per rep/second (`kcalPerUnit` in program.json). The Dashboard tracks the month's
  burn against the ≈ 23,100 kcal deficit needed for 3 kg (pair with balanced
  meals); sessions store their burn in progress records.
- **Progress** — stored as JSON in `localStorage` under
  `exercise-buddy:progress:v1` ([`src/lib/progress.ts`](src/lib/progress.ts)). A
  static site cannot write server files, so localStorage is the appropriate store:
  it holds the program start date, coin balance, and per-day workout records.
  Coins: 1 per rep. Streak: consecutive completed workout days (rest days skipped).
- **Workout page** — opens the camera automatically and counts each exercise in the
  day's circuit with on-device AI pose tracking
  ([`src/lib/poseTracking.ts`](src/lib/poseTracking.ts): joint-angle state machines
  per exercise, MediaPipe Pose Landmarker via
  [`src/components/CameraTracker.tsx`](src/components/CameraTracker.tsx) — no cloud,
  no API keys). Exercises run sequentially: hit a target and the session
  auto-advances to the next exercise (manual buttons and skipping remain as
  fallbacks). Every count auto-saves to localStorage with per-exercise counts, so a
  half-finished session resumes exactly where it stopped. Finish banks coins, total
  reps, kcal, and completion. Past days can be completed late; future days are
  locked; rest days show a rest state.
- **Program page** — day-by-day list of the full 12-week cycle, grouped by week:
  each row shows the day's exercise chips with targets plus a Done / In progress /
  Missed status. Click a day to open its workout.

## Design system

Adult-cute: soft pink neutrals + deep rose accent (`#d6336c`), Manrope type,
hairline borders with quiet shadows, hand-built CSS bear mascot (bob + blink) and
floral sprig accents. All motion is transform/opacity only with
`prefers-reduced-motion` support.

## Pages

| Route      | Page      | Contents                                                                     |
| ---------- | --------- | ---------------------------------------------------------------------------- |
| `/`        | Dashboard | Bear hero, live coin/streak stats, today's session card                      |
| `/program` | Program   | Day-by-day list of the 12-week plan with per-day status                      |
| `/workout` | Workout   | Rep counter, progress bar, Finish (supports `?date=YYYY-MM-DD`)              |
| `/shop`    | Shop      | Reward grid with live coin balance (Buy is still a no-op)                    |

## Commands

```bash
npm install     # install dependencies
npm run dev     # start the dev server (http://localhost:5173)
npm run build   # type-check + production build
npm run lint    # eslint
```
