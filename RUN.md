# Running Work Tracker from the terminal

One Docker container runs both the PocketBase API and the built web app on
port **8090**. Your data lives in `server/pb_data/` (gitignored) and survives
restarts.

## 0. One-time setup

Install Docker. On macOS without Docker Desktop, [colima](https://github.com/abiosoft/colima)
gives a full Docker engine from the CLI:

```sh
brew install docker docker-compose colima
```

Tell the Docker CLI where to find the Compose plugin (once):

```sh
mkdir -p ~/.docker
printf '{\n  "cliPluginsExtraDirs": ["/opt/homebrew/lib/docker/cli-plugins"]\n}\n' > ~/.docker/config.json
```

Optional push notifications: copy the env template and set a long random topic
(anyone who knows it can read your pushes). The app runs fine without it.

```sh
cp .env.example .env
sed -i '' "s/^NTFY_TOPIC=.*/NTFY_TOPIC=work-tracker-$(openssl rand -hex 8)/" .env
```

## 1. Start Docker

```sh
colima start            # boots the Docker VM (~1 min the first time each session)
docker info >/dev/null 2>&1 && echo "docker ready"
```

## 2. Build the image (first time, or after code changes)

```sh
cd ~/AndroidProjects/personalTracker/worktracker

# Apple Silicon (M-series) Mac:
docker compose build --build-arg TARGETARCH=arm64

# Intel Mac or a typical x86 Linux server (the compose default):
docker compose build
```

> Build the architecture that matches where it runs. The default in
> `docker-compose.yml` is `amd64`; on Apple Silicon you must pass
> `--build-arg TARGETARCH=arm64` or the container won't start.

## 3. Start the app

```sh
docker compose up -d
docker compose ps                                                   # STATUS: Up
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8090/api/health   # expect 200
```

Migrations apply automatically on boot.

## 4. Create your accounts (first run only)

There are **two separate logins**:

- **Admin dashboard** (`/_/`) — manage data directly:

  ```sh
  docker compose exec tracker ./pocketbase superuser upsert ADMIN_EMAIL 'ADMIN_PASSWORD'
  ```

- **App login** (the Work Tracker UI) — a record in the `users` collection.
  Create it from the admin dashboard (**Collections → users → + New record**),
  or from the terminal:

  ```sh
  STOK=$(curl -s -X POST http://localhost:8090/api/collections/_superusers/auth-with-password \
    -H "Content-Type: application/json" \
    -d '{"identity":"ADMIN_EMAIL","password":"ADMIN_PASSWORD"}' \
    | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

  curl -s -X POST http://localhost:8090/api/collections/users/records \
    -H "Authorization: $STOK" -H "Content-Type: application/json" \
    -d '{"email":"APP_EMAIL","password":"APP_PASSWORD","passwordConfirm":"APP_PASSWORD"}'
  ```

Passwords must be at least 8 characters. `superuser upsert` also resets the
password if you forget it — just run it again.

## 5. Open it

```sh
open http://localhost:8090        # log in with APP_EMAIL / APP_PASSWORD
```

Add teams and projects in **Setup**, then tickets in **Tickets**.

## Day-to-day

```sh
docker compose up -d     # start
docker compose down      # stop the app (data kept in server/pb_data/)
docker compose logs -f   # watch logs
colima stop              # free the Docker VM's memory when done for the day
```

Next time you work: `colima start` → `docker compose up -d`.

To auto-start Docker at login (so it never silently stops):

```sh
brew services start colima
```

## Notes

- **Back up `server/pb_data/`** off-box — it holds the database and nightly
  backups; nothing else does.
- **Phone access:** run [Tailscale](https://tailscale.com) on this machine and
  your phone, then use this machine's Tailscale IP instead of `localhost`.
- **Reset everything** (clears data *and* accounts): `rm -rf server/pb_data && docker compose restart`.
