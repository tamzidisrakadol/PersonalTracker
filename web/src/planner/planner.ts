// Planning logic — ported verbatim from prototype/tracker.html (the six rules in
// docs/requirements.md). Rules unchanged; only made pure: `today` is injected so the
// output is deterministic. Do not alter the maths without updating planner.test.ts.

export type Priority = 'critical' | 'high' | 'medium' | 'low'
export type Status = 'To do' | 'In progress' | 'In review' | 'Blocked' | 'Done'

export interface Ticket {
  id: string
  key: string
  title: string
  team: string
  project: string
  pri: Priority
  status: Status
  est: number
  spent: number
  due: string // 'YYYY-MM-DD' or '' for no deadline
  log?: { d: string; h: number }[]
  doneAt?: string
  [k: string]: unknown
}

export interface Settings {
  hpd: number // focus hours per workday
  workdays: number[] // 0=Sun .. 6=Sat
}

export interface PlanRow {
  t: Ticket
  r: number // work left
  days: number | null // workdays left (null = no deadline)
  over: boolean // overdue
  base: number // today's minimum
  alloc: number // hours allocated today
}
export interface PlanResult {
  cap: number
  rows: PlanRow[]
  later: PlanRow[]
  short: PlanRow[]
}
export interface Risk {
  t: Ticket
  gap: number
}
export interface Load {
  d: string
  h: number
}

const PRI = [
  { k: 'critical', w: 8 },
  { k: 'high', w: 4 },
  { k: 'medium', w: 2 },
  { k: 'low', w: 1 },
] as const
const P: Record<Priority, { w: number; i: number }> = Object.fromEntries(
  PRI.map((p, i) => [p.k, { w: p.w, i }]),
) as Record<Priority, { w: number; i: number }>

const iso = (d: Date): string => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
  return z.toISOString().slice(0, 10)
}
export const isoToday = (): string => iso(new Date())
const parse = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const isWork = (d: Date, settings: Settings): boolean => settings.workdays.includes(d.getDay())
const rem = (t: Ticket): number => Math.max((Number(t.est) || 0) - (Number(t.spent) || 0), 0)
const isOpen = (t: Ticket): boolean => t.status !== 'Done'

export function wdLeft(dl: string, settings: Settings, today: string): number {
  const t = parse(today),
    e = parse(dl)
  if (e < t) return -1
  let n = 0
  for (const d = new Date(t); d <= e; d.setDate(d.getDate() + 1)) if (isWork(d, settings)) n++
  return n
}

export function plan(tickets: Ticket[], settings: Settings, today: string = isoToday()): PlanResult {
  const cap = settings.hpd
  const rows: PlanRow[] = tickets
    .filter((t) => isOpen(t) && t.status !== 'Blocked' && rem(t) > 0)
    .map((t) => {
      let days: number | null = null,
        over = false
      if (t.due) {
        const n = wdLeft(t.due, settings, today)
        if (n < 0) {
          over = true
          days = 1
        } else days = Math.max(n, 1)
      }
      const r = rem(t)
      return { t, r, days, over, base: days ? r / days : 0, alloc: 0 }
    })
  rows.sort(
    (a, b) =>
      Number(b.over) - Number(a.over) ||
      P[a.t.pri].i - P[b.t.pri].i ||
      ((a.t.due || '9') < (b.t.due || '9') ? -1 : 1),
  )
  let left = cap
  for (const x of rows) {
    x.alloc = Math.min(x.base, left)
    left -= x.alloc
  }
  const short = rows.filter((x) => x.alloc + 1e-6 < x.base)
  for (let g = 0; g < 40 && left > 0.01; g++) {
    const el = rows.filter((x) => x.r - x.alloc > 0.01)
    if (!el.length) break
    const W = el.reduce((s, x) => s + P[x.t.pri].w, 0)
    let used = 0
    for (const x of el) {
      const a = Math.min((left * P[x.t.pri].w) / W, x.r - x.alloc)
      x.alloc += a
      used += a
    }
    left -= used
    if (used < 0.001) break
  }
  rows.forEach((x) => {
    const r = Math.floor(x.alloc * 4 + 1e-6) / 4
    x.alloc = x.alloc > 0 ? Math.max(r, 0.25) : 0
  })
  let sum = rows.reduce((s, x) => s + x.alloc, 0),
    free = Math.floor((cap - sum) * 4 + 1e-6) / 4
  for (const x of rows) {
    if (free < 0.25) break
    const add = Math.min(free, Math.floor((x.r - x.alloc) * 4) / 4)
    if (add > 0) {
      x.alloc += add
      free -= add
    }
  }
  for (const x of [...rows].reverse()) {
    while (sum > cap + 1e-6 && x.alloc > 0.25 && x.alloc - 0.25 >= x.base - 1e-6) {
      x.alloc -= 0.25
      sum -= 0.25
    }
  }
  return {
    cap,
    rows: rows.filter((x) => x.alloc > 0),
    later: rows.filter((x) => !x.alloc),
    short,
  }
}

export function risks(tickets: Ticket[], settings: Settings, today: string = isoToday()): Risk[] {
  const cap = settings.hpd
  let cum = 0
  const out: Risk[] = []
  tickets
    .filter((t) => isOpen(t) && t.status !== 'Blocked' && t.due && rem(t) > 0)
    .sort((a, b) => (a.due < b.due ? -1 : 1))
    .forEach((t) => {
      cum += rem(t)
      const n = Math.max(wdLeft(t.due, settings, today), 0)
      if (cum > n * cap + 0.01) out.push({ t, gap: cum - n * cap })
    })
  return out
}

export function forecast(
  tickets: Ticket[],
  settings: Settings,
  today: string = isoToday(),
  n = 10,
): Load[] {
  const days: string[] = [],
    d = parse(today)
  if (!settings.workdays.length) return []
  while (days.length < n) {
    if (isWork(d, settings)) days.push(iso(d))
    d.setDate(d.getDate() + 1)
  }
  const load = days.map(() => 0)
  tickets
    .filter((t) => isOpen(t) && t.status !== 'Blocked' && t.due && rem(t) > 0)
    .forEach((t) => {
      const k = Math.max(wdLeft(t.due, settings, today), 1),
        per = rem(t) / k
      for (let i = 0; i < Math.min(k, n); i++) load[i] += per
    })
  return days.map((d, i) => ({ d, h: load[i] }))
}
