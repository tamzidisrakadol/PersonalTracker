import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { pb } from '../lib/pb'
import {
  forecast,
  isoToday,
  plan,
  risks,
  type Priority,
  type Settings,
  type Status,
  type Ticket as PlannerTicket,
} from '../planner/planner'

// PocketBase record shapes (field names differ from the planner's).
export interface TeamRec {
  id: string
  name: string
  pm_name: string
  sort_order: number
}
export interface ProjectRec {
  id: string
  team_id: string
  name: string
  sort_order: number
}
export interface TicketRec {
  id: string
  team_id: string
  project_id: string
  key: string
  title: string
  priority: Priority
  status: Status
  deadline: string
  estimate_h: number
  spent_h: number
  link: string
  notes: string
  done_at: string
}
interface SettingsRec {
  id: string
  focus_hours_per_day: number
  workdays: number[]
  reminder_time: string
  timezone: string
}

// PocketBase stores dates as 'YYYY-MM-DD 00:00:00.000Z'; the planner wants 'YYYY-MM-DD' or ''.
const day = (d: string): string => (d ? d.slice(0, 10) : '')

const toPlanner = (t: TicketRec): PlannerTicket => ({
  id: t.id,
  key: t.key,
  title: t.title,
  team: t.team_id,
  project: t.project_id,
  pri: t.priority,
  status: t.status,
  est: Number(t.estimate_h) || 0,
  spent: Number(t.spent_h) || 0,
  due: day(t.deadline),
})

export const useData = defineStore('data', () => {
  const teams = ref<TeamRec[]>([])
  const projects = ref<ProjectRec[]>([])
  const tickets = ref<TicketRec[]>([])
  const settings = ref<Settings>({ hpd: 7, workdays: [0, 1, 2, 3, 4] })
  const settingsId = ref('')
  const loaded = ref(false)

  const plannerTickets = computed(() => tickets.value.map(toPlanner))
  const today = computed(() => isoToday())
  const planToday = computed(() => plan(plannerTickets.value, settings.value, today.value))
  const atRisk = computed(() => risks(plannerTickets.value, settings.value, today.value))
  const load10 = computed(() => forecast(plannerTickets.value, settings.value, today.value))

  async function load() {
    const [tm, pr, tk, st] = await Promise.all([
      pb.collection('teams').getFullList<TeamRec>({ sort: 'sort_order' }),
      pb.collection('projects').getFullList<ProjectRec>({ sort: 'sort_order' }),
      pb.collection('tickets').getFullList<TicketRec>(),
      pb.collection('settings').getFullList<SettingsRec>(),
    ])
    teams.value = tm
    projects.value = pr
    tickets.value = tk
    if (st[0]) {
      settingsId.value = st[0].id
      settings.value = { hpd: Number(st[0].focus_hours_per_day) || 7, workdays: st[0].workdays || [0, 1, 2, 3, 4] }
    }
    loaded.value = true
  }

  // Realtime: any change on any device reloads (small dataset, one user — simplest correct sync).
  let subscribed = false
  async function subscribe() {
    if (subscribed) return
    subscribed = true
    for (const c of ['teams', 'projects', 'tickets', 'time_logs', 'settings']) {
      await pb.collection(c).subscribe('*', () => {
        load()
      })
    }
  }
  function reset() {
    teams.value = []
    projects.value = []
    tickets.value = []
    loaded.value = false
    subscribed = false
    pb.realtime.unsubscribe()
  }

  // --- actions (mirror the prototype's write paths) ---
  async function logTime(ticketId: string, hours: number) {
    const t = tickets.value.find((x) => x.id === ticketId)
    if (!t) return
    await pb.collection('time_logs').create({ ticket_id: ticketId, date: today.value, hours })
    const patch: Partial<TicketRec> = { spent_h: (Number(t.spent_h) || 0) + hours }
    if (t.status === 'To do') patch.status = 'In progress'
    await pb.collection('tickets').update(ticketId, patch)
  }

  async function setStatus(ticketId: string, status: Status) {
    await pb.collection('tickets').update(ticketId, {
      status,
      done_at: status === 'Done' ? today.value : '',
    })
  }

  return {
    teams,
    projects,
    tickets,
    settings,
    settingsId,
    loaded,
    plannerTickets,
    planToday,
    atRisk,
    load10,
    load,
    subscribe,
    reset,
    logTime,
    setStatus,
  }
})
