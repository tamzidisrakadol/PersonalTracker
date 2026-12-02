/// <reference path="../pb_data/types.d.ts" />
const AUTH = "@request.auth.id != ''"

migrate(
  (app) => {
    const c = new Collection({
      type: 'base',
      name: 'subtasks',
      listRule: AUTH,
      viewRule: AUTH,
      createRule: AUTH,
      updateRule: AUTH,
      deleteRule: AUTH,
      fields: [
        {
          name: 'ticket_id',
          type: 'relation',
          required: true,
          maxSelect: 1,
          cascadeDelete: true, // deleting a ticket removes its subtasks
          collectionId: app.findCollectionByNameOrId('tickets').id,
        },
        { name: 'title', type: 'text', required: true },
        { name: 'done', type: 'bool' },
        { name: 'sort_order', type: 'number' },
      ],
    })
    app.save(c)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('subtasks'))
  },
)
