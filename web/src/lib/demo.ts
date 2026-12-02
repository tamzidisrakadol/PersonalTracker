// Demo mode: a tiny in-memory stand-in for PocketBase so the public GitHub Pages
// build runs with sample data and no backend/login. The stores use only a small
// slice of the PB API, so mocking that slice lets every view work unchanged.
// Edits persist in the browser (localStorage), like the original prototype.

export const DEMO = import.meta.env.VITE_DEMO === '1'

const KEY = 'wt-demo'
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

const iso = (dt: Date) => {
  const z = new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4)
  return z.toISOString().slice(0, 10)
}
const rel = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return iso(d)
}

type Row = Record<string, unknown> & { id: string }
interface DemoDb {
  teams: Row[]
  projects: Row[]
  tickets: Row[]
  time_logs: Row[]
  subtasks: Row[]
  settings: Row[]
}

function seed(): DemoDb {
  const teams: Row[] = [
    { id: 'brd', name: 'Broadcast', pm_name: 'Lena', sort_order: 0 },
    { id: 'dsg', name: 'Deshigram', pm_name: 'Ravi', sort_order: 1 },
    { id: 'ls', name: 'Live stream', pm_name: 'Mei', sort_order: 2 },
  ]
  const projects: Row[] = [
    { id: 'brd-a', team_id: 'brd', name: 'Android', sort_order: 0 },
    { id: 'brd-i', team_id: 'brd', name: 'iOS', sort_order: 1 },
    { id: 'dsg-a', team_id: 'dsg', name: 'Android', sort_order: 0 },
    { id: 'ls-1', team_id: 'ls', name: 'Client 1', sort_order: 0 },
    { id: 'ls-3', team_id: 'ls', name: 'Client 3', sort_order: 1 },
    { id: 'ls-7', team_id: 'ls', name: 'Client 7', sort_order: 2 },
  ]
  const tk = (o: Partial<Row>): Row => ({
    id: genId(),
    key: '',
    title: '',
    team_id: '',
    project_id: '',
    priority: 'medium',
    status: 'To do',
    deadline: '',
    estimate_h: 0,
    spent_h: 0,
    link: '',
    notes: '',
    done_at: '',
    ...o,
  })
  // Due dates are relative to today so the demo always looks current.
  const tickets: Row[] = [
    tk({ key: 'BRD-412', title: 'Crash when switching channels during playback', team_id: 'brd', project_id: 'brd-a', priority: 'critical', status: 'In progress', estimate_h: 6, spent_h: 2, deadline: rel(2) }),
    tk({ key: 'BRD-398', title: 'Picture-in-picture support', team_id: 'brd', project_id: 'brd-i', priority: 'high', status: 'To do', estimate_h: 12, deadline: rel(5) }),
    tk({ key: 'DSG-77', title: 'Offline caching for the news feed', team_id: 'dsg', project_id: 'dsg-a', priority: 'medium', status: 'To do', estimate_h: 10, deadline: rel(7) }),
    tk({ key: 'LS3-21', title: 'Custom watermark on the stream', team_id: 'ls', project_id: 'ls-3', priority: 'high', status: 'In review', estimate_h: 4, spent_h: 3, deadline: rel(1) }),
    tk({ key: 'LS7-09', title: 'Chat moderation: blocked words list', team_id: 'ls', project_id: 'ls-7', priority: 'medium', status: 'To do', estimate_h: 5, deadline: rel(3) }),
    tk({ key: 'LS1-14', title: 'New app icon and splash screen', team_id: 'ls', project_id: 'ls-1', priority: 'low', status: 'To do', estimate_h: 1.5 }),
    tk({ key: 'BRD-405', title: 'Google sign-in fails on some devices', team_id: 'brd', project_id: 'brd-a', priority: 'high', status: 'Blocked', estimate_h: 4, spent_h: 1, deadline: rel(0), notes: 'Waiting for backend fix' }),
    tk({ key: 'DSG-71', title: 'Bangla font rendering on Android 9', team_id: 'dsg', project_id: 'dsg-a', priority: 'medium', status: 'Done', estimate_h: 3, spent_h: 3, done_at: rel(-2) }),
  ]
  const tid = (key: string) => tickets.find((t) => t.key === key)!.id
  const time_logs: Row[] = [
    { id: genId(), ticket_id: tid('BRD-412'), date: rel(-1), hours: 2, note: '' },
    { id: genId(), ticket_id: tid('LS3-21'), date: rel(-1), hours: 1.5, note: '' },
    { id: genId(), ticket_id: tid('LS3-21'), date: rel(-3), hours: 1.5, note: '' },
    { id: genId(), ticket_id: tid('DSG-71'), date: rel(-2), hours: 3, note: '' },
    { id: genId(), ticket_id: tid('BRD-405'), date: rel(-4), hours: 1, note: '' },
  ]
  const sub = (ticketKey: string, title: string, done: boolean, i: number): Row => ({
    id: genId(),
    ticket_id: tid(ticketKey),
    title,
    done,
    sort_order: i,
  })
  const subtasks: Row[] = [
    sub('BRD-412', 'Reproduce on a test device', true, 0),
    sub('BRD-412', 'Add a guard around the channel switch', false, 1),
    sub('BRD-412', 'Write a regression test', false, 2),
    sub('DSG-77', 'Pick a cache library', true, 0),
    sub('DSG-77', 'Wire it into the feed', false, 1),
  ]
  const settings: Row[] = [
    { id: 'set0', focus_hours_per_day: 7, workdays: [0, 1, 2, 3, 4], reminder_time: '09:00', timezone: 'Asia/Dhaka' },
  ]
  return { teams, projects, tickets, time_logs, subtasks, settings }
}

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const db = JSON.parse(raw) as DemoDb
      // Backfill collections added after this session first seeded (e.g. subtasks).
      for (const k of ['teams', 'projects', 'tickets', 'time_logs', 'subtasks', 'settings'] as (keyof DemoDb)[]) {
        if (!db[k]) db[k] = []
      }
      return db
    }
  } catch (e) {
    /* ignore */
  }
  const db = seed()
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch (e) {
    /* ignore */
  }
  return db
}

export function makeDemoPb() {
  const db = load()
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch (e) {
      /* ignore */
    }
  }

  // Realtime stand-in: the store subscribes '*' and reloads on any change (see stores/data.ts).
  const subs = new Set<() => void>()
  const notify = () => subs.forEach((cb) => cb())

  const collection = (name: keyof DemoDb) => ({
    async getFullList(opts?: { sort?: string }) {
      let rows = db[name].map((r) => ({ ...r }))
      const sort = opts?.sort
      if (sort) {
        const desc = sort.startsWith('-')
        const field = desc ? sort.slice(1) : sort
        rows.sort((a, b) => ((a[field] as number | string) < (b[field] as number | string) ? -1 : 1) * (desc ? -1 : 1))
      }
      return rows
    },
    async create(data: Record<string, unknown>) {
      const rec = { ...data, id: genId() } as Row
      db[name].push(rec)
      persist()
      notify()
      return { ...rec }
    },
    async update(id: string, data: Record<string, unknown>) {
      const rec = db[name].find((r) => r.id === id)
      if (rec) Object.assign(rec, data)
      persist()
      notify()
      return { ...(rec as Row) }
    },
    async delete(id: string) {
      db[name] = db[name].filter((r) => r.id !== id)
      if (name === 'tickets') {
        db.time_logs = db.time_logs.filter((l) => l.ticket_id !== id) // cascade
        db.subtasks = db.subtasks.filter((s) => s.ticket_id !== id)
      }
      persist()
      notify()
      return true
    },
    async subscribe(_topic: string, cb: () => void) {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  })

  return {
    autoCancellation() {},
    collection,
    realtime: { unsubscribe() {} },
    authStore: { isValid: true, record: { id: 'demo', email: 'demo@demo' }, token: '', onChange() {}, clear() {} },
  }
}
