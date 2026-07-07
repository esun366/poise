# Poise

**Your camera is your coach.** Poise gamifies at-home workouts using computer vision — no equipment, no personal trainer, no gym membership. Just you and a webcam.

Point your camera at yourself, pick an exercise, and Poise counts your reps, scores your form on every single one, and turns your workout into a game: XP, levels, combos, daily quests, and streaks.

## How it works

- **Pose tracking** runs entirely in your browser via [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) — 33 body landmarks per frame, on-device. No video ever leaves your machine.
- **Rep counting** uses joint-angle state machines with hysteresis (e.g. a squat is knee angle 160° → <105° → 160°). Tiny wobbles are discarded; half-reps count but get penalized.
- **Form scoring** checks exercise-specific rules per rep — squat depth and chest position, push-up body line, jumping-jack arm extension — and deducts from a 100-point score.
- **Feedback** is instant: a color-coded skeleton overlay, per-rep score popups, sound effects that rise in pitch with your combo, and a voice coach that speaks corrections ("keep your chest up") so you don't need to watch the screen.

## The game

| System | How it works |
|---|---|
| XP & levels | Every rep earns XP, scaled by form quality (sloppy reps earn half) |
| Combos | Consecutive reps at 80%+ form build a multiplier up to 2× |
| Daily quests | 3 rotating challenges per day with bonus XP |
| Streaks | Work out (5+ reps) every day to keep the flame alive |
| Titles | Rookie → Mover → Athlete → Warrior → Champion → Titan → Legend |

Progress is saved locally in your browser.

## Exercises

- 🏋️ **Squats** — depth + chest-up form checks
- 💪 **Push-ups** — elbow depth + straight-body checks
- 🤸 **Jumping jacks** — full arm extension checks
- 🦵 **Lunges** — knee depth + upright-torso checks
- 🧗 **Sit-ups** — full curl-up range checks

**Gentle mode** offers lower-impact variants with relaxed thresholds — 🪑 chair squats and 🧱 wall push-ups. They earn the same streaks and count toward the same quests (a chair squat is still a squat).

## Guided programs

Follow-along multi-exercise sessions with rest countdowns between segments and a finish bonus: 🌅 Morning Starter (gentle), ⚡ Quick Burn, 🦿 Leg Day, and 🔥 Full Body Blast. Poise auto-advances when you hit each segment's rep target.

## Cardio

Log walks, runs, and rides (distance + duration) for XP — cardio counts toward your streak and has its own daily quests. Distances display in miles or km (toggle in settings). Manual entry for now; the data model is ready for live GPS recording once the app is deployed and installable on a phone.

## Social: leaderboards & crews

Optional accounts unlock competition — the app works fully offline without one:

- **Global leaderboard** — weekly and all-time XP rankings
- **Crews** — private leaderboards for family or friends; create one and share the 6-character join code
- Only XP totals are synced; workout video never leaves the device. Local pre-account progress is imported on signup.

The backend is a self-contained Express + SQLite server in `server/` (username/password auth with scrypt, bearer tokens). The database lives in `server/data/` (gitignored).

## Development

```bash
npm install
npm run dev     # runs the web app (:5173) and the API (:3001) together
npm run build   # typecheck + production build
```

Built with React + TypeScript + Vite. Pose model and WASM load from CDN at runtime (internet required on first load). The Vite dev server proxies `/api` to the backend.

## Roadmap

- Crew challenges (shared weekly goals, head-to-head races)
- Real-world threshold tuning based on live testing
- Deployment (the API is a single Node process; any small VPS works)
- Live GPS cardio tracking (phone PWA, post-deployment)
