/// <reference path="../pb_data/types.d.ts" />

// No public sign-up: lock the users create rule. The one owner account is made
// once from the admin screen. Auth (login) rules stay at PocketBase defaults.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.createRule = null
    app.save(users)
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.createRule = ''
    app.save(users)
  },
)
