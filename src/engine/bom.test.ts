import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { buildBom } from './bom'
import { planRoom } from './layout'
import { explain } from './recommend'

describe('Tap IP extras (site review)', () => {
  const bomFor = (id: string, mode: 'MTR' | 'BYOD' = 'MTR') => {
    const plan = planRoom({ seats: 8, displays: 1, mode })!
    return buildBom(explain(PRODUCTS.find((p) => p.id === id)!, { plan, mode, displays: 1 }), plan, mode, 1)
  }
  it('lists the PoE injector drawn as INJ-01, and says a PoE switch port replaces it', () => {
    const inj = bomFor('logitech-rally-bar-tap-ip').find((l) => l.partNumber === '952-000074')!
    expect(inj).toMatchObject({ refs: 'INJ-01', qty: 1 })
    expect(inj.item).not.toContain('only if needed')
    expect(inj.purpose).toContain('Plugs into the table outlet')
    expect(inj.purpose).toContain('Not needed if IT provides a PoE switch port')
  })
  it('never offers the Cat5e Kit (952-000019) in a Tap IP or Tap IP 2 room', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'logitech-rally-bar-mini', 'logitech-rally-bar-huddle', 'logitech-rally-bar-2']) {
      const text = JSON.stringify(bomFor(id))
      expect(text, id).not.toMatch(/952-000019|Cat5e Kit/i)
    }
  })
})
