/// <reference path="../pb_data/types.d.ts" />
const AUTH = "@request.auth.id != ''"

migrate(
  (app) => {
    const c = new Collection({
      type: 'base',
      name: 'projects',
      listRule: AUTH,
      viewRule: AUTH,
      createRule: AUTH,
      updateRule: AUTH,
      deleteRule: AUTH,
      fields: [
        {
          name: 'team_id',
          type: 'relation',
          required: true,
          maxSelect: 1,
          cascadeDelete: false,
          collectionId: app.findCollectionByNameOrId('teams').id,
        },
        { name: 'name', type: 'text', required: true },
        { name: 'sort_order', type: 'number' },
      ],
    })
    app.save(c)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('projects'))
  },
)
