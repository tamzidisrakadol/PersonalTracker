import { describe, expect, it } from 'vitest'
import { hoursFromMs } from './duration'

const H = 3.6e6 // ms per hour

describe('hoursFromMs', () => {
  it('rounds to the nearest quarter hour', () => {
    expect(hoursFromMs(0)).toBe(0)
    expect(hoursFromMs(8 * 60e3)).toBe(0.25) // 8 min -> 0.25 (past the 7.5 min threshold)
    expect(hoursFromMs(7 * 60e3)).toBe(0) // 7 min -> 0 (not logged)
    expect(hoursFromMs(1.5 * H)).toBe(1.5)
    expect(hoursFromMs(2.1 * H)).toBe(2) // 2h6m -> 2
  })
  it('never returns a negative value', () => {
    expect(hoursFromMs(-5000)).toBe(0)
  })
})
