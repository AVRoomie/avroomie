import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import type { Product } from '../catalog/types'
import { planRoom } from './layout'
import { explain, hardFailures, micPodsNeeded, recommend } from './recommend'

const largeMtr = { plan: planRoom({ seats: 16, displays: 1, mode: 'MTR' })!, mode: 'MTR' as const, displays: 1 as const }

const bar = (over: Partial<Product> = {}): Product => ({
  id: 'test-bar',
  brand: 'Test',
  model: 'Bar',
  status: 'active',
  coverage: { room_types: ['large'], max_seats: null, max_room_length_ft: null, mic_pickup_range_ft: 20 },
  modes: { byod: true, mtr: true, mtr_compute: 'appliance' },
  displays: { max_in_byod: 2, max_in_mtr: 2 },
  companions: {
    mic_pods: { supported: true, model: 'Pod', max: 3 },
    controller: { model: 'Tap', included: true },
    table_connectivity: { options: [] },
  },
  ...over,
})

describe('catalog', () => {
  it('loads the product files', () => {
    expect(PRODUCTS.length).toBeGreaterThanOrEqual(3)
    for (const p of PRODUCTS) expect(p.id).toMatch(/^[a-z0-9-]+$/)
  })
})

describe('hard filters', () => {
  it('rejects a bar made for a different room size', () => {
    const small = planRoom({ seats: 3, displays: 1, mode: 'MTR' })!
    expect(hardFailures(bar(), { ...largeMtr, plan: small })[0]).toMatch(/not huddle/)
  })

  it('treats unknown (null) mode support as not supported', () => {
    const p = bar({ modes: { byod: null, mtr: true, mtr_compute: 'appliance' } })
    expect(hardFailures(p, { ...largeMtr, mode: 'BYOD' })).toContain('BYOD support not confirmed by the manufacturer')
  })

  it('treats unknown two-display support as not supported', () => {
    const p = bar({ displays: { max_in_byod: null, max_in_mtr: 2 } })
    expect(hardFailures(p, { ...largeMtr, mode: 'BYOD', displays: 2 })[0]).toMatch(/not confirmed/)
  })

  it('enforces a published max seat count', () => {
    const p = bar({ coverage: { ...bar().coverage, max_seats: 12 } })
    expect(hardFailures(p, largeMtr)).toContain('Rated for up to 12 people')
  })
})

describe('room dimensions', () => {
  const ratedTo28 = bar({ coverage: { ...bar().coverage, max_room_length_ft: 28 } })

  it('entered dimensions beyond the rating exclude the bar', () => {
    const plan = planRoom({ seats: 16, lengthFt: 32, widthFt: 15, displays: 1, mode: 'MTR' })!
    expect(hardFailures(ratedTo28, { ...largeMtr, plan })).toContain('Rated for rooms up to 28 ft long')
  })

  it('estimated dimensions only warn', () => {
    const plan = planRoom({ seats: 20, displays: 1, mode: 'MTR' })!
    expect(plan.lengthFt.value).toBeGreaterThan(28)
    expect(hardFailures(ratedTo28, { ...largeMtr, plan })).toEqual([])
  })
})

describe('mic pods', () => {
  it('adds pods only when the farthest seat is beyond the pickup range', () => {
    expect(micPodsNeeded(bar({ coverage: { ...bar().coverage, mic_pickup_range_ft: 50 } }), largeMtr.plan)).toBe(0)
    expect(micPodsNeeded(bar({ coverage: { ...bar().coverage, mic_pickup_range_ft: 15 } }), largeMtr.plan)).toBeGreaterThan(0)
  })
})

describe('recommend with the real catalog', () => {
  it('a 16-seat MTR room gets all three large-room bars', () => {
    const { recommended } = recommend(PRODUCTS, largeMtr)
    expect(recommended.map((r) => r.product.id).sort()).toEqual([
      'logitech-rally-bar-tap-ip',
      'poly-studio-x72',
      'yealink-meetingbar-a50',
    ])
  })

  it('every recommendation explains itself', () => {
    for (const r of recommend(PRODUCTS, largeMtr).recommended) expect(r.notes.length).toBeGreaterThan(0)
  })

  it('a huddle room gets huddle bars, and large-room bars are ruled out with reasons', () => {
    const huddle = { ...largeMtr, plan: planRoom({ seats: 3, displays: 1, mode: 'MTR' })! }
    const { recommended, excluded } = recommend(PRODUCTS, huddle)
    const ids = recommended.map((r) => r.product.id)
    expect(ids).toContain('logitech-rally-bar-huddle')
    expect(ids).toContain('poly-studio-x32')
    expect(ids).not.toContain('poly-studio-x72')
    expect(excluded.find((e) => e.product.id === 'poly-studio-x72')!.reasons[0]).toMatch(/not huddle/)
  })

  it('a 1-display-only bar is ruled out when two displays are asked for', () => {
    const twoDisplays = { ...largeMtr, displays: 2 as const, plan: planRoom({ seats: 3, displays: 2, mode: 'MTR' })! }
    const huddleBar = recommend(PRODUCTS, twoDisplays).excluded.find((e) => e.product.id === 'logitech-rally-bar-huddle')
    expect(huddleBar?.reasons).toContain('Supports 1 display in MTR')
  })

  it('lists a device that is both controller and table USB-C only once', () => {
    const yealink = recommend(PRODUCTS, largeMtr).recommended.find((r) => r.product.id === 'yealink-meetingbar-a50')!
    expect(yealink.addOns.filter((a) => a.item.includes('CTP25'))).toHaveLength(1)
  })
})

describe('Teams Rooms certification end date (task B2)', () => {
  const plan = planRoom({ seats: 4, displays: 1, mode: 'MTR' })!
  const base = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
  const expired = { ...base, id: 'fixture-expired', mtr_certification: { ...base.mtr_certification!, cert_end_date: '2026-09-03' } }
  const warn = (r: ReturnType<typeof explain>) => r.notes.find((n) => n.text.startsWith('Microsoft Teams Rooms certification'))

  it('warns in MTR mode when certification has ended, and lowers the score', () => {
    const r = explain(expired, { plan, mode: 'MTR', displays: 1 }, { today: '2026-12-16' })
    expect(warn(r)?.tone).toBe('warn')
    expect(warn(r)?.text).toContain('ended on September 3, 2026')
    const current = explain(base, { plan, mode: 'MTR', displays: 1 }, { today: '2026-12-16' })
    expect(r.score).toBeLessThan(current.score)
  })

  it('stays quiet in BYOD mode, and while certification is current', () => {
    expect(warn(explain(expired, { plan, mode: 'BYOD', displays: 1 }, { today: '2026-12-16' }))).toBeUndefined()
    expect(warn(explain(base, { plan, mode: 'MTR', displays: 1 }, { today: '2026-12-16' }))).toBeUndefined()
  })

  it('Rally Bar Huddle (Android 11) is flagged, with re-certification pending', () => {
    const huddle = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-huddle')!
    expect(warn(explain(huddle, { plan, mode: 'MTR', displays: 1 }, { today: '2026-12-16' }))?.text).toMatch(/re-certification as pending/)
  })
})
