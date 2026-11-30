/// <reference path="../pb_data/types.d.ts" />

// Handlers run in isolated runtimes, so each re-requires the logic lib (see notify.lib.js).
// Config via env: NTFY_TOPIC (required to send), NTFY_URL (default https://ntfy.sh), TZ.

cronAdd('morning_plan', '0 9 * * *', () => {
  require(`${__hooks}/notify.lib.js`).morning()
})

cronAdd('at_risk_check', '0 * * * *', () => {
  require(`${__hooks}/notify.lib.js`).atRisk()
})

// Manual test trigger: start the server with TEST_NOTIFY=1 to fire both once on boot.
onBootstrap((e) => {
  e.next()
  if ($os.getenv('TEST_NOTIFY')) {
    const m = require(`${__hooks}/notify.lib.js`)
    m.morning()
    m.atRisk()
  }
})
