# Work Tracker

Personal ticket tracker for one user across three teams. Tells you how many hours to
put into each ticket today so every deadline is met.

**[Live demo →](https://tamzidisrakadol.github.io/PersonalTracker/)** — no login, runs
entirely in the browser on sample data (a mock backend; edits save to localStorage).

Full spec: [`docs/requirements.md`](docs/requirements.md). Working prototype (the
behavioural source of truth): [`prototype/tracker.html`](prototype/tracker.html).

## Screenshots

| Today | Overview | Summary |
|---|---|---|
| ![Today](docs/screenshots/today.png) | ![Overview](docs/screenshots/overview.png) | ![Summary](docs/screenshots/summary.png) |

## Features

- **Today's plan** — hours each ticket needs today to hit its deadline; spare time
  flows to higher priorities. One tap logs +30m / +1h, or start a **timer** that logs
  the elapsed time when you stop it (survives reloads).
- **Subtasks** — a checklist per ticket, edited from the ticket dialog.
- **Risk warnings** — flags tickets that can't make their deadline in the time left.
- **10-day forecast** — the load curve on Overview, so you see crunch days coming.
- **Weekly summary** — copy-ready per-team update (done / in progress / at risk / hours).
- **Time-log history** — what you logged, by day.
- **Sync + offline** — laptop↔phone realtime sync; installable PWA that still renders
  the last-loaded data offline.
- **Push** — morning plan + hourly at-risk alerts via [ntfy](https://ntfy.sh).

The scheduling rules live in one pure module, [`web/src/planner/planner.ts`](web/src/planner/planner.ts),
shared by the app and the server push hook and covered by tests.

## Layout

```
worktracker/
  prototype/tracker.html   reference only — matched by the Vue app
  docs/requirements.md     requirements, stack and self-hosting plan
  web/                     Vue 3 + TS + Vite app (builds into server/pb_public)
    src/planner/           pure TS: plan(), risks(), forecast() + tests
  server/                  PocketBase (migrations, cron hooks, Dockerfile)
```

## Develop

```sh
cd web
pnpm install
pnpm dev        # Vite dev server (needs a local PocketBase; see web/.env.development)
pnpm test       # Vitest (planner rules)
```

Stack: Vue 3 + TypeScript + Vite + Pinia on a PocketBase backend, one Docker
container, reached privately over Tailscale. PocketBase pinned to 0.40.6.

## Self-host

One container serves both the API and the built app on port 8090.

```sh
cp .env.example .env     # optional: set NTFY_TOPIC for push (runs fine without it)
docker compose up -d --build
```

- On an arm64 home machine, build with `--build-arg TARGETARCH=arm64`.
- Data and nightly backups live in `server/pb_data/` (bind-mounted) — back that
  folder up off-box.
- First run: open `http://<host>:8090/_/` to create the superuser, then add your
  owner account. Reach it privately from your phone over [Tailscale](https://tailscale.com).
- Push is opt-in: without `NTFY_TOPIC` the app skips it. With it set, subscribe to the
  same topic in the ntfy app. Set `NTFY_URL` to use self-hosted ntfy.

## Demo deploy

Pushing to `main` builds the public demo (`VITE_DEMO=1`, mock backend, no login) and
publishes it to GitHub Pages — see [`.github/workflows/deploy-demo.yml`](.github/workflows/deploy-demo.yml).

## Roadmap

Phase 1: login + laptop↔phone sync + nightly backup + passing planner tests.
Phase 2: PWA (offline) + morning/at-risk push. Phase 3: weekly summary + public demo
+ timer + subtasks. See `docs/requirements.md` for the gated details.
