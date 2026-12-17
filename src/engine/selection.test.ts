import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { buildBom, bomToCsv, BOM_DISCLAIMER, BOM_SECTIONS } from './bom'
import { buildSchematic } from './schematic'
import { compare, prosAndCons } from './compare'
import { planRoom, tableConnFt } from './layout'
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

  it('spreads pods along the whole table, whatever the bar reaches', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'yealink-meetingbar-a50']) {
      const [a, b, c] = explain(byId(id), input, { micPods: 3 }).coverage.podPositionsFt
      const middle = input.plan.table.frontGapFt + input.plan.table.lengthFt / 2
      expect(b, id).toBeCloseTo(middle, 1)
      expect(b - a, id).toBeCloseTo(c - b, 5)
    }
  })

  it('follows Logitech placement limits: first pod within 12 ft, then at most 8 ft apart', () => {
    for (let seats = 2; seats <= 20; seats++) {
      const plan = planRoom({ seats, displays: 1, mode: 'MTR' })!
      for (const micPods of [1, 2, 3]) {
        const pods = explain(rally, { ...input, plan }, { micPods }).coverage.podPositionsFt
        expect(pods[0]).toBeLessThanOrEqual(12)
        for (let i = 1; i < pods.length; i++) expect(pods[i] - pods[i - 1]).toBeLessThanOrEqual(8 + 1e-9)
      }
    }
  })

  it('keeps pods off the table USB-C box and touch controller', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'yealink-meetingbar-a50']) {
      for (let seats = 7; seats <= 20; seats++) {
        const plan = planRoom({ seats, displays: 1, mode: 'MTR' })!
        const conn = tableConnFt(plan.table)
        for (const micPods of [1, 2, 3]) {
          for (const y of explain(byId(id), { ...input, plan }, { micPods }).coverage.podPositionsFt) {
            expect(y <= conn - 0.79 || y >= conn + 1.59, `${id} ${seats} seats, ${micPods} pods`).toBe(true)
          }
        }
      }
    }
  })

  it('recommends a pod count that covers the table at the positions shown', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'logitech-rally-bar-mini']) {
      for (let seats = 2; seats <= 20; seats++) {
        const plan = planRoom({ seats, displays: 1, mode: 'MTR' })!
        expect(explain(byId(id), { ...input, plan }).coverage.coversTable, `${id} ${seats} seats`).toBe(true)
      }
    }
  })

  it('warns when the room needs more pods than the bar supports', () => {
    const limited = { ...rally, companions: { ...rally.companions, mic_pods: { ...rally.companions.mic_pods, max: 1 } } }
    const r = explain(limited, { ...input, plan: planRoom({ seats: 20, displays: 1, mode: 'MTR' })! })
    expect(r.notes.map((n) => n.text)).toContain('Needs 3 mic pods but supports only 1: pick a bar made for larger rooms')
  })

  it('does not claim a reach when the pod range is unpublished', () => {
    expect(explain(byId('yealink-meetingbar-a50'), input, { micPods: 1 }).coverage.reachFt).toBeNull()
  })

  it('uses the Rally Mic Pod published range (15 ft diameter, so 7.5 ft each way) for coverage', () => {
    const r = explain(rally, input, { micPods: 1 })
    expect(r.coverage.podRangeFt).toBe(7.5)
    expect(r.coverage.coversTable).toBe(false) // 16 seats: one pod stops short of the last seats
    const recommended = explain(rally, input).micPods.recommended
    expect(explain(rally, input, { micPods: recommended }).coverage.coversTable).toBe(true)
    expect(explain(rally, input, { micPods: recommended - 1 }).coverage.coversTable).toBe(false)
  })

  it('allows only 1 pod when expansion exists but no max is published', () => {
    const x72 = byId('poly-studio-x72')
    const unknownMax = { ...x72, companions: { ...x72.companions, mic_pods: { ...x72.companions.mic_pods, max: null } } }
    expect(explain(unknownMax, input).micPods.pickerMax).toBe(1)
  })

  it('uses the published HP Poly Studio A2 limits (task A1): X32 2, X52 4, X72 4', () => {
    expect(explain(byId('poly-studio-x32'), input).micPods.pickerMax).toBe(2)
    expect(explain(byId('poly-studio-x52'), input).micPods.pickerMax).toBe(4)
    expect(explain(byId('poly-studio-x72'), input).micPods.pickerMax).toBe(4)
    const notes = explain(byId('poly-studio-x52'), input).notes.map((n) => n.text)
    expect(notes).toContain('Expandable to 4 extra mics (HP Poly Studio A2)')
    expect(notes.some((t) => t.includes('maximum not published'))).toBe(false)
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
    // Lengths written as "≈ N ft" are estimates; catalog parts (like a 32.8 ft extension) are not.
    expect(lines.filter((l) => l.section === 'Cabling' && l.item.includes('≈')).every((l) => l.basis === 'estimate')).toBe(true)
    expect(lines.some((l) => l.item.startsWith('Rally Mic Pod Extension Cable') && l.partNumber && l.basis === 'catalog')).toBe(true)
  })

  it('agrees with the drawings: every cable appears once, by its ID', () => {
    const s = buildSchematic(rally, input.plan, 'MTR', 1)
    const refs = lines.flatMap((l) => (l.category === 'Cable' ? l.refs!.split(', ') : []))
    const listed = s.cables.filter((c) => c.supply !== 'IT').map((c) => c.id)
    expect(refs.sort()).toEqual(listed.sort())
  })

  it('separates what ships in the box from what to buy, and lists the other trades', () => {
    expect(lines.filter((l) => l.section === 'Included with equipment').every((l) => l.suppliedBy === 'Included')).toBe(true)
    const others = lines.filter((l) => l.section === 'By others')
    expect(others.some((l) => l.item.startsWith('Floor box') && l.suppliedBy === 'Electrical')).toBe(true)
    expect(others.some((l) => l.suppliedBy === 'IT / network')).toBe(true)
    // Sections come in order: AV, cables, included, others
    const order = lines.map((l) => BOM_SECTIONS.indexOf(l.section))
    expect(order).toEqual([...order].sort((x, y) => x - y))
  })

  it('exports CSV with the disclaimer and escaped cells', () => {
    const csv = bomToCsv(lines, 'Test room')
    expect(csv).toContain(BOM_DISCLAIMER)
    expect(csv.split('\n')[3]).toBe('Section,Category,Item,Part number,Qty,Drawing ref,Supplied by,Purpose,Basis')
    const line = { section: 'Cabling', category: 'Cable', item: 'a, "b"', qty: 1, purpose: 'x', suppliedBy: 'AV', basis: 'note' } as const
    expect(bomToCsv([line], 't')).toContain('"a, ""b"""')
  })
})

describe('card wording (tasks A5, A6, B1, B3)', () => {
  const byod = { plan: planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!, mode: 'BYOD' as const, displays: 1 as const }
  const texts = (id: string) => explain(byId(id), byod).notes

  it('every "!" says what to do', () => {
    for (const p of PRODUCTS) {
      for (const n of explain(p, byod).notes.filter((x) => x.tone === 'warn')) {
        expect(n.text, `${p.id}: ${n.text}`).toMatch(/confirm|check|add|pick|plan|use|can add|Laptop connects/i)
      }
    }
  })

  it('A5: Yealink CTP25 shows its published charging (45W with the kit adapter)', () => {
    expect(texts('yealink-meetingbar-a40').some((n) => n.tone === 'ok' && n.text.startsWith('Laptop charging up to 45W via Yealink CTP25'))).toBe(true)
  })

  it('A6: Poly says how the laptop connects and that a third-party extender can add charging', () => {
    expect(texts('poly-studio-x52').map((n) => n.text)).toContain(
      "No first-party table USB-C kit. Laptop connects to the bar's USB-C port (DisplayPort Alt Mode). A validated third-party table extender can add charging.",
    )
  })

  it('B3: every one-cable USB-C table option shows the DP Alt Mode requirement', () => {
    for (const id of ['logitech-rally-bar-mini', 'yealink-meetingbar-a40', 'yealink-meetingbar-a50']) {
      expect(texts(id).some((n) => n.tone === 'info' && n.text === 'Laptop needs USB-C port with DisplayPort Alt Mode')).toBe(true)
    }
  })
})

describe('bar mount per product', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
  const mountLine = (id: string) => {
    const p = byId(id)
    const r = explain(p, { plan, mode: 'BYOD', displays: 1 })
    return buildBom(r, plan, 'BYOD', 1).find((l) => l.category === 'Mounting' && l.refs === 'VB-01')!
  }

  it('Yealink A50 ships with its wall mount: listed as included', () => {
    expect(mountLine('yealink-meetingbar-a50')).toMatchObject({ section: 'Included with equipment', basis: 'catalog' })
  })

  it('Rally Bar Mini has no mount in the box: AV buys one', () => {
    expect(mountLine('logitech-rally-bar-mini')).toMatchObject({ section: 'AV equipment', item: 'Rally Bar Mini wall mount' })
  })

  it('Poly X52 has only a monitor clamp: the wall mount is bought, and the line says so', () => {
    expect(mountLine('poly-studio-x52').purpose).toMatch(/^Sold separately \(the box has a monitor clamp only\)/)
  })
})
