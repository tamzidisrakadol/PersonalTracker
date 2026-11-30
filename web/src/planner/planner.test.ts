import { describe, expect, it } from 'vitest'
import { forecast, plan, risks, type Settings, type Ticket } from './planner'

// Prototype's 8 sample tickets (from prototype/tracker.html state), today = Sunday 29 Nov 2026.
const TODAY = '2026-11-29'
const SETTINGS: Settings = { hpd: 7, workdays: [0, 1, 2, 3, 4] } // Sun–Thu

const mk = (p: Partial<Ticket>): Ticket => ({
  id: '',
  key: '',
  title: '',
  team: '',
  project: '',
  pri: 'medium',
  status: 'To do',
  est: 0,
  spent: 0,
  due: '',
  ...p,
})

const SAMPLES: Ticket[] = [
  mk({ id: 's1', key: 'BRD-412', pri: 'critical', status: 'In progress', est: 6, spent: 2, due: '2026-12-01' }),
  mk({ id: 's2', key: 'BRD-398', pri: 'high', status: 'To do', est: 12, spent: 0, due: '2026-12-08' }),
  mk({ id: 's3', key: 'DSG-77', pri: 'medium', status: 'To do', est: 10, spent: 0, due: '2026-12-10' }),
  mk({ id: 's4', key: 'LS3-21', pri: 'high', status: 'In review', est: 4, spent: 3, due: '2026-12-02' }),
  mk({ id: 's5', key: 'LS7-09', pri: 'medium', status: 'To do', est: 5, spent: 0, due: '2026-12-06' }),
  mk({ id: 's6', key: 'LS1-14', pri: 'low', status: 'To do', est: 1.5, spent: 0, due: '' }),
  mk({ id: 's7', key: 'BRD-405', pri: 'high', status: 'Blocked', est: 4, spent: 1, due: '2026-12-03' }),
  mk({ id: 's8', key: 'DSG-71', pri: 'medium', status: 'Done', est: 3, spent: 3, due: '2026-11-27', doneAt: '2026-11-26' }),
]

describe('plan() — locked prototype outputs', () => {
  const p = plan(SAMPLES, SETTINGS, TODAY)

  it("today's plan, in order", () => {
    expect(p.rows.map((x) => [x.t.key, x.alloc])).toEqual([
      ['BRD-412', 2.5],
      ['LS3-21', 0.5],
      ['BRD-398', 1.75],
      ['LS7-09', 1],
      ['DSG-77', 1],
      ['LS1-14', 0.25],
    ])
  })

  it('total planned is 7h, never above focus hours', () => {
    const total = p.rows.reduce((s, x) => s + x.alloc, 0)
    expect(total).toBeCloseTo(7, 10)
    expect(total).toBeLessThanOrEqual(SETTINGS.hpd + 1e-9)
  })

  it('skips Blocked and Done tickets', () => {
    const keys = p.rows.map((x) => x.t.key)
    expect(keys).not.toContain('BRD-405') // Blocked
    expect(keys).not.toContain('DSG-71') // Done
  })
})

describe('risks()', () => {
  it('none at risk for the sample set', () => {
    expect(risks(SAMPLES, SETTINGS, TODAY)).toEqual([])
  })
})

describe('forecast() — 10-workday load', () => {
  // NOTE: docs/requirements.md lists [5,5,5,3.5,3.25,3.25,2.5,2.5,1,1], but the prototype
  // (the behavioural source of truth, and which plan()/risks() match exactly above) actually
  // spreads each ticket's work-left evenly over its workdays-left, giving the curve below.
  // Both sum to 32h total. The doc's row is a hand-calc approximation; this asserts real behaviour.
  it('matches the prototype per-day load', () => {
    const load = forecast(SAMPLES, SETTINGS, TODAY).map((x) => Number(x.h.toFixed(2)))
    expect(load).toEqual([4.92, 4.92, 4.92, 3.58, 3.33, 3.33, 2.5, 2.5, 1, 1])
  })
})

describe('extra rules from the spec', () => {
  it('an overdue ticket is planned first', () => {
    const t = [
      mk({ id: 'a', key: 'OLD-1', pri: 'low', status: 'To do', est: 2, spent: 0, due: '2026-11-20' }),
      mk({ id: 'b', key: 'NEW-1', pri: 'critical', status: 'To do', est: 2, spent: 0, due: '2026-12-10' }),
    ]
    expect(plan(t, SETTINGS, TODAY).rows[0].t.key).toBe('OLD-1')
  })

  it('a day with less capacity than needed flags the shortfall', () => {
    // 20h of critical work due tomorrow, only 7h/day capacity.
    const t = [mk({ id: 'c', key: 'HOT-1', pri: 'critical', status: 'To do', est: 20, spent: 0, due: '2026-11-30' })]
    const p = plan(t, SETTINGS, TODAY)
    expect(p.short.length).toBe(1)
    expect(p.short[0].t.key).toBe('HOT-1')
    expect(risks(t, SETTINGS, TODAY).length).toBe(1)
  })

  it('a non-workday plans for the next workday (forecast starts on a workday)', () => {
    // Fri 4 Dec 2026 is not a workday; first forecast day must be the next workday (Sun 6 Dec).
    const friday = '2026-12-04'
    const load = forecast(SAMPLES, SETTINGS, friday)
    expect(load[0].d).toBe('2026-12-06')
  })
})
