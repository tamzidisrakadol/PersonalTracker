/// <reference path="../pb_data/types.d.ts" />
const AUTH = "@request.auth.id != ''"

migrate(
  (app) => {
    const c = new Collection({
      type: 'base',
      name: 'time_logs',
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
          cascadeDelete: true, // deleting a ticket removes its logged time (matches prototype)
          collectionId: app.findCollectionByNameOrId('tickets').id,
        },
        { name: 'date', type: 'date', required: true },
        { name: 'hours', type: 'number', required: true },
        { name: 'note', type: 'text' },
      ],
    })
    app.save(c)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('time_logs'))
  },
)
