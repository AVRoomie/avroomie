import { describe, expect, it } from 'vitest'
import { planRoom, roomForSeats, seatsForRoom, tierForSeats } from './layout'

describe('tierForSeats', () => {
  it.each([
    [2, 'huddle'],
    [4, 'huddle'],
    [6, 'small'],
    [8, 'medium'],
    [12, 'medium'],
    [16, 'large'],
  ])('%i seats → %s', (seats, tier) => {
    expect(tierForSeats(seats).id).toBe(tier)
  })
})

describe('room size ↔ seats', () => {
  it('a room built for N seats fits at least N seats', () => {
    for (const seats of [2, 4, 6, 8, 10, 12, 16]) {
      const room = roomForSeats(seats)
      expect(seatsForRoom(room.lengthFt, room.widthFt)).toBeGreaterThanOrEqual(seats)
    }
  })

  it('matches the manufacturer room classes it is calibrated to (HP Poly series page)', () => {
    expect(seatsForRoom(15, 10)).toBe(4)
    expect(seatsForRoom(20, 15)).toBe(8)
    expect(seatsForRoom(28, 15)).toBe(16)
  })

  it('a room too narrow for a table still returns the minimum of 2', () => {
    expect(seatsForRoom(20, 6)).toBe(2)
  })
})

describe('planRoom', () => {
  it('needs seats or dimensions', () => {
    expect(planRoom({ displays: 1, mode: 'BYOD' })).toBeNull()
  })

  it('estimates the room from seats and labels it estimated', () => {
    const plan = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
    expect(plan.seats.source).toBe('entered')
    expect(plan.lengthFt.source).toBe('estimated')
    expect(plan.tier.id).toBe('medium')
    expect(plan.micPods).toBe(1)
  })

  it('estimates seats from dimensions', () => {
    const plan = planRoom({ lengthFt: 20, widthFt: 12, displays: 1, mode: 'MTR' })!
    expect(plan.seats.source).toBe('estimated')
    expect(plan.lengthFt.source).toBe('entered')
  })

  it('warns when seats do not fit the room but still returns a plan', () => {
    const plan = planRoom({ seats: 12, lengthFt: 12, widthFt: 10, displays: 1, mode: 'BYOD' })!
    expect(plan.warnings[0]).toMatch(/tight/)
  })

  it('warns about two displays in a huddle room', () => {
    const plan = planRoom({ seats: 3, displays: 2, mode: 'BYOD' })!
    expect(plan.warnings.some((w) => w.includes('Huddle'))).toBe(true)
  })
})

describe('estimated rooms say so (Jonathan, site review 2)', () => {
  it('a room from seats alone is flagged as an estimate, an entered room is not', () => {
    const est = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
    expect(est.lengthFt.source).toBe('estimated')
    expect(est.reasons.some((r) => r.startsWith("Room size is an estimate from AVRoomie's layout rules"))).toBe(true)
    const entered = planRoom({ seats: 8, displays: 1, mode: 'MTR', lengthFt: 22, widthFt: 14 })!
    expect(entered.reasons.some((r) => r.startsWith('Room size is an estimate'))).toBe(false)
  })
})
