# Work Tracker

Personal ticket tracker for one user across three teams. Tells you how many hours to
put into each ticket today so every deadline is met.

Full spec: [`docs/requirements.md`](docs/requirements.md). Working prototype (the
behavioural source of truth): [`prototype/tracker.html`](prototype/tracker.html).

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
pnpm dev        # Vite dev server
pnpm test       # Vitest (planner rules)
```

Stack: Vue 3 + TypeScript + Vite + Pinia on a PocketBase backend, one Docker
container, reached privately over Tailscale. PocketBase pinned to 0.40.6.

## Roadmap

Phase 1: login + laptop↔phone sync + nightly backup + passing planner tests.
Phase 2: PWA (offline) + morning/at-risk push. Phase 3: portfolio demo.
See `docs/requirements.md` for the gated details.
