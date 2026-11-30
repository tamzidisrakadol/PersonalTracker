/// <reference path="../pb_data/types.d.ts" />
const AUTH = "@request.auth.id != ''"

migrate(
  (app) => {
    const c = new Collection({
      type: 'base',
      name: 'tickets',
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
        {
          name: 'project_id',
          type: 'relation',
          required: false,
          maxSelect: 1,
          cascadeDelete: false,
          collectionId: app.findCollectionByNameOrId('projects').id,
        },
        { name: 'key', type: 'text' },
        { name: 'title', type: 'text', required: true },
        { name: 'priority', type: 'select', required: true, maxSelect: 1, values: ['critical', 'high', 'medium', 'low'] },
        {
          name: 'status',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['To do', 'In progress', 'In review', 'Blocked', 'Done'],
        },
        { name: 'deadline', type: 'date' },
        { name: 'estimate_h', type: 'number' },
        { name: 'spent_h', type: 'number' },
        { name: 'link', type: 'url' },
        { name: 'notes', type: 'text' },
        { name: 'done_at', type: 'date' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(c)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('tickets'))
  },
)
