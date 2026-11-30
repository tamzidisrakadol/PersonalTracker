<script setup lang="ts">
import { computed } from 'vue'
import { useData, type TicketRec } from '../stores/data'

const d = useData()
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const day = (s: string) => (s ? s.slice(0, 10) : '')
const hrs = (h: number): string => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const isOpen = (t: TicketRec) => t.status !== 'Done'
const rem = (t: TicketRec) => Math.max((Number(t.estimate_h) || 0) - (Number(t.spent_h) || 0), 0)

const cap = computed(() => d.settings.hpd)
const maxLoad = computed(() => Math.max(cap.value * 1.3, ...d.load10.map((x) => x.h), 0.001))

const next = computed(() =>
  d.tickets
    .filter((t) => isOpen(t) && day(t.deadline))
    .sort((a, b) => (day(a.deadline) < day(b.deadline) ? -1 : 1))
    .slice(0, 8),
)
const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)
const doneThisWeek = computed(() => d.tickets.filter((t) => !isOpen(t) && day(t.done_at) >= weekAgo))

function teamStats(teamId: string) {
  const ts = d.tickets.filter((t) => t.team_id === teamId)
  const open = ts.filter(isOpen)
  return { total: ts.length, open: open.length, done: ts.length - open.length, left: open.reduce((s, t) => s + rem(t), 0) }
}
function projStats(projId: string) {
  const ps = d.tickets.filter((t) => t.project_id === projId)
  const done = ps.filter((t) => !isOpen(t)).length
  return { total: ps.length, done }
}
</script>

<template>
  <div>
    <h2>Overview</h2>

    <section class="card">
      <h3>Workload, next 10 workdays</h3>
      <p class="mu">Hours your deadlines need each day if spread evenly. Red bars go over your {{ hrs(cap) }} day.</p>
      <div class="chart">
        <div class="capline" :style="{ bottom: (cap / maxLoad) * 88 + '%' }"><span>{{ hrs(cap) }}</span></div>
        <div v-for="x in d.load10" :key="x.d" class="col">
          <span class="v">{{ x.h ? hrs(x.h) : '' }}</span>
          <div class="bar" :class="{ over: x.h > cap + 0.01 }" :style="{ height: (x.h / maxLoad) * 88 + '%' }"></div>
          <span class="dl">{{ DAYS[new Date(x.d + 'T00:00').getDay()] }}<br />{{ Number(x.d.slice(8)) }}</span>
        </div>
      </div>
    </section>

    <div class="teams">
      <div v-for="tm in d.teams" :key="tm.id" class="card">
        <h3>{{ tm.name }}</h3>
        <p class="mu">PM: {{ tm.pm_name || 'not set' }}</p>
        <div class="pills">
          <span class="pill">{{ teamStats(tm.id).open }} open</span>
          <span class="pill ok">{{ teamStats(tm.id).done }} done</span>
          <span class="pill">{{ hrs(teamStats(tm.id).left) }} left</span>
        </div>
        <div v-for="p in d.projects.filter((p) => p.team_id === tm.id)" :key="p.id" class="prow">
          <div class="r"><span>{{ p.name }}</span><span class="mu">{{ projStats(p.id).total ? projStats(p.id).done + '/' + projStats(p.id).total + ' done' : 'No tickets' }}</span></div>
          <div v-if="projStats(p.id).total" class="prog"><i :style="{ width: (projStats(p.id).done / projStats(p.id).total) * 100 + '%' }"></i></div>
        </div>
      </div>
    </div>

    <div class="two">
      <section class="card">
        <h3>Next deadlines</h3>
        <ul v-if="next.length" class="list">
          <li v-for="t in next" :key="t.id"><span class="pill">{{ day(t.deadline) }}</span> <span class="key">{{ t.key || '—' }}</span>{{ t.title }}</li>
        </ul>
        <p v-else class="mu">Nothing scheduled.</p>
      </section>
      <section class="card">
        <h3>Done in the last 7 days</h3>
        <ul v-if="doneThisWeek.length" class="list">
          <li v-for="t in doneThisWeek" :key="t.id"><span class="key">{{ t.key || '—' }}</span>{{ t.title }} — {{ hrs(Number(t.spent_h) || 0) }}</li>
        </ul>
        <p v-else class="mu">Nothing finished yet this week.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 16px; font-size: 22px; }
h3 { margin: 0 0 4px; font-size: 16px; }
.mu { color: var(--mu); font-size: 14px; margin: 0 0 12px; }
.card { background: var(--sf); border: 1px solid var(--ln); border-radius: var(--r); padding: 20px; margin-bottom: 16px; }
.chart { display: grid; grid-template-columns: repeat(10, 1fr); gap: 8px; height: 200px; align-items: end; position: relative; }
.capline { position: absolute; left: 0; right: 0; border-top: 2px dashed var(--mu); opacity: 0.5; }
.capline span { position: absolute; right: 0; top: -20px; font-size: 12px; color: var(--mu); background: var(--sf); padding: 0 4px; }
.col { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 6px; }
.col .v { font-size: 12px; font-weight: 600; color: var(--mu); }
.bar { width: 100%; max-width: 44px; background: var(--pr); border-radius: 8px 8px 3px 3px; min-height: 3px; }
.bar.over { background: var(--da); }
.col .dl { font-size: 12px; color: var(--mu); text-align: center; }
.teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
.pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
.pill { font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--ne-s); color: var(--ne); }
.pill.ok { background: var(--ok-s); color: var(--ok); }
.prow { padding: 9px 0; border-top: 1px solid var(--ln); }
.prow .r { display: flex; justify-content: space-between; gap: 8px; font-size: 15px; }
.prog { height: 6px; background: var(--sf2); border-radius: 3px; overflow: hidden; margin-top: 6px; }
.prog i { display: block; height: 100%; background: var(--ok); }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.list { margin: 0; padding: 0; list-style: none; }
.list li { padding: 8px 0; border-top: 1px solid var(--ln); font-size: 15px; }
.list li:first-child { border-top: 0; }
.key { font-size: 13px; font-weight: 600; color: var(--mu); background: var(--sf2); border-radius: 6px; padding: 1px 7px; margin: 0 6px; }
</style>
