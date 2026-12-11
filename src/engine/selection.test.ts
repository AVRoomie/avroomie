import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { buildBom, bomToCsv, BOM_DISCLAIMER } from './bom'
import { compare, prosAndCons } from './compare'
import { planRoom } from './layout'
import { explain, hardFailures, recommend } from './recommend'

const input = { plan: planRoom({ seats: 16, displays: 1, mode: 'MTR' })!, mode: 'MTR' as const, displays: 1 as const }
const byId = (id: string) => PRODUCTS.find((p) => p.id === id)!

describe('mic pod choice', () => {
  const rally = byId('logitech-rally-bar-tap-ip')

  it('defaults to the recommended count', () => {
    const r = explain(rally, input)
    expect(r.micPods.chosen).toBe(r.micPods.recommended)
  })

  it('lets the user pick any count up to the published max', () => {
    expect(explain(rally, input, { micPods: 3 }).micPods.chosen).toBe(3)
    expect(explain(rally, input, { micPods: 9 }).micPods.chosen).toBe(3)
    expect(explain(rally, input, { micPods: 0 }).micPods.chosen).toBe(0)
  })

  it('places one position per chosen pod, on the table', () => {
    const r = explain(rally, input, { micPods: 2 })
    expect(r.coverage.podPositionsFt).toHaveLength(2)
    const { frontGapFt, lengthFt } = input.plan.table
    for (const y of r.coverage.podPositionsFt) {
      expect(y).toBeGreaterThan(frontGapFt)
      expect(y).toBeLessThan(frontGapFt + lengthFt)
    }
  })

  it('does not claim a reach when the pod range is unpublished', () => {
    expect(explain(byId('yealink-meetingbar-a50'), input, { micPods: 1 }).coverage.reachFt).toBeNull()
  })

  it('uses the Rally Mic Pod published range (15 ft, current datasheet) for coverage', () => {
    const r = explain(rally, input, { micPods: 1 })
    expect(r.coverage.podRangeFt).toBe(15)
    expect(r.coverage.coversTable).toBe(true)
  })

  it('allows only 1 pod when expansion exists but no max is published', () => {
    expect(explain(byId('poly-studio-x72'), input).micPods.pickerMax).toBe(1)
  })
})

describe('compare', () => {
  const { recommended } = recommend(PRODUCTS, input)
  const best = recommended[0]

  it('says so when the selection is the best fit', () => {
    expect(compare(best, best).headline).toMatch(/best fit/)
  })

  it('explains what the best fit does better', () => {
    const other = recommended[recommended.length - 1]
    const c = compare(best, other)
    expect(c.differences.some((d) => d.favors === 'best')).toBe(true)
  })

  it('explains a ruled-out bar with its reasons', () => {
    const huddle = byId('logitech-rally-bar-huddle')
    const reasons = hardFailures(huddle, input)
    const c = compare(best, explain(huddle, input), reasons)
    expect(c.headline).toMatch(/ruled out/)
  })

  it('splits notes into pros and cons', () => {
    const { pros, cons } = prosAndCons(recommended[recommended.length - 1])
    expect(pros.length + cons.length).toBeGreaterThan(0)
  })
})

describe('bill of materials', () => {
  const rally = explain(byId('logitech-rally-bar-tap-ip'), input, { micPods: 2 })
  const lines = buildBom(rally, input.plan, 'MTR', 1)

  it('includes the bar, the chosen mic pods and Extend', () => {
    expect(lines[0].item).toBe('Logitech Rally Bar + Tap IP')
    expect(lines.find((l) => l.category === 'Microphones')?.qty).toBe(2)
    expect(lines.some((l) => l.item === 'Logitech Extend')).toBe(true)
  })

  it('marks cable lengths as estimates', () => {
    // Lengths written as "~N ft" are estimates; catalog parts (like a 32.8 ft extension) are not.
    expect(lines.filter((l) => l.item.includes('~')).every((l) => l.basis === 'estimate')).toBe(true)
    expect(lines.some((l) => l.item.startsWith('Rally Mic Pod Extension Cable') && l.basis === 'catalog')).toBe(true)
  })

  it('exports CSV with the disclaimer and escaped cells', () => {
    const csv = bomToCsv(lines, 'Test room')
    expect(csv).toContain(BOM_DISCLAIMER)
    expect(csv.split('\n')[3]).toBe('Category,Item,Qty,Purpose,Basis')
    expect(bomToCsv([{ category: 'Cabling', item: 'a, "b"', qty: 1, purpose: 'x', basis: 'note' }], 't')).toContain('"a, ""b"""')
  })
})
