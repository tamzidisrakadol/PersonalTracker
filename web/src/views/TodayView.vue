<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useData, type TicketRec } from '../stores/data'
import { isoToday } from '../planner/planner'
import TicketModal from '../components/TicketModal.vue'

const d = useData()

// Clicking a card opens its full detail in the shared modal. (A real drag suppresses
// the click, so this never fires mid-reorder.)
const selected = ref<TicketRec | null>(null)
function openDetail(id: string) {
  selected.value = d.tickets.find((t) => t.id === id) ?? null
}

// Progress per ticket = checklist completion (done items / total items).
function progress(id: string) {
  const subs = d.subtasksFor(id)
  const total = subs.length
  const done = subs.filter((s) => s.done).length
  return { pct: total ? done / total : 0, label: total ? `${done}/${total}` : '—' }
}

// Cards show in manual order (sort_order); ties keep the planner's order (stable sort).
const rows = computed(() =>
  [...d.planToday.rows].sort((a, b) => (Number(a.t.sort_order) || 0) - (Number(b.t.sort_order) || 0)),
)
// Local, mutable copy so cards reflow live while dragging (TransitionGroup animates the move).
// Re-synced from the planner whenever we're not mid-drag, so realtime updates still land.
const order = ref(rows.value)
const dragId = ref<string | null>(null)
watch(rows, (r) => { if (!dragId.value) order.value = r })

// Move the dragged card into the hovered card's slot; others slide out of the way.
function onEnter(targetId: string) {
  const from = dragId.value
  if (!from || from === targetId) return
  const arr = [...order.value]
  const fi = arr.findIndex((x) => x.t.id === from)
  const ti = arr.findIndex((x) => x.t.id === targetId)
  if (fi < 0 || ti < 0) return
  arr.splice(ti, 0, arr.splice(fi, 1)[0])
  order.value = arr
}
// Persist on release (drop lands on a card; dragend covers release anywhere). Second call no-ops.
function onDrop() {
  if (!dragId.value) return
  dragId.value = null
  d.reorderDay(order.value.map((x) => x.t.id))
}

const hrs = (h: number): string => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const teamName = (id: string) => d.teams.find((t) => t.id === id)?.name ?? '?'
const projName = (id: string) => d.projects.find((p) => p.id === id)?.name ?? '?'

const total = computed(() => d.planToday.rows.reduce((s, x) => s + x.alloc, 0))
const openCount = computed(() => d.tickets.filter((t) => t.status !== 'Done').length)
const doneToday = computed(() => {
  const t = isoToday()
  return d.tickets.filter((x) => x.status === 'Done' && (x.done_at || '').slice(0, 10) === t).length
})
</script>

<template>
  <div class="wrap">
    <header class="top">
      <div>
        <h2>{{ d.settings.workdays.includes(new Date().getDay()) ? 'Today’s plan' : 'Day off — next workday' }}</h2>
        <p class="mu">Hours each ticket needs to hit its deadline; spare time goes to higher priorities.</p>
      </div>
      <div class="cap" :class="{ over: d.planToday.short.length }">
        <b>{{ hrs(total) }}</b><span>of {{ hrs(d.planToday.cap) }} planned</span>
      </div>
    </header>

    <div class="stats">
      <div class="stat"><b>{{ openCount }}</b><span>Open tickets</span></div>
      <div class="stat"><b class="green">{{ doneToday }}</b><span>Done today</span></div>
      <div class="stat"><b :class="{ red: d.atRisk.length }">{{ d.atRisk.length }}</b><span>At risk</span></div>
    </div>

    <div v-if="d.planToday.short.length" class="alert">
      Your deadlines need more than {{ hrs(d.planToday.cap) }} today.
      {{ d.planToday.short.length }} ticket{{ d.planToday.short.length > 1 ? 's are' : ' is' }} short of time.
    </div>

    <div v-if="!d.planToday.rows.length" class="empty">No open work with time left. Add a ticket or set estimates.</div>

    <TransitionGroup tag="div" class="list" name="flip">
      <div
        v-for="x in order"
        :key="x.t.id"
        class="slot"
        :class="['pri-' + x.t.pri, { dragging: dragId === x.t.id }]"
        draggable="true"
        @click="openDetail(x.t.id)"
        @dragstart="dragId = x.t.id"
        @dragenter.prevent="onEnter(x.t.id)"
        @dragover.prevent
        @drop.prevent="onDrop"
        @dragend="onDrop"
      >
        <div class="shead">
          <div class="hb"><b>{{ hrs(x.alloc) }}</b><span>today</span></div>
          <div class="pills">
            <span class="pill" :class="'pill-' + x.t.pri">{{ x.t.pri }}</span>
            <span class="pill">{{ x.t.status }}</span>
          </div>
        </div>
        <div class="tt"><span class="key">{{ x.t.key || '—' }}</span>{{ x.t.title }}</div>
        <div class="meta">
          <span>{{ teamName(x.t.team) }} · {{ projName(x.t.project) }}</span>
          <span>{{ hrs(x.t.spent) }} spent · {{ hrs(x.r) }} left</span>
        </div>
        <div class="progrow">
          <div class="prog"><div class="bar" :style="{ width: progress(x.t.id).pct * 100 + '%' }"></div></div>
          <span class="plabel">{{ progress(x.t.id).label }}</span>
        </div>
        <div class="acts" @click.stop>
          <button class="ok" @click="d.setStatus(x.t.id, 'Done')">Done</button>
        </div>
      </div>
    </TransitionGroup>

    <template v-if="d.planToday.later.length">
      <h3>Not scheduled today</h3>
      <ul class="later">
        <li v-for="x in d.planToday.later" :key="x.t.id">
          <span class="key">{{ x.t.key || '—' }}</span>{{ x.t.title }} — {{ hrs(x.r) }} left
        </li>
      </ul>
    </template>

    <Transition name="modal">
      <TicketModal v-if="selected" :ticket="selected" @close="selected = null" />
    </Transition>
  </div>
</template>

<style scoped>
.wrap { max-width: none; }
.top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: flex-start; margin-bottom: 16px; }
h2 { margin: 0; font-size: 20px; }
.mu { margin: 4px 0 0; color: var(--mu); font-size: 14px; }
.cap { text-align: right; }
.cap b { display: block; font-size: 24px; }
.cap span { color: var(--mu); font-size: 13px; }
.cap.over b { color: var(--da); }
.stats { display: flex; gap: 12px; margin-bottom: 16px; }
.stat { background: var(--sf2); border-radius: 12px; padding: 12px 16px; }
.stat b { display: block; font-size: 22px; }
.stat span { color: var(--mu); font-size: 13px; }
.red { color: var(--da); }
.green { color: var(--ok); }
.alert { background: var(--da-s); color: var(--da); padding: 12px 14px; border-radius: 12px; margin-bottom: 14px; font-size: 14px; }
.empty { color: var(--mu); padding: 32px; text-align: center; border: 1px dashed var(--ln); border-radius: 12px; }
.list { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 14px; }
.slot {
  position: relative;
  display: flex; flex-direction: column; gap: 10px;
  padding: 16px 16px 16px 20px;
  border: 1px solid var(--ln); border-radius: 16px; background: var(--sf);
  cursor: grab;
  box-shadow: 0 1px 2px rgb(16 24 40 / .06), 0 1px 3px rgb(16 24 40 / .10);
  transition: box-shadow .2s ease, transform .2s ease, border-color .2s ease, opacity .2s ease;
}
.slot:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgb(16 24 40 / .12), 0 12px 28px rgb(16 24 40 / .12);
  border-color: color-mix(in oklab, var(--pr) 32%, var(--ln));
}
/* Faded dashed placeholder marks where the dragged card will land; neighbours slide around it. */
.slot.dragging { opacity: .35; cursor: grabbing; border-style: dashed; border-color: var(--pr); box-shadow: none; }
.slot .acts, .slot .acts button { cursor: pointer; }
/* Priority accent rail */
.slot::before {
  content: ""; position: absolute; left: 0; top: 14px; bottom: 14px; width: 4px;
  border-radius: 0 4px 4px 0; background: var(--ne);
}
.slot.pri-critical::before { background: var(--da); }
.slot.pri-high::before { background: var(--wa); }
.slot.pri-medium::before { background: var(--pr); }
.slot.pri-low::before { background: var(--ne); }
/* FLIP reflow while dragging */
.flip-move { transition: transform .32s cubic-bezier(.2, .8, .2, 1); }
.shead { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.pills { display: flex; flex-wrap: wrap; gap: 6px; justify-content: flex-end; }
.hb { background: var(--pr-s); color: var(--pr-ink); border-radius: 10px; text-align: center; padding: 8px 12px; min-width: 56px; }
.hb b { display: block; font-size: 22px; line-height: 1.1; }
.hb span { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; opacity: .8; }
.tt { font-weight: 600; font-size: 15px; }
.key { font-size: 13px; font-weight: 600; color: var(--mu); background: var(--sf2); border-radius: 6px; padding: 1px 7px; margin-right: 6px; }
.meta { display: flex; flex-wrap: wrap; gap: 6px 12px; color: var(--mu); font-size: 14px; }
.progrow { display: flex; align-items: center; gap: 8px; }
.prog { flex: 1; height: 6px; background: var(--sf2); border-radius: 99px; overflow: hidden; }
.prog .bar { height: 100%; background: var(--pr); border-radius: 99px; transition: width .3s ease; }
.plabel { font-size: 12px; font-weight: 600; color: var(--mu); font-variant-numeric: tabular-nums; min-width: 34px; text-align: right; }
.pill { font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--ne-s); color: var(--ne); text-transform: capitalize; }
.pill-critical { background: var(--da-s); color: var(--da); }
.pill-high { background: var(--wa-s); color: var(--wa); }
.pill-medium { background: var(--pr-s); color: var(--pr-ink); }
.pill-low { background: var(--ne-s); color: var(--ne); }
.acts { display: flex; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 2px; }
.acts button { min-height: 38px; padding: 0 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; transition: background .15s ease, box-shadow .15s ease, transform .06s ease; }
.acts button:hover { background: var(--sf2); box-shadow: 0 1px 3px rgb(16 24 40 / .14); }
.acts button:active { transform: translateY(1px); }
.acts button:focus-visible { outline: 2px solid var(--pr); outline-offset: 2px; }
.acts button.ok { background: var(--ok-s); color: var(--ok); border-color: transparent; }
/* Pop-up open/close: overlay fades, the dialog scales + slides. */
.modal-enter-active, .modal-leave-active { transition: opacity .22s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-active :deep(.box), .modal-leave-active :deep(.box) {
  transition: transform .26s cubic-bezier(.2, .8, .2, 1), opacity .26s ease;
}
.modal-enter-from :deep(.box), .modal-leave-to :deep(.box) { transform: translateY(14px) scale(.96); opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .slot, .flip-move, .acts button { transition: none; }
  .slot:hover { transform: none; }
  .modal-enter-active, .modal-leave-active,
  .modal-enter-active :deep(.box), .modal-leave-active :deep(.box) { transition: none; }
}
h3 { margin: 22px 0 8px; font-size: 16px; }
.later { margin: 0; padding: 0; list-style: none; }
.later li { padding: 8px 0; border-top: 1px solid var(--ln); font-size: 15px; }
</style>
