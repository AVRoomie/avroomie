import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '.'
import type { Product } from './types'
import { catalogWarnings } from './validate'
import { explain } from '../engine/recommend'
import { planRoom } from '../engine/layout'

const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!

describe('catalog warnings', () => {
  it('the catalog is clean today (warnings print here if a data slip creeps in)', () => {
    const warnings = catalogWarnings(PRODUCTS)
    if (warnings.length) console.warn(warnings.join('\n'))
    expect(warnings).toEqual([])
  })

  it('A3: flags a bigger bar with a shorter mic range than a smaller bar of the same brand', () => {
    const big: Product = { ...mini, id: 'big', coverage: { ...mini.coverage, room_types: ['large'], mic_pickup_range_ft: 15 } }
    expect(catalogWarnings([mini, big])[0]).toMatch(/big \(15 ft\) is made for bigger rooms than logitech-rally-bar-mini/)
  })
})

describe('mic accessory generations (task A2)', () => {
  // Rally Bar 2 takes Rally Mic Pod 2 only (Logitech audio features table): a first-generation pod must be rejected.
  const rallyBar2Gen1: Product = {
    ...mini,
    id: 'fixture-rally-bar-2',
    model: 'Rally Bar 2',
    compatible_accessories: { value: [{ model: 'Rally Mic Pod 2', generation: 2 }], source: 'fixture', verified: null },
    companions: { ...mini.companions, mic_pods: { ...mini.companions.mic_pods, model: 'Rally Mic Pod', generation: 1 } },
  }
  const plan = planRoom({ seats: 16, displays: 1, mode: 'BYOD' })!

  it('Rally Bar 2 + Rally Mic Pod (gen 1) is rejected: no pods added, and a warning', () => {
    const r = explain(rallyBar2Gen1, { plan, mode: 'BYOD', displays: 1 })
    expect(r.micPods.chosen).toBe(0)
    expect(r.micPods.pickerMax).toBe(0)
    expect(r.notes.some((n) => n.tone === 'warn' && /Rally Mic Pod \(generation 1\) is not compatible with Rally Bar 2/.test(n.text))).toBe(true)
    expect(catalogWarnings([rallyBar2Gen1])).toHaveLength(1)
  })

  it('Rally Bar Mini still recommends Rally Mic Pod (gen 1)', () => {
    const r = explain(mini, { plan, mode: 'BYOD', displays: 1 })
    expect(r.micPods.model).toBe('Rally Mic Pod')
    expect(r.micPods.chosen).toBeGreaterThan(0)
  })
})
