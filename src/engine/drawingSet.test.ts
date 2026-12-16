// Regression tests for the drawing set (task D10): the cable schedule for three reference rooms is
// snapshotted, and a few rules are checked for every bar in the catalog.
import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { planRoom, type Mode } from './layout'
import { explain } from './recommend'
import { buildSchematic, PREMIUM_HDMI, type Schematic } from './schematic'

const build = (id: string, seats: number, mode: Mode, displays: 1 | 2): Schematic => {
  const plan = planRoom({ seats, displays, mode })!
  const p = PRODUCTS.find((x) => x.id === id)!
  return buildSchematic(explain(p, { plan, mode, displays }), plan, mode, displays)
}

/** The cable schedule as plain lines, so a change shows up as a readable diff. */
const schedule = (s: Schematic) =>
  s.cables.map((c) =>
    [c.id, `${c.from.tag} ${c.from.port}`, `${c.to.tag} ${c.to.port}`, c.type, c.lengthFt == null ? '—' : `${c.lengthFt} ft`, c.basis].join(' | '),
  )

describe('cable schedule snapshots', () => {
  it('4-seat BYOD huddle (Rally Bar Huddle)', () => {
    expect(schedule(build('logitech-rally-bar-huddle', 4, 'BYOD', 1))).toMatchSnapshot()
  })
  it('8-seat BYOD (Rally Bar Mini + Extend)', () => {
    expect(schedule(build('logitech-rally-bar-mini', 8, 'BYOD', 1))).toMatchSnapshot()
  })
  it('8-seat Teams Rooms, 2 displays (Rally Bar + Tap IP)', () => {
    expect(schedule(build('logitech-rally-bar-tap-ip', 8, 'MTR', 2))).toMatchSnapshot()
  })
})

// Every bar in both modes and with 1 or 2 displays (the drawing is built even for setups the engine would rule out)
const cases = PRODUCTS.flatMap((p) =>
  (['BYOD', 'MTR'] as const).flatMap((mode) =>
    ([1, 2] as const).flatMap((displays) => {
      const seats = p.coverage.room_types.includes('medium') ? 8 : 4
      const plan = planRoom({ seats, displays, mode })!
      return [{ name: `${p.id} ${mode} ${displays}D`, p, s: buildSchematic(explain(p, { plan, mode, displays }), plan, mode, displays) }]
    }),
  ),
)

describe.each(cases)('drawing rules: $name', ({ p, s }) => {
  it('every cable has a basis', () => {
    for (const c of s.cables) expect(['catalog', 'estimate', 'not stated'], c.id).toContain(c.basis)
  })

  it('no line-voltage cable shares the low-voltage path', () => {
    expect(s.notes.filter((n) => n.startsWith('CHECK:'))).toEqual([])
    for (const id of s.pathCables) {
      const c = s.cables.find((x) => x.id === id)!
      expect([c.from.port, c.to.port].some((port) => /\bAC\b|OUTLET/.test(port)), id).toBe(false)
    }
  })

  it('every 4K60 HDMI run is Premium High Speed', () => {
    const rx = p.companions.table_connectivity.options.find((o) => o.display_side)?.display_side
    for (const c of s.cables.filter((x) => /HDMI/.test(x.type))) {
      const source = c.from.tag === 'VB-01' ? p.displays.max_resolution : c.from.tag === 'RX-01' ? rx?.hdmi_out_rate : null
      if (source && /^4K\s*60/i.test(source)) expect(c.type, c.id).toBe(PREMIUM_HDMI)
    }
  })

  it('every device tag in the schedule is on AV-101', () => {
    const tags = new Set(s.devices.map((d) => d.tag))
    for (const c of s.cables) {
      expect(tags.has(c.from.tag), `${c.id} from ${c.from.tag}`).toBe(true)
      expect(tags.has(c.to.tag), `${c.id} to ${c.to.tag}`).toBe(true)
    }
  })
})
