import { describe, expect, it } from 'vitest'
import { cameraFrame, frameOnFloor, offAxisDeg, seatPoints } from './camera'
import { planRoom } from './layout'

describe('camera frame', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
  it('places one head per seat, nearest the display first', () => {
    const seats = seatPoints(plan)
    expect(seats).toHaveLength(8)
    expect(seats[0]).toMatchObject({ side: 'left', n: 1 })
    expect(offAxisDeg(seats[0])).toBeGreaterThan(offAxisDeg(seats[1]))
  })
  it('a wide lens frames every seat; a narrow one misses the seats nearest the display', () => {
    expect(cameraFrame(plan, 120).outside).toEqual([])
    const narrow = cameraFrame(plan, 50)
    expect(narrow.outside.length).toBeGreaterThan(0)
    expect(narrow.outside.every((s) => s.n === 1 || s.n === 2)).toBe(true)
  })
  it('the angle needed is what the nearest seats set', () => {
    const f = cameraFrame(plan, 120)
    expect(cameraFrame(plan, f.neededDeg).outside).toEqual([])
    expect(cameraFrame(plan, f.neededDeg - 2).outside.length).toBeGreaterThan(0)
  })
})

describe('frame on the floor', () => {
  it('starts at the lens and ends on the walls, symmetric for a centred bar', () => {
    const pts = frameOnFloor(7.5, 0.3, 15, 20, 90, 4)
    expect(pts[0]).toEqual([7.5, 0.3])
    const [l, r] = [pts[1], pts.at(-1)!]
    expect(l[0]).toBeCloseTo(15 - r[0])
    for (const [x, y] of pts.slice(1)) expect(x <= 1e-9 || x >= 15 - 1e-9 || y >= 20 - 1e-9).toBe(true)
  })
})
