# Work Tracker: requirements, tech stack and self-hosting plan

Nov 29, 2026 · @ADOL

Yes, you can host it yourself, and your always-on home machine is enough. The plan is a Vue 3 + TypeScript app on a PocketBase backend in one Docker container at home. Your phone and laptop reach it privately through Tailscale, so you need no domain and pay nothing. A public demo with sample data doubles as a portfolio piece, and a VPS with a domain can come later.

The current page already works self-hosted as a single file, but its data then lives in one browser only. Phase 1 below moves it to your own server with real sync.

## Requirements

One user (you) tracks tickets from three teams, each with its own PM and projects: Broadcast (Android, iOS), Deshigram (Android) and Live stream (10 client apps). The app must tell you how many hours to put into each ticket today so every deadline is met.

### Functional: already in the prototype

| Area | Requirement |
| --- | --- |
| Teams and projects | Add, rename and remove teams, PMs and projects |
| Tickets | Key, title, team, project, priority (Critical, High, Medium, Low), status (To do, In progress, In review, Blocked, Done), deadline, estimate, hours spent, link, notes |
| Daily plan | Split today's focus hours across open tickets by deadline and priority |
| Risk | Flag tickets that cannot finish by their deadline at current capacity, plus overdue, blocked and unestimated tickets |
| Time logging | +30m and +1h buttons that record time per day; mark done in one tap |
| Ticket list | Search, filter by team and status, sort by urgency, deadline or priority, change status inline |
| Overview | Progress per team and project, 10-workday load chart, next deadlines, done this week |
| Settings | Focus hours per day, workdays (default Sunday to Thursday) |
| Safety | Confirm before delete, undo, copy and restore a backup |

### Functional: to add when self-hosted

| Priority | Requirement |
| --- | --- |
| Must | Login, so only you can open it |
| Must | Same data on laptop and phone (server sync) |
| Must | Automatic daily backup of the database |
| Should | Install on your phone's home screen and open offline (PWA) |
| Should | Morning reminder with today's plan, and an alert when a ticket becomes at risk |
| Should | Time log history: hours per day, per team and per week |
| Won't | Import or sync tickets from the PMs' trackers (you update PMs yourself) |
| Could | Weekly summary per team you can copy when you update a PM |
| Could | Subtasks and a timer instead of fixed +30m and +1h buttons |

### Non-functional

- **Private:** behind a login and HTTPS; no data leaves your server.
- **Fast:** the Today screen loads in under 1 second on a phone.
- **Mobile first:** every screen usable at 360 px wide, in light and dark mode.
- **Durable:** daily backups kept for 30 days; restore tested once.
- **Cheap and low-maintenance:** one container, one database file, under 1 hour a month of upkeep.

## Data model

Five tables cover everything. The prototype keeps the same shape as one JSON object, so moving its data into the database is a straight copy (Settings → Copy backup).

| Table | Fields | Notes |
| --- | --- | --- |
| teams | id, name, pm\_name, sort\_order | Broadcast, Deshigram, Live stream |
| projects | id, team\_id, name, sort\_order | Android, iOS, Client 1 to 10 |
| tickets | id, team\_id, project\_id, key, title, priority, status, deadline (date), estimate\_h, spent\_h, link, notes, done\_at, created, updated | spent\_h is the sum of time\_logs, cached for speed |
| time\_logs | id, ticket\_id, date, hours, note | One row per +30m / +1h tap or timer stop |
| settings | focus\_hours\_per\_day, workdays, reminder\_time, timezone | One row; timezone Asia/Dhaka |

Keep priority and status as fixed lists in code, not tables. Delete a team or project only when no tickets point at it (the prototype already enforces this).

## Planning logic

Each ticket first gets the hours it needs today to finish on time; any hours left over go to higher priorities. This is the rule the prototype runs, and it moves to a shared module unchanged.

1. **Work left** per ticket = estimate minus hours spent (never below 0). Blocked and Done tickets are skipped.
2. **Workdays left** = your workdays from today to the deadline, inclusive. Overdue counts as 1 day.
3. **Today's minimum** = work left ÷ workdays left. Tickets are served overdue first, then by priority, then by deadline, until today's focus hours run out.
4. **Spare hours** are shared by priority weight: Critical 8, High 4, Medium 2, Low 1. Tickets with no deadline only get time here.
5. Hours are rounded down to 15 minutes, with at least 15 minutes for any ticket that needs time, and never above your daily total.
6. **At risk:** sort open tickets by deadline and add up their work left. If the running total is larger than workdays left × focus hours, that ticket is at risk by the difference.

Add unit tests for these six rules before any refactor. They are the part of the app that must not silently change.

## Tech stack

Recommended: Vue 3 + TypeScript on the front, PocketBase on the back, one Docker container. It is the least code and upkeep that still gives login, sync and backups.

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Vue 3, TypeScript, Vite, Pinia | Small, fast, easy to read; the prototype's screens map 1:1 to Vue components |
| UI | Tailwind CSS, or Tabler if you already use it | Keeps the current look; dark mode built in |
| Phone app | PWA (vite-plugin-pwa) | Installs to the home screen and opens offline; no app store needed |
| Backend | PocketBase (Go, single file) | Database, login, REST API, live updates and an admin screen in one program |
| Database | SQLite, inside PocketBase | One file; easy to back up and copy |
| Server jobs | PocketBase cron hooks | Morning reminder, at-risk check, nightly backup |
| Notifications | ntfy (phone push) | Free push to the ntfy app on your phone from a cron job; works from a private home server because it only sends out |
| Hosting | Docker Compose on your home machine + Tailscale (private HTTPS, no domain) | One command to start or update; swap Tailscale for Caddy + a domain if you move to a VPS |
| Tests | Vitest (planning logic), Playwright (main flows) | The planner rules must not change by accident |

PocketBase is still before version 1.0 (0.40.6 was released on 23 Oct 2026), so updates can include breaking changes. Pin the version and read the release notes before upgrading.

### Alternatives

| Option | Good | Not so good | Pick it if |
| --- | --- | --- | --- |
| A. Static page only (today's file) | Free, no server, works now | Data stays in one browser; no sync or login | You only use one device |
| B. PocketBase + Vue (recommended) | Login, sync, backups, one container | You run a small server | You want it on laptop and phone |
| C. Cloudflare Pages + Workers + D1 + Access | Free tier, no server to patch, login handled by Cloudflare Access | Tied to Cloudflare; D1 free plan has daily query limits | You don't want to run a server at all |
| D. NestJS + PostgreSQL + Vue | Full control, familiar team stack, room to grow into a team tool | Most code: you build auth, API and backups yourself | You plan to share it with your team later |

Cloudflare's Zero Trust plan, which includes Access, is free for up to 50 users, so option C costs nothing for one person. Since 1 Sep 2026, D1 queries on the free plan fail once the daily read or write limit is reached. A single-user tracker stays far below it.

## Self-hosting

The whole app runs in one Docker container: PocketBase serves the API and the built Vue files. At home, Tailscale gives it private HTTPS; on a VPS later, Caddy does the same on a public domain.

&#91;embedded content: architecture · one container behind Caddy\]

Your phone and laptop reach the same server over HTTPS. Only the SQLite file holds data, so backing up that one file backs up everything.

### Your setup: home machine + Tailscale

Tailscale puts your home machine, phone and laptop on one private network, so the tracker never sits on the public internet. Its Personal plan is free for non-commercial use, with up to 6 users and unlimited devices. Cloudflare Tunnel would need a domain: its free quick tunnels give a random address that is for testing and has no uptime guarantee.

1. Install Docker and Tailscale on the home machine; install the Tailscale app on your phone and laptop and sign in with the same account.
2. Start the app with `docker compose up -d` (one `pocketbase` service, data in a mounted `pb_data` folder).
3. Run `tailscale serve` on the home machine to publish the app at a private `https://<machine>.<tailnet>.ts.net` address with a real certificate.
4. Open that address on your phone, add it to the home screen, and allow notifications from the ntfy app.
5. Turn off public sign-up in PocketBase, then create your one user.
6. Nightly backup: copy `pb_data` to a second disk or cloud storage with a cron job, and test one restore.

| Where | Cost | Setup | Best for |
| --- | --- | --- | --- |
| Your home machine + Tailscale (chosen) | Free, apart from power | Easy: no domain, no port forwarding; only your own devices can reach it | Now |
| Small cloud VPS (Hetzner, DigitalOcean, Vultr, Contabo and similar) | Roughly $5 to $10 a month in 2026 | Easy: one Ubuntu server, Docker, a domain | Later, with a domain |
| Static host (GitHub Pages, Cloudflare Pages, Netlify) | Free | Easiest: upload one HTML file | Option A only (no sync) |

VPS prices rose in 2026. Hetzner raised prices twice and its cheapest CX plan is currently not available to order, so compare two or three providers before you buy. Any plan with 1 vCPU and 1 GB RAM is plenty for this app.

### Later: moving to a VPS

1. Buy a domain (or use a subdomain you own) and point `tracker.yourdomain.com` at the server.
2. Install Docker. Copy in `docker-compose.yml` with two services: `pocketbase` (data in a mounted `pb_data` folder) and `caddy`.
3. `docker compose up -d`. Caddy gets the HTTPS certificate on its own.
4. Open `/_/`, create the admin account, then your own user. Turn off public sign-up.
5. Add a nightly cron job that copies the `pb_data` backup to another place (Backblaze B2, Google Drive with rclone, or your laptop).
6. Paste your backup from the current tracker into the import screen.

For extra privacy, put Cloudflare Access in front so the login page itself is hidden from everyone but your email.

## Roadmap

Phase 0 is this week; the other three take about 2 weeks of evenings each. Each one ends at a gate that must pass before the next starts.

&#91;embedded content: roadmap · 4 phases, 3 gates\]

Phase 1 is the big step: once a restore from backup has worked once, your data is safe on your own server and the Claude-hosted page can be retired.

## Decisions

Answered on 1 Dec 2026.

| Question | Answer | What it changes |
| --- | --- | --- |
| Where does it run? | Always-on machine at home; VPS maybe later | Tailscale instead of a public address; VPS steps kept for later |
| Own a domain? | Not yet | No domain needed with Tailscale; buy one only for the VPS move or the public demo's custom address |
| Connect to the PMs' tracker? | No | Dropped. You update your PMs yourself; the tracker stays personal, with no import or connection to their tools |
| Who uses it? | Only you, also shown in your portfolio | Stay on PocketBase (option B). Add a public demo mode with sample data, hosted free on GitHub Pages or Cloudflare Pages, and the code on GitHub |
| Reminders? | Phone push | ntfy app on your phone; morning plan and at-risk alerts in Phase 2 |

No open questions remain.

## Build brief for the coding agent

Start at Phase 1; Phase 0 is the owner using the prototype. Build only what this doc lists, and stop at each phase's gate for the owner to check.

### Source of truth

- `prototype/tracker.html` (committed to the repo) is the working prototype: its screens, wording, colours and planning code are the reference. Match its behaviour; improve structure, not rules.
- This doc wins over the prototype where they differ.

### Scope and non-goals

- One user. No teams, sharing, roles or sign-up screen.
- No import from or sync with Jira, ClickUp, Trello or any PM tool.
- No public internet exposure for the real app: it is reached only over Tailscale. Only the portfolio demo (Phase 3) is public, and it holds sample data only.

### Versions and layout

- Node 22 LTS, pnpm, Vue 3 + TypeScript + Vite, Pinia, Vue Router, Tailwind CSS, vite-plugin-pwa, Vitest, Playwright.
- PocketBase pinned to 0.40.6 in the Dockerfile; never auto-update.

```
work-tracker/
  prototype/tracker.html      reference only
  web/                        Vue app (builds into server/pb_public)
    src/planner/              pure TS: plan(), risks(), forecast() + tests
    src/views/                Today, Tickets, Overview, Setup
  server/
    pb_migrations/            collections as code
    pb_hooks/                 cron: reminder, risk check, backup
    Dockerfile
  docker-compose.yml
  README.md
```

### Database rules

- Collections: `teams`, `projects`, `tickets`, `time_logs`, `settings` with the fields in the Data model section, created by migration files, not by hand.
- Every API rule (list, view, create, update, delete) on those collections: `@request.auth.id != ""`.
- `users`: create rule locked (no public sign-up); the owner's account is made once from the admin screen.
- Settings default: 7 focus hours, workdays Sunday to Thursday, reminder 09:00, timezone Asia/Dhaka. All date maths uses that timezone.

### Importing the prototype's data

Setup → Copy backup in the prototype gives this JSON. Build a one-time import screen that reads it and creates the records; `pri` maps to priority, `est` to estimate\_h, `due` to deadline, each `log` entry to a time\_logs row. Skip tickets with `"sample": true`.

```json
{"v":1,"saved":1764370000000,
 "settings":{"hpd":7,"workdays":[0,1,2,3,4]},
 "teams":[{"id":"brd","name":"Broadcast","pm":"","projects":[{"id":"brd-a","name":"Android"}]}],
 "tickets":[{"id":"s1","key":"BRD-412","title":"Crash when switching channels","team":"brd","project":"brd-a",
   "pri":"critical","status":"In progress","est":6,"spent":2,"due":"2026-12-01","doneAt":"","link":"","notes":"",
   "log":[{"d":"2026-11-29","h":1}]}]}
```

### Planner tests that must pass

Use the prototype's 8 sample tickets, today = Sunday 29 Nov 2026, 7 focus hours, workdays Sunday to Thursday. These are the prototype's own outputs:

| Check | Expected |
| --- | --- |
| Today's plan, in order | BRD-412 2.5h, LS3-21 0.5h, BRD-398 1.75h, LS7-09 1h, DSG-77 1h, LS1-14 0.25h |
| Total planned | 7h, never above focus hours |
| Skipped | BRD-405 (Blocked), DSG-71 (Done) |
| At risk | none |
| 10-workday load (h/day) | 5, 5, 5, 3.5, 3.25, 3.25, 2.5, 2.5, 1, 1 |

Also test: an overdue ticket is planned first; a day with less capacity than needed flags the shortfall; a non-workday plans for the next workday.

### Done means, per phase

- [ ] **Phase 1:** login works; data added on the laptop shows on the phone within 5 seconds; `docker compose up -d` starts everything; the nightly backup file exists and one restore has been tested; all planner tests pass.
- [ ] **Phase 2:** installs to the phone home screen and opens offline (read-only); morning push at 09:00 with today's plan; push within 1 hour when a ticket becomes at risk; time log view per day, team and week.
- [ ] **Phase 3:** weekly summary per team with a Copy button; timer and subtasks; `/demo` build with sample data and no login deployed to GitHub Pages; README with screenshots and setup steps.

### Working rules

- Every screen checked at 360 px and 1280 px wide, in light and dark mode, before a phase is called done.
- Deleting anything asks for confirmation; failed saves show an error, never a silent empty state.
- Keep secrets (admin password, ntfy topic) in `.env`, never in git.

## Sources

- [PocketBase project facts, latest version 0.40.6](https://enterprisedna.co/directories/open-source/pocketbase)
- [Tailscale pricing: Personal plan](https://tailscale.com/pricing/)
- [Tailscale free plans](https://tailscale.com/kb/1154/free-plans)
- [Cloudflare Quick Tunnels (TryCloudflare)](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/index.md)
- [Hetzner Cloud pricing changes in 2026](https://www.bitdoze.com/hetzner-cloud-cost-optimized-plans/)
- [Cloudflare Zero Trust plans (free up to 50 users)](https://www.cloudflare.com/plans/sase-zero-trust.md)
- [Cloudflare D1 free tier limit enforcement, 1 Sep 2026](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)
