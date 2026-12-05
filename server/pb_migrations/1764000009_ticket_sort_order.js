/// <reference path="../pb_data/types.d.ts" />

// Manual order for the Today grid. Planner allocation is unchanged; this only
// drives card display order (web/src/views/TodayView.vue). Default 0 → new/untouched
// tickets keep the planner's order until dragged.
migrate(
  (app) => {
    const c = app.findCollectionByNameOrId('tickets')
    c.fields.add(new Field({ name: 'sort_order', type: 'number' }))
    app.save(c)
  },
  (app) => {
    const c = app.findCollectionByNameOrId('tickets')
    c.fields.removeByName('sort_order')
    app.save(c)
  },
)
