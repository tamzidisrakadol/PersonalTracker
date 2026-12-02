<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, type TicketRec } from '../stores/data'

const d = useData()
const day = (s: string) => (s ? s.slice(0, 10) : '')
const hrs = (h: number): string => (Math.round(h * 4) / 4).toString().replace(/\.0+$/, '') + 'h'
const isOpen = (t: TicketRec) => t.status !== 'Done'
const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)

// gap per ticket id, from the planner's risk check
const riskGap = computed(() => {
  const m: Record<string, number> = {}
  for (const r of d.atRisk) m[r.t.id] = r.gap
  return m
})
// hours logged this week per ticket id
const weekHoursByTicket = computed(() => {
  const m: Record<string, number> = {}
  for (const l of d.timeLogs) if (day(l.date) >= weekAgo) m[l.ticket_id] = (m[l.ticket_id] || 0) + (Number(l.hours) || 0)
  return m
})

interface Summary {
  id: string
  name: string
  pm: string
  done: TicketRec[]
  inProgress: TicketRec[]
  atRisk: TicketRec[]
  weekHours: number
  text: string
}

const summaries = computed<Summary[]>(() =>
  d.teams.map((tm) => {
    const ts = d.tickets.filter((t) => t.team_id === tm.id)
    const done = ts.filter((t) => !isOpen(t) && day(t.done_at) >= weekAgo)
    const inProgress = ts.filter((t) => t.status === 'In progress' || t.status === 'In review')
    const atRisk = ts.filter((t) => t.id in riskGap.value)
    const weekHours = ts.reduce((s, t) => s + (weekHoursByTicket.value[t.id] || 0), 0)

    const line = (t: TicketRec) => `- ${t.key || '—'} ${t.title}`
    const parts = [`${tm.name} — week update`, '']
    parts.push('Done this week:', ...(done.length ? done.map(line) : ['- (nothing)']), '')
    parts.push('In progress:', ...(inProgress.length ? inProgress.map((t) => `${line(t)} (${hrs(t.spent_h)}/${t.estimate_h ? hrs(t.estimate_h) : '?'})`) : ['- (nothing)']), '')
    if (atRisk.length) parts.push('At risk:', ...atRisk.map((t) => `${line(t)} (${hrs(riskGap.value[t.id])} short)`), '')
    parts.push(`Hours logged this week: ${hrs(weekHours)}`)

    return { id: tm.id, name: tm.name, pm: tm.pm_name, done, inProgress, atRisk, weekHours, text: parts.join('\n') }
  }),
)

const copied = ref('')
async function copy(s: Summary) {
  try {
    await navigator.clipboard.writeText(s.text)
    copied.value = s.id
    setTimeout(() => (copied.value = ''), 2000)
  } catch {
    copied.value = 'fail:' + s.id
  }
}
</script>

<template>
  <div>
    <h2>Weekly summary</h2>
    <p class="mu">A copy-ready update per team for when you check in with each PM.</p>

    <section v-for="s in summaries" :key="s.id" class="card">
      <div class="head">
        <div><h3>{{ s.name }}</h3><span class="mu">PM: {{ s.pm || 'not set' }}</span></div>
        <button class="copy" @click="copy(s)">
          {{ copied === s.id ? 'Copied ✓' : copied === 'fail:' + s.id ? 'Copy blocked' : 'Copy' }}
        </button>
      </div>
      <pre>{{ s.text }}</pre>
    </section>

    <p v-if="!summaries.length" class="mu">No teams yet.</p>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 4px; font-size: 22px; }
h3 { margin: 0; font-size: 16px; }
.mu { color: var(--mu); font-size: 14px; }
.card { background: var(--sf); border: 1px solid var(--ln); border-radius: var(--r); padding: 20px; margin: 16px 0; }
.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
.copy { min-height: 38px; padding: 0 14px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.copy:hover { background: var(--sf2); }
pre { margin: 0; padding: 14px; background: var(--sf2); border-radius: 10px; font: 13px/1.6 ui-monospace, monospace; white-space: pre-wrap; color: var(--ink); }
</style>
