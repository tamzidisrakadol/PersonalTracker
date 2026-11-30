<script setup lang="ts">
import { computed } from 'vue'
import { useData } from '../stores/data'

const d = useData()
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const day = (s: string) => (s ? s.slice(0, 10) : '')
const hrs = (h: number): string => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const parse = (s: string) => {
  const [y, m, dd] = s.split('-').map(Number)
  return new Date(y, m - 1, dd)
}
const isoLocal = (dt: Date) => {
  const z = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4)
  return z.toISOString().slice(0, 10)
}

// ticket_id -> team_id, for per-team totals
const ticketTeam = computed(() => {
  const m: Record<string, string> = {}
  for (const t of d.tickets) m[t.id] = t.team_id
  return m
})
const teamName = (id: string) => d.teams.find((t) => t.id === id)?.name ?? 'Unknown'
const logs = computed(() => d.timeLogs.map((l) => ({ ...l, d: day(l.date) })))
const totalAll = computed(() => logs.value.reduce((s, l) => s + (Number(l.hours) || 0), 0))

// Last 14 calendar days, most recent last (chart left→right = older→newer)
const byDay = computed(() => {
  const today = new Date()
  const days: { key: string; label: string; sub: string; h: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(today)
    dt.setDate(dt.getDate() - i)
    const key = isoLocal(dt)
    days.push({ key, label: DAYS[dt.getDay()], sub: String(dt.getDate()), h: 0 })
  }
  const idx: Record<string, number> = {}
  days.forEach((x, i) => (idx[x.key] = i))
  for (const l of logs.value) if (l.d in idx) days[idx[l.d]].h += Number(l.hours) || 0
  return days
})
const maxDay = computed(() => Math.max(0.001, ...byDay.value.map((x) => x.h)))

// Last 8 weeks (week starts Sunday), most recent first
const byWeek = computed(() => {
  const weekStart = (iso: string) => {
    const dt = parse(iso)
    dt.setDate(dt.getDate() - dt.getDay()) // back to Sunday
    return isoLocal(dt)
  }
  const sums: Record<string, number> = {}
  for (const l of logs.value) {
    if (!l.d) continue
    const w = weekStart(l.d)
    sums[w] = (sums[w] || 0) + (Number(l.hours) || 0)
  }
  return Object.entries(sums)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 8)
    .map(([start, h]) => ({ start, h }))
})

const byTeam = computed(() => {
  const sums: Record<string, number> = {}
  for (const l of logs.value) {
    const team = ticketTeam.value[l.ticket_id] || '—'
    sums[team] = (sums[team] || 0) + (Number(l.hours) || 0)
  }
  return Object.entries(sums)
    .sort((a, b) => b[1] - a[1])
    .map(([team, h]) => ({ team, name: teamName(team), h }))
})
</script>

<template>
  <div>
    <h2>Time log history</h2>
    <p class="mu">{{ hrs(totalAll) }} logged across {{ logs.length }} entr{{ logs.length === 1 ? 'y' : 'ies' }}.</p>

    <section class="card">
      <h3>Hours per day — last 14 days</h3>
      <div v-if="totalAll" class="chart">
        <div v-for="x in byDay" :key="x.key" class="col">
          <span class="v">{{ x.h ? hrs(x.h) : '' }}</span>
          <div class="bar" :style="{ height: (x.h / maxDay) * 88 + '%' }"></div>
          <span class="dl">{{ x.label }}<br />{{ x.sub }}</span>
        </div>
      </div>
      <p v-else class="mu">No time logged yet. Use +30m / +1h on Today.</p>
    </section>

    <div class="two">
      <section class="card">
        <h3>Hours per week</h3>
        <ul v-if="byWeek.length" class="list">
          <li v-for="w in byWeek" :key="w.start">
            <span>Week of {{ w.start }}</span><b>{{ hrs(w.h) }}</b>
          </li>
        </ul>
        <p v-else class="mu">Nothing logged yet.</p>
      </section>

      <section class="card">
        <h3>Hours per team</h3>
        <ul v-if="byTeam.length" class="list">
          <li v-for="t in byTeam" :key="t.team">
            <span>{{ t.name }}</span><b>{{ hrs(t.h) }}</b>
          </li>
        </ul>
        <p v-else class="mu">Nothing logged yet.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 4px; font-size: 22px; }
h3 { margin: 0 0 14px; font-size: 16px; }
.mu { color: var(--mu); font-size: 14px; margin: 0 0 16px; }
.card { background: var(--sf); border: 1px solid var(--ln); border-radius: var(--r); padding: 20px; margin-bottom: 16px; }
.chart { display: grid; grid-template-columns: repeat(14, 1fr); gap: 6px; height: 180px; align-items: end; }
.col { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 6px; }
.col .v { font-size: 11px; font-weight: 600; color: var(--mu); white-space: nowrap; }
.bar { width: 100%; max-width: 40px; background: var(--pr); border-radius: 6px 6px 3px 3px; min-height: 3px; }
.col .dl { font-size: 11px; color: var(--mu); text-align: center; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.list { margin: 0; padding: 0; list-style: none; }
.list li { display: flex; justify-content: space-between; gap: 8px; padding: 10px 0; border-top: 1px solid var(--ln); font-size: 15px; }
.list li:first-child { border-top: 0; }
.list b { font-weight: 600; }
@media (max-width: 560px) { .col .v, .chart .dl { font-size: 10px; } }
</style>
