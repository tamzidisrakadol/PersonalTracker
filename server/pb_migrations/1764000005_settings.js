/// <reference path="../pb_data/types.d.ts" />
const AUTH = "@request.auth.id != ''"

migrate(
  (app) => {
    const c = new Collection({
      type: 'base',
      name: 'settings',
      listRule: AUTH,
      viewRule: AUTH,
      createRule: AUTH,
      updateRule: AUTH,
      deleteRule: AUTH,
      fields: [
        { name: 'focus_hours_per_day', type: 'number', required: true },
        { name: 'workdays', type: 'json', required: true, maxSize: 64 },
        { name: 'reminder_time', type: 'text' },
        { name: 'timezone', type: 'text' },
      ],
    })
    app.save(c)

    // One settings row with the spec defaults (7h, Sun–Thu, 09:00, Asia/Dhaka).
    const rec = new Record(app.findCollectionByNameOrId('settings'))
    rec.set('focus_hours_per_day', 7)
    rec.set('workdays', [0, 1, 2, 3, 4])
    rec.set('reminder_time', '09:00')
    rec.set('timezone', 'Asia/Dhaka')
    app.save(rec)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('settings'))
  },
)
