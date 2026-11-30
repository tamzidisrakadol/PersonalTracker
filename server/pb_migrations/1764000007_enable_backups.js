/// <reference path="../pb_data/types.d.ts" />

// Nightly automatic backup at 02:00 (server timezone — set TZ=Asia/Dhaka on the
// container), keeping the last 30 days. Backups are written to pb_data/backups/,
// which lives on the mounted volume, so copying that folder off-box backs up everything.
migrate(
  (app) => {
    const s = app.settings()
    s.backups.cron = '0 2 * * *'
    s.backups.cronMaxKeep = 30
    app.save(s)
  },
  (app) => {
    const s = app.settings()
    s.backups.cron = ''
    s.backups.cronMaxKeep = 3
    app.save(s)
  },
)
