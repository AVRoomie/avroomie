import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { tableRunFt } from './bom'
import { cableRoutes, pathStartFt, ROUTE_ASSUMPTIONS } from './cablePath'
import { planRoom } from './layout'
import { explain } from './recommend'
import { buildSchematic, pathConnection } from './schematic'

const plan = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
const BOX_IN = 66

describe('cable routes', () => {
  const routes = cableRoutes(plan, BOX_IN)

  it('lists the floor box first, as the only default', () => {
    expect(routes[0].id).toBe('floor-box')
    expect(routes.filter((r) => r.isDefault).map((r) => r.id)).toEqual(['floor-box'])
    expect(routes.map((r) => r.id)).toEqual(['floor-box', 'poke-thru', 'raised-floor', 'floor-and-wall', 'ceiling'])
  })

  it('floor box: table drop + floor run + rise to the box + service loops, rounded up', () => {
    const A = ROUTE_ASSUMPTIONS
    const expected = A.tableHeightFt + pathStartFt(plan) + BOX_IN / 12 + A.serviceLoopFt
    expect(routes[0].lengthFt).toBe(Math.ceil(Math.round(expected * 10) / 10))
  })

  it('every alternative is at least as long as the floor box', () => {
    for (const r of routes) expect(r.lengthFt).toBeGreaterThanOrEqual(routes[0].lengthFt)
  })

  it('the length is the sum of the segments', () => {
    for (const r of routes) expect(r.lengthFt).toBe(Math.ceil(r.segments.reduce((s, x) => s + x.ft, 0)))
  })

  it('a longer table makes every route longer', () => {
    const big = cableRoutes(planRoom({ seats: 16, displays: 1, mode: 'BYOD' })!, BOX_IN)
    big.forEach((r, i) => expect(r.lengthFt).toBeGreaterThan(routes[i].lengthFt))
  })
})

describe('cable path in the schematic', () => {
  const rally = PRODUCTS.find((p) => p.id.includes('rally-bar') && !p.id.includes('mini') && !p.id.includes('huddle'))!

  it('uses the default route length for table-to-wall cables, same as the parts list', () => {
    const p = planRoom({ seats: 14, displays: 1, mode: 'BYOD' })!
    const s = buildSchematic(explain(rally, { plan: p, mode: 'BYOD', displays: 1 }), p, 'BYOD', 1)
    expect(s.tableRunFt).toBe(s.routes[0].lengthFt)
    expect(s.tableRunFt).toBe(tableRunFt(p, 1))
    expect(s.pathCables.length).toBeGreaterThan(0)
  })

  it('flags a cable that a long route takes past its stated limit', () => {
    const p = planRoom({ seats: 20, displays: 2, mode: 'BYOD' })!
    const s = buildSchematic(explain(rally, { plan: p, mode: 'BYOD', displays: 2 }), p, 'BYOD', 2)
    for (const r of s.routes) {
      for (const o of r.overLimit) {
        expect(r.lengthFt).toBeGreaterThan(o.maxFt)
        expect(s.pathCables).toContain(o.id)
      }
    }
  })
})

describe('connection detail (AV-102)', () => {
  const tapIp = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-tap-ip')!
  const p = planRoom({ seats: 14, displays: 1, mode: 'MTR' })!
  const s = buildSchematic(explain(tapIp, { plan: p, mode: 'MTR', displays: 1 }), p, 'MTR', 1)
  const d = pathConnection(s)
  const tags = d.devices.map((x) => x.tag)

  it('shows Extend end to end: laptop → TX → RX → bar', () => {
    for (const t of ['LAP-01', 'TX-01', 'RX-01', 'VB-01']) expect(tags).toContain(t)
  })

  it('keeps every path cable, and only cables whose two ends are shown', () => {
    for (const id of s.pathCables) expect(d.cables.map((c) => c.id)).toContain(id)
    for (const c of d.cables) expect(tags).toEqual(expect.arrayContaining([c.from.tag, c.to.tag]))
  })

  it('leaves out the displays: the bar is an end point here', () => {
    expect(tags.some((t) => t.startsWith('MON-'))).toBe(false)
  })
})

describe('raceway contents (task D1)', () => {
  it('8-seat BYOD Rally Bar Mini: the conduit carries N102 only, and the table power note appears', () => {
    const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
    const p = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
    const s = buildSchematic(explain(mini, { plan: p, mode: 'BYOD', displays: 1 }), p, 'BYOD', 1)
    expect(s.pathCables).toEqual(['N102'])
    expect(s.requirements.find((r) => r.location === 'Between table and wall')?.detail).toMatch(/carries N102\./)
    expect(s.notes.some((n) => n.includes('REC-02') && n.includes('separate raceway'))).toBe(true)
  })

  it('no AC power cable is ever in the table-to-wall path', () => {
    for (const prod of PRODUCTS) {
      for (const mode of ['BYOD', 'MTR'] as const) {
        const p = planRoom({ seats: 12, displays: 2, mode })!
        const s = buildSchematic(explain(prod, { plan: p, mode, displays: 2 }), p, mode, 2)
        expect(s.notes.some((n) => n.startsWith('CHECK:'))).toBe(false)
      }
    }
  })
})
