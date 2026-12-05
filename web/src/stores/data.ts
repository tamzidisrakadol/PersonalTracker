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
  sort_order: number // manual Today-grid order; 0 = follow planner order
}
export interface TimeLogRec {
  id: string
  ticket_id: string
  date: string
  hours: number
  note: string
}
export interface SubtaskRec {
  id: string
  ticket_id: string
  title: string
  done: boolean
  sort_order: number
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
  sort_order: Number(t.sort_order) || 0,
})

export const useData = defineStore('data', () => {
  const teams = ref<TeamRec[]>([])
  const projects = ref<ProjectRec[]>([])
  const tickets = ref<TicketRec[]>([])
  const timeLogs = ref<TimeLogRec[]>([])
  const subtasks = ref<SubtaskRec[]>([])
  const settings = ref<Settings>({ hpd: 7, workdays: [0, 1, 2, 3, 4] })
  const settingsId = ref('')
  const loaded = ref(false)

  const plannerTickets = computed(() => tickets.value.map(toPlanner))
  const today = computed(() => isoToday())
  const planToday = computed(() => plan(plannerTickets.value, settings.value, today.value))
  const atRisk = computed(() => risks(plannerTickets.value, settings.value, today.value))
  const load10 = computed(() => forecast(plannerTickets.value, settings.value, today.value))

  async function load() {
    const [tm, pr, tk, tl, sub, st] = await Promise.all([
      pb.collection('teams').getFullList<TeamRec>({ sort: 'sort_order' }),
      pb.collection('projects').getFullList<ProjectRec>({ sort: 'sort_order' }),
      pb.collection('tickets').getFullList<TicketRec>(),
      pb.collection('time_logs').getFullList<TimeLogRec>({ sort: '-date' }),
      pb.collection('subtasks').getFullList<SubtaskRec>({ sort: 'sort_order' }),
      pb.collection('settings').getFullList<SettingsRec>(),
    ])
    teams.value = tm
    projects.value = pr
    tickets.value = tk
    timeLogs.value = tl
    subtasks.value = sub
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
    try {
      for (const c of ['teams', 'projects', 'tickets', 'time_logs', 'subtasks', 'settings']) {
        await pb.collection(c).subscribe('*', () => {
          load()
        })
      }
    } catch {
      // Offline (PWA read-only): realtime unavailable. Loaded data still renders.
      subscribed = false
    }
  }
  function reset() {
    teams.value = []
    projects.value = []
    tickets.value = []
    timeLogs.value = []
    subtasks.value = []
    loaded.value = false
    subscribed = false
    pb.realtime.unsubscribe()
  }

  // --- actions (mirror the prototype's write paths) ---
  async function setStatus(ticketId: string, status: Status) {
    await pb.collection('tickets').update(ticketId, {
      status,
      done_at: status === 'Done' ? today.value : '',
    })
  }

  // Create (no id) or update (id) a ticket. done_at kept in step with status.
  // Returns the saved record so callers can attach checklist items to a new ticket.
  async function saveTicket(rec: Partial<TicketRec>): Promise<TicketRec> {
    const data = { ...rec, done_at: rec.status === 'Done' ? rec.done_at || today.value : '' }
    return rec.id
      ? await pb.collection('tickets').update<TicketRec>(rec.id, data)
      : await pb.collection('tickets').create<TicketRec>(data)
  }
  // Persist manual Today-grid order. Planner allocation is unchanged; TodayView just
  // re-sorts the cards by sort_order. Writes sequential 0..n to the dragged subset.
  async function reorderDay(orderedIds: string[]) {
    await Promise.all(
      orderedIds.map((id, i) => {
        const t = tickets.value.find((x) => x.id === id)
        if (t) t.sort_order = i // optimistic; realtime reload confirms
        return pb.collection('tickets').update(id, { sort_order: i })
      }),
    )
  }

  async function deleteTicket(id: string) {
    await pb.collection('tickets').delete(id) // time_logs + subtasks cascade-delete server-side
  }

  const subtasksFor = (ticketId: string) =>
    subtasks.value.filter((s) => s.ticket_id === ticketId).sort((a, b) => a.sort_order - b.sort_order)
  async function addSubtask(ticketId: string, title: string, done = false, order?: number) {
    await pb.collection('subtasks').create({
      ticket_id: ticketId,
      title: title.trim(),
      done,
      sort_order: order ?? subtasksFor(ticketId).length,
    })
  }
  async function toggleSubtask(id: string, done: boolean) {
    await pb.collection('subtasks').update(id, { done })
  }
  async function removeSubtask(id: string) {
    await pb.collection('subtasks').delete(id)
  }

  async function addTeam(name = 'New team') {
    await pb.collection('teams').create({ name, pm_name: '', sort_order: teams.value.length })
  }
  async function updateTeam(id: string, patch: Partial<TeamRec>) {
    await pb.collection('teams').update(id, patch)
  }
  async function removeTeam(id: string) {
    if (tickets.value.some((t) => t.team_id === id)) throw new Error("Move or delete this team's tickets first")
    for (const p of projects.value.filter((p) => p.team_id === id)) await pb.collection('projects').delete(p.id)
    await pb.collection('teams').delete(id)
  }
  async function addProject(teamId: string, name = 'New project') {
    await pb.collection('projects').create({
      team_id: teamId,
      name,
      sort_order: projects.value.filter((p) => p.team_id === teamId).length,
    })
  }
  async function updateProject(id: string, patch: Partial<ProjectRec>) {
    await pb.collection('projects').update(id, patch)
  }
  async function removeProject(id: string) {
    if (tickets.value.some((t) => t.project_id === id)) throw new Error("Move or delete this project's tickets first")
    await pb.collection('projects').delete(id)
  }

  async function updateSettings(patch: Partial<Settings>) {
    const next = { ...settings.value }
    const body: Record<string, unknown> = {}
    if (patch.hpd !== undefined) {
      next.hpd = patch.hpd
      body.focus_hours_per_day = patch.hpd
    }
    if (patch.workdays !== undefined) {
      next.workdays = patch.workdays
      body.workdays = patch.workdays
    }
    settings.value = next
    if (settingsId.value && Object.keys(body).length) await pb.collection('settings').update(settingsId.value, body)
  }

  // One-time import of the prototype's Setup → Copy backup JSON. Skips sample tickets.
  type ImportJson = {
    settings?: { hpd?: number; workdays?: number[] }
    teams?: { id: string; name: string; pm?: string; projects?: { id: string; name: string }[] }[]
    tickets?: {
      sample?: boolean
      key?: string
      title?: string
      team: string
      project: string
      pri: Priority
      status: Status
      est?: number
      spent?: number
      due?: string
      doneAt?: string
      link?: string
      notes?: string
      log?: { d: string; h: number }[]
    }[]
  }
  async function importBackup(json: ImportJson) {
    if (!json.teams || !json.tickets) throw new Error('That does not look like a backup.')
    const teamMap: Record<string, string> = {}
    const projMap: Record<string, string> = {}
    for (const t of json.teams) {
      const rec = await pb.collection('teams').create({ name: t.name, pm_name: t.pm || '', sort_order: 0 })
      teamMap[t.id] = rec.id
      for (const p of t.projects || []) {
        const pr = await pb.collection('projects').create({ team_id: rec.id, name: p.name, sort_order: 0 })
        projMap[p.id] = pr.id
      }
    }
    for (const t of json.tickets) {
      if (t.sample) continue
      const ticket = await pb.collection('tickets').create({
        team_id: teamMap[t.team] || '',
        project_id: projMap[t.project] || '',
        key: t.key || '',
        title: t.title || '',
        priority: t.pri,
        status: t.status,
        deadline: t.due || '',
        estimate_h: Number(t.est) || 0,
        spent_h: Number(t.spent) || 0,
        link: t.link || '',
        notes: t.notes || '',
        done_at: t.doneAt || '',
      })
      for (const l of t.log || []) {
        await pb.collection('time_logs').create({ ticket_id: ticket.id, date: l.d, hours: l.h })
      }
    }
    if (json.settings) await updateSettings({ hpd: json.settings.hpd, workdays: json.settings.workdays })
  }

  return {
    teams,
    projects,
    tickets,
    timeLogs,
    subtasks,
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
    setStatus,
    saveTicket,
    deleteTicket,
    reorderDay,
    subtasksFor,
    addSubtask,
    toggleSubtask,
    removeSubtask,
    addTeam,
    updateTeam,
    removeTeam,
    addProject,
    updateProject,
    removeProject,
    updateSettings,
    importBackup,
  }
})
