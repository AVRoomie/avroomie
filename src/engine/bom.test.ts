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
  it('offers the PoE injector only as an if-needed line', () => {
    const inj = bomFor('logitech-rally-bar-tap-ip').find((l) => l.partNumber === '952-000074')!
    expect(inj.item).toContain('only if needed')
    expect(inj.purpose).toMatch(/^Only if the table data port has no PoE/)
    expect(inj.purpose).toContain('AC outlet at the table')
  })
  it('never offers the Cat5e Kit (952-000019) in a Tap IP or Tap IP 2 room', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'logitech-rally-bar-mini', 'logitech-rally-bar-huddle', 'logitech-rally-bar-2']) {
      const text = JSON.stringify(bomFor(id))
      expect(text, id).not.toMatch(/952-000019|Cat5e Kit/i)
    }
  })
})
