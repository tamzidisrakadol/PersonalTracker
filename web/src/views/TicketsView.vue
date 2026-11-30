<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import TicketModal from '../components/TicketModal.vue'
import { isoToday, wdLeft, type Status } from '../planner/planner'
import { useData, type TicketRec } from '../stores/data'

const d = useData()
const STATUSES: Status[] = ['To do', 'In progress', 'In review', 'Blocked', 'Done']
const PI: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 }

const f = reactive({ q: '', team: '', st: 'open' as string, sort: 'urg' as string })
const editing = ref<TicketRec | null>(null)
const showModal = ref(false)

const day = (s: string) => (s ? s.slice(0, 10) : '')
const isOpen = (t: TicketRec) => t.status !== 'Done'
const today = isoToday()
const teamName = (id: string) => d.teams.find((t) => t.id === id)?.name ?? '?'
const projName = (id: string) => d.projects.find((p) => p.id === id)?.name ?? '?'

function dueText(t: TicketRec): string {
  const due = day(t.deadline)
  if (!due) return 'No deadline'
  if (!isOpen(t)) return t.done_at ? 'Done ' + day(t.done_at) : 'Done'
  const n = wdLeft(due, d.settings, today)
  if (n < 0) return 'Overdue'
  if (due === today) return 'Due today'
  return `Due ${due} · ${n} wd`
}

const list = computed(() => {
  const dk = (t: TicketRec) => day(t.deadline) || '9999'
  const rows = d.tickets.filter((t) => {
    if (f.team && t.team_id !== f.team) return false
    if (f.st === 'open' ? !isOpen(t) : f.st !== 'all' && t.status !== f.st) return false
    if (f.q && !(`${t.key} ${t.title} ${t.notes}`.toLowerCase().includes(f.q.toLowerCase()))) return false
    return true
  })
  rows.sort((a, b) => {
    if (f.sort === 'due') return dk(a) < dk(b) ? -1 : 1
    if (f.sort === 'pri') return PI[a.priority] - PI[b.priority] || (dk(a) < dk(b) ? -1 : 1)
    const ov = (t: TicketRec) => (isOpen(t) && day(t.deadline) && day(t.deadline) < today ? 1 : 0)
    return (
      (isOpen(b) ? 1 : 0) - (isOpen(a) ? 1 : 0) ||
      ov(b) - ov(a) ||
      PI[a.priority] - PI[b.priority] ||
      (dk(a) < dk(b) ? -1 : 1)
    )
  })
  return rows
})

function openNew() {
  editing.value = null
  showModal.value = true
}
function openEdit(t: TicketRec) {
  editing.value = t
  showModal.value = true
}
</script>

<template>
  <div>
    <div class="head">
      <h2>Tickets</h2>
      <button class="pri" @click="openNew">+ New ticket</button>
    </div>

    <div class="tools">
      <input v-model="f.q" type="search" placeholder="Search key, title or notes" />
      <select v-model="f.team">
        <option value="">All teams</option>
        <option v-for="t in d.teams" :key="t.id" :value="t.id">{{ t.name }}</option>
      </select>
      <select v-model="f.st">
        <option value="open">Open tickets</option>
        <option value="all">All tickets</option>
        <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
      </select>
      <select v-model="f.sort">
        <option value="urg">Most urgent</option>
        <option value="due">By deadline</option>
        <option value="pri">By priority</option>
      </select>
    </div>

    <p class="count">{{ list.length }} ticket{{ list.length === 1 ? '' : 's' }}</p>

    <div v-if="!list.length" class="empty">No tickets match these filters.</div>
    <table v-else>
      <thead>
        <tr><th>Ticket</th><th>Team</th><th>Priority</th><th>Status</th><th>Deadline</th><th class="n">Time</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="t in list" :key="t.id" :class="{ done: !isOpen(t) }">
          <td>
            <span class="key">{{ t.key || '—' }}</span><b>{{ t.title }}</b>
            <a v-if="/^https:\/\//.test(t.link)" :href="t.link" target="_blank" rel="noopener">↗</a>
          </td>
          <td>{{ teamName(t.team_id) }}<div class="sub">{{ projName(t.project_id) }}</div></td>
          <td><span class="pill">{{ t.priority }}</span></td>
          <td>
            <select :value="t.status" @change="d.setStatus(t.id, ($event.target as HTMLSelectElement).value as Status)">
              <option v-for="s in STATUSES" :key="s" :value="s">{{ s }}</option>
            </select>
          </td>
          <td class="sub">{{ dueText(t) }}</td>
          <td class="n">{{ t.spent_h }}h / {{ t.estimate_h ? t.estimate_h + 'h' : '?' }}</td>
          <td><button class="edit" @click="openEdit(t)">Edit</button></td>
        </tr>
      </tbody>
    </table>

    <TicketModal v-if="showModal" :ticket="editing" @close="showModal = false" />
  </div>
</template>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
h2 { margin: 0; font-size: 22px; }
.pri { min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: var(--pr); color: var(--on-pr); font: inherit; font-weight: 600; cursor: pointer; }
.tools { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 8px; }
.tools input, .tools select { min-height: 44px; padding: 9px 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; }
.tools input { flex: 2 1 240px; }
.tools select { flex: 1 1 150px; }
.count { color: var(--mu); font-size: 14px; margin: 4px 0 12px; }
.empty { color: var(--mu); padding: 32px; text-align: center; border: 1px dashed var(--ln); border-radius: 12px; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 13px; color: var(--mu); font-weight: 600; padding: 10px 12px; background: var(--sf2); }
th.n, td.n { text-align: right; white-space: nowrap; }
td { padding: 12px; border-bottom: 1px solid var(--ln); font-size: 15px; vertical-align: middle; }
tr.done td { opacity: 0.6; }
.key { font-size: 13px; font-weight: 600; color: var(--mu); background: var(--sf2); border-radius: 6px; padding: 1px 7px; margin-right: 6px; }
.sub { color: var(--mu); font-size: 13px; }
.pill { font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--ne-s); color: var(--ne); text-transform: capitalize; }
td select { min-height: 34px; padding: 2px 8px; border: 1px solid var(--ln); border-radius: 99px; background: var(--sf); color: var(--ink); font: inherit; font-size: 13px; font-weight: 600; }
.edit { min-height: 34px; padding: 0 12px; border: 1px solid var(--ln); border-radius: 10px; background: var(--sf); color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
a { color: var(--pr); text-decoration: none; margin-left: 4px; }
@media (max-width: 720px) { table, thead, tbody, th, td, tr { display: block; } thead { display: none; } tr { border: 1px solid var(--ln); border-radius: 10px; margin-bottom: 10px; padding: 8px; } td { border: 0; padding: 4px 8px; } td.n { text-align: left; } }
</style>
