import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import type { Product } from '../catalog/types'
import { planRoom } from './layout'
import { explain, farthestSeatFt, hardFailures, MIC_DESIGN_MARGIN, micPodsNeeded, podPositions, recommend, seatsCovered, specsVerified, warningCount, type Surface } from './recommend'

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
  // Three, not four: the Yealink A50 now stops at 15 seats (Yealink FAQ: 7–15 people)
  it('a 16-seat MTR room gets the three large-room bars rated for it', () => {
    const { recommended } = recommend(PRODUCTS, largeMtr)
    expect(recommended.map((r) => r.product.id).sort()).toEqual([
      'logitech-rally-bar-2',
      'logitech-rally-bar-tap-ip',
      'poly-studio-x72',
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
    // 15 seats: the largest room the A50 is rated for
    const fifteen = { ...largeMtr, plan: planRoom({ seats: 15, displays: 1, mode: 'MTR' })! }
    const yealink = recommend(PRODUCTS, fifteen).recommended.find((r) => r.product.id === 'yealink-meetingbar-a50')!
    expect(yealink.addOns.filter((a) => a.item.includes('CTP25'))).toHaveLength(1)
  })
})

describe('published room limits, with the real catalog', () => {
  const product = (id: string) => PRODUCTS.find((p) => p.id === id)!
  const room = (seats: number, mode: 'BYOD' | 'MTR' = 'MTR') => ({ plan: planRoom({ seats, displays: 1, mode })!, mode, displays: 1 as const })

  it.each([
    ['cisco-room-bar', 'MTR', 7],
    ['cisco-room-bar-byod', 'BYOD', 7],
    ['yealink-meetingbar-a50', 'MTR', 15],
  ] as const)('%s (%s) passes at %i seats and fails one seat over', (id, mode, max) => {
    expect(hardFailures(product(id), room(max, mode))).toEqual([])
    // The seat limit is the only reason: the room type still matches
    expect(hardFailures(product(id), room(max + 1, mode))).toEqual([`Rated for up to ${max} people`])
  })

  it('MeetingBar A40 fails at 13 seats on its seat limit, as well as its room type', () => {
    expect(hardFailures(product('yealink-meetingbar-a40'), room(12))).toEqual([])
    expect(hardFailures(product('yealink-meetingbar-a40'), room(13))).toContain('Rated for up to 12 people')
  })

  it('an entered 24 ft room rules out Poly X52 (rated to 20 ft)', () => {
    const plan = planRoom({ seats: 11, lengthFt: 24, widthFt: 15, displays: 1, mode: 'MTR' })!
    expect(plan.lengthFt).toEqual({ value: 24, source: 'entered' })
    expect(hardFailures(product('poly-studio-x52'), { ...room(11), plan })).toEqual(['Rated for rooms up to 20 ft long'])
  })

  it('an estimated 24 ft room only warns on Poly X52', () => {
    const input = room(11)
    expect(input.plan.lengthFt.source).toBe('estimated')
    expect(Math.floor(input.plan.lengthFt.value)).toBe(24)
    expect(hardFailures(product('poly-studio-x52'), input)).toEqual([])
    const note = explain(product('poly-studio-x52'), input).notes.find((n) => n.aspect === 'room')
    expect(note?.tone).toBe('warn')
    expect(note?.text).toContain('Rated for rooms up to 20 ft long')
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

describe('new catalog fields (tasks B4, B5, B6)', () => {
  const base = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
  const room = (mode: 'BYOD' | 'MTR', displays: 1 | 2) => ({ plan: planRoom({ seats: 8, displays, mode })!, mode, displays })

  it('B4: a bar that drives one screen in a laptop-only room is ruled out of 2-display BYOD, not MTR', () => {
    const p = { ...base, displays: { ...base.displays, max_in_byod_only: 1 } }
    expect(hardFailures(p, room('BYOD', 2))).toContain('Supports 1 display in BYOD')
    expect(hardFailures(p, room('MTR', 2))).toEqual([])
  })

  it('B5: an announced product says so, with its availability, and ranks lower', () => {
    const p = { ...base, status: 'announced' as const, availability: null }
    const r = explain(p, room('BYOD', 1))
    expect(r.notes.find((n) => n.aspect === 'availability')?.text).toBe(
      'Announced, not yet shipping. Availability: unconfirmed. Check with a distributor before planning around it.',
    )
    expect(r.score).toBeLessThan(explain(base, room('BYOD', 1)).score)
    expect(PRODUCTS.every((x) => x.status === 'active')).toBe(true)
  })

  it('B6: field notices show as information with a link', () => {
    const fn = { id: 'FN00000', title: 'Test notice', date: '2025-10-10', url: 'https://example.com/fn' }
    const n = explain({ ...base, field_notices: [fn] }, room('BYOD', 1)).notes.find((x) => x.aspect === 'notices')!
    expect(n).toMatchObject({ tone: 'info', text: 'Field notice FN00000 (2025-10-10): Test notice', href: fn.url })
  })
})

describe('Cisco Room Bar rules (task C1)', () => {
  const bar = PRODUCTS.find((p) => p.id === 'cisco-room-bar')!
  const byod = PRODUCTS.find((p) => p.id === 'cisco-room-bar-byod')!
  const room = (seats: number, mode: 'BYOD' | 'MTR') => ({ plan: planRoom({ seats, displays: 1, mode })!, mode, displays: 1 as const })

  it('up to 5 seats on its own mics; 6 seats adds one Table Microphone Pro', () => {
    expect(explain(bar, room(4, 'MTR')).micPods.chosen).toBe(0)
    const six = explain(bar, room(6, 'MTR'))
    expect(six.micPods.chosen).toBe(1)
    expect(six.micPods.model).toBe('Cisco Table Microphone Pro')
  })

  it('medium rooms only with an external mic; large rooms ruled out', () => {
    // 7 seats: the only medium room size within the bar's 7-person limit
    expect(hardFailures(bar, room(7, 'MTR'))).toEqual([])
    expect(explain(bar, room(7, 'MTR')).micPods.chosen).toBeGreaterThan(0)
    expect(hardFailures(bar, room(16, 'MTR'))[0]).toMatch(/^Made for huddle\/small\/medium rooms/)
  })

  it('BYOD rooms get Room Bar BYOD; Teams Rooms get Room Bar with the Navigator included', () => {
    expect(hardFailures(bar, room(4, 'BYOD'))).toContain('For laptop-only rooms, use Cisco Room Bar BYOD')
    expect(hardFailures(byod, room(4, 'MTR'))).toContain('For Teams Rooms, use Cisco Room Bar')
    expect(hardFailures(byod, room(4, 'BYOD'))).toEqual([])
    expect(explain(bar, room(4, 'MTR')).notes.map((n) => n.text)).toContain('Cisco Room Navigator (table stand) touch controller included')
  })

  it('BYOD card: DP Alt Mode, charging not published (with what to do), and the field notice', () => {
    const texts = explain(byod, room(4, 'BYOD')).notes.map((n) => n.text)
    expect(texts).toContain(
      "No first-party table USB-C kit. Laptop connects to the bar's USB-C port (DisplayPort Alt Mode). Laptop charging over the bar's USB-C isn't published: plan a table power outlet or confirm with Cisco.",
    )
    expect(texts.some((t) => t.startsWith('Field notice FN74300 (2025-10-10)'))).toBe(true)
  })
})

describe('ranking: fewer items to check first (site review)', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
  const { recommended } = recommend(PRODUCTS, { plan, mode: 'MTR', displays: 1 })
  const ids = recommended.map((r) => r.product.id)

  it('a setup with no "!" ranks above one with a "!" (8-seat Teams Rooms: Rally Bar Mini above MeetingBar A40)', () => {
    expect(ids.indexOf('logitech-rally-bar-mini')).toBeLessThan(ids.indexOf('yealink-meetingbar-a40'))
  })

  it('the order never puts more "!" items above fewer', () => {
    const counts = recommended.map(warningCount)
    expect([...counts].sort((a, b) => a - b)).toEqual(counts)
  })
})

describe('Teams Rooms certification line (site review)', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
  it('every bar recommended for Teams Rooms says whether it is certified', () => {
    for (const r of recommend(PRODUCTS, { plan, mode: 'MTR', displays: 1 }).recommended) {
      expect(r.notes.some((n) => /Teams Rooms certif/.test(n.text)), r.product.id).toBe(true)
    }
  })
  it('a current certification shows as a check with its end date', () => {
    const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
    const n = explain(mini, { plan, mode: 'MTR', displays: 1 }, { today: '2026-12-17' }).notes.find((x) => x.text.startsWith('Teams Rooms certified'))!
    expect(n).toMatchObject({ tone: 'ok', text: 'Teams Rooms certified (Android 12, through August 15, 2028)' })
  })
})

describe('spec freshness (site review)', () => {
  const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
  const input = { plan: planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!, mode: 'BYOD' as const, displays: 1 as const }
  it('uses the oldest verified date in the entry', () => {
    expect(specsVerified(mini)).toBe('2026-12-11')
  })
  it('warns once the oldest value is over 6 months old, and not before', () => {
    const stale = (today: string) => explain(mini, input, { today }).notes.some((n) => n.text.startsWith('Specs last verified'))
    expect(stale('2027-03-01')).toBe(false)
    expect(stale('2027-07-01')).toBe(true)
  })
})

describe('Teams Rooms licence note (site review)', () => {
  const lic = (displays: 1 | 2, mode: 'MTR' | 'BYOD' = 'MTR') => {
    const plan = planRoom({ seats: 8, displays, mode })!
    const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
    return explain(mini, { plan, mode, displays }).notes.find((n) => n.text.startsWith('Teams Rooms license'))
  }
  it('one display: Basic is free for up to 25 rooms, as an info line linked to Microsoft', () => {
    expect(lic(1)).toMatchObject({ tone: 'info', href: 'https://learn.microsoft.com/en-us/microsoftteams/rooms/rooms-licensing' })
    expect(lic(1)?.text).toContain('Basic is free for up to 25 rooms')
  })
  it('two displays: dual screen needs Pro', () => {
    expect(lic(2)?.text).toContain('dual screen) need Teams Rooms Pro')
  })
  it('never in a BYOD room, and never a price', () => {
    expect(lic(1, 'BYOD')).toBeUndefined()
    expect(lic(2)?.text).not.toMatch(/\$|USD|per month/)
  })
})

describe('camera framing line (site review)', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
  const input = { plan, mode: 'BYOD' as const, displays: 1 as const }
  it('every catalog bar has a sourced field of view, and frames an 8-seat table', () => {
    for (const p of PRODUCTS) {
      expect(p.camera?.source, p.id).toMatch(/^https:\/\//)
      const n = explain(p, input).notes.find((x) => x.aspect === 'camera')!
      expect(n.tone, p.id).toBe('ok')
    }
  })
  it('a lens too narrow for the nearest seats is a "!" that says what to do', () => {
    const narrow = { ...PRODUCTS[0], camera: { hfov_deg: 50, source: 'test', verified: null } }
    const n = explain(narrow, input).notes.find((x) => x.aspect === 'camera')!
    expect(n.tone).toBe('warn')
    expect(n.text).toContain('move the table back from the display or choose a wider camera')
  })
})

describe('room surfaces note (site review)', () => {
  const plan = planRoom({ seats: 8, displays: 1, mode: 'BYOD' })!
  const mini = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-mini')!
  const notes = (surfaces?: Surface[]) => explain(mini, { plan, mode: 'BYOD', displays: 1, surfaces }).notes
  it('adds nothing when no surface is ticked', () => {
    expect(notes().some((n) => /reflect sound/.test(n.text))).toBe(false)
  })
  it('names the ticked surfaces in one "i" line, with no invented numbers', () => {
    const n = notes(['glass', 'hard-floor'])!.find((x) => /reflect sound/.test(x.text))!
    expect(n).toMatchObject({ tone: 'info', aspect: 'mics' })
    expect(n.text).toMatch(/^Glass walls and hard floor reflect sound/)
    expect(n.text).toContain('AVRoomie tightens its design rule to 75% of the rated range (from 85%)')
    expect(n.text).not.toMatch(/reduc\w*( by)? \d|\d+ ?% (less|lower|shorter)/) // the margin is AVRoomie's rule, never a claimed loss
    expect(n.impact).toBeUndefined()
  })
})

describe('mic design margin (site review 2)', () => {
  const room = (seats: number, mode: 'MTR' | 'BYOD' = 'MTR') => {
    const plan = planRoom({ seats, displays: 1, mode })!
    return { plan, mode, displays: 1 as const }
  }
  // A bar whose rated range is exactly the farthest seat: passes on paper, fails the design rule
  const exactly = (seats: number) => {
    const input = room(seats)
    const rally = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-tap-ip')!
    const p = { ...rally, coverage: { ...rally.coverage, mic_pickup_range_ft: farthestSeatFt(input.plan) } }
    return explain(p, input)
  }

  it("a farthest seat equal to the rated range gets a '!' and one pod, labelled as AVRoomie's rule", () => {
    const r = exactly(8)
    const mics = r.notes.find((n) => n.aspect === 'mics')!
    expect(mics.tone).toBe('warn')
    expect(mics.text).toContain('(0 ft margin)')
    expect(mics.text).toContain("AVRoomie's design rule keeps seats within 85% of the rated range")
    expect(r.micPods.recommended).toBe(1)
  })

  it('shows the margin when the bar passes', () => {
    const r = explain(PRODUCTS.find((p) => p.id === 'yealink-meetingbar-a50')!, room(8))
    expect(r.notes.find((n) => n.aspect === 'mics')).toMatchObject({ tone: 'ok', text: 'Bar mics reach 26 ft; farthest seat ≈ 16 ft (10 ft margin)' })
  })

  it('14-seat Rally Bar (23 ft vs 23 ft) is no longer "nothing to check"', () => {
    const r = explain(PRODUCTS.find((p) => p.id === 'logitech-rally-bar-tap-ip')!, room(14))
    expect(warningCount(r)).toBeGreaterThan(0)
    expect(r.micPods.recommended).toBeGreaterThan(0)
    expect(r.coverage.coversTable).toBe(true)
  })

  it('pods: every seat is within the margin of the bar or the nearest pod', () => {
    const { plan } = room(14)
    const rally = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-tap-ip')!
    const n = micPodsNeeded(rally, plan)
    const pods = podPositions(n, plan, rally.companions.mic_pods.placement)
    expect(seatsCovered(plan, 23, 7.5, pods, MIC_DESIGN_MARGIN)).toBe(true)
    expect(seatsCovered(plan, 23, 7.5, podPositions(n - 1, plan, rally.companions.mic_pods.placement), MIC_DESIGN_MARGIN)).toBe(false)
  })
})

describe('reflective surfaces tighten the mic margin (site review 2)', () => {
  it('A50 (26 ft) with the far seat at 20 ft: passes at 85%, needs a mic at 75%', () => {
    const plan = planRoom({ seats: 12, displays: 1, mode: 'MTR' })!
    const a50 = PRODUCTS.find((p) => p.id === 'yealink-meetingbar-a50')!
    const run = (surfaces: Surface[]) => explain(a50, { plan, mode: 'MTR', displays: 1, surfaces })
    expect(run([]).notes.find((n) => n.aspect === 'mics')!.tone).toBe('ok')
    expect(run([]).micPods.recommended).toBe(0)
    const glass = run(['glass'])
    expect(glass.notes.find((n) => n.aspect === 'mics')!.text).toContain('within 75% of the rated range')
    expect(glass.micPods.recommended).toBe(1)
  })
})

describe('camera to table setback (site review 2)', () => {
  const a50 = PRODUCTS.find((p) => p.id === 'yealink-meetingbar-a50')!
  const setbackNote = (plan: ReturnType<typeof planRoom>) =>
    explain(a50, { plan: plan!, mode: 'MTR', displays: 1 }).notes.find((n) => n.text.startsWith('Table front is about'))
  it('generated rooms follow Microsoft: table front about 1.5 m from the camera, no "!"', () => {
    expect(setbackNote(planRoom({ seats: 8, displays: 1, mode: 'MTR' }))).toBeUndefined()
  })
  it('a short entered room pulls the table closer and gets a "!" with the distance and a fix', () => {
    const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR', lengthFt: 18, widthFt: 12 })!
    expect(plan.table.frontGapFt).toBe(4)
    const n = setbackNote(plan)!
    expect(n).toMatchObject({ tone: 'warn', aspect: 'camera' })
    expect(n.text).toBe('Table front is about 3.7 ft from the camera; Microsoft recommends about 1.5 m (5 ft) so everyone is in view: move the table back or use a shorter table')
  })
  it('a long entered room keeps the full setback', () => {
    expect(planRoom({ seats: 8, displays: 1, mode: 'MTR', lengthFt: 25, widthFt: 12 })!.table.frontGapFt).toBe(5.25)
  })
})

describe('backlight (site review 2)', () => {
  it('windows behind the seating give a "!" on every card, with the fix and Microsoft link', () => {
    const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
    for (const r of recommend(PRODUCTS, { plan, mode: 'MTR', displays: 1, windowsFacingCamera: true }).recommended) {
      const n = r.notes.find((x) => x.text.startsWith('Windows behind the seating'))!
      expect(n.tone).toBe('warn')
      expect(n.text).toContain('add shades or move the display wall')
      expect(n.href).toContain('learn.microsoft.com')
    }
    expect(explain(PRODUCTS[0], { plan, mode: 'MTR', displays: 1 }).notes.some((x) => x.text.startsWith('Windows'))).toBe(false)
  })
})

describe('large-room speakers note (site review 2)', () => {
  const note = (seats: number) => {
    const plan = planRoom({ seats, displays: 1, mode: 'MTR' })!
    return recommend(PRODUCTS, { plan, mode: 'MTR', displays: 1 }).recommended.map((r) => r.notes.find((n) => n.text.startsWith('Far-end voice level')))
  }
  it('every Large-tier card gets the "i" note; smaller rooms do not', () => {
    const large = note(14)
    expect(large.length).toBeGreaterThan(0)
    for (const n of large) expect(n).toMatchObject({ tone: 'info', text: 'Far-end voice level at the back of the room: verify during commissioning; consider ceiling speakers for rooms beyond this tier' })
    expect(note(8).every((n) => n === undefined)).toBe(true)
  })
})

describe('mic pods follow the datasheet (Jonathan, site review 2)', () => {
  it('never recommends more mics than the manufacturer allows, and places them within its spacing rules', () => {
    for (const p of PRODUCTS) {
      for (const mode of ['BYOD', 'MTR'] as const) {
        for (let seats = 2; seats <= 20; seats++) {
          const plan = planRoom({ seats, displays: 1, mode })!
          if (hardFailures(p, { plan, mode, displays: 1 }).length) continue
          for (const surfaces of [[], ['glass']] as Surface[][]) {
            const r = explain(p, { plan, mode, displays: 1, surfaces })
            const spec = p.companions.mic_pods
            if (spec.max !== null) expect(r.micPods.recommended, `${p.id} ${seats}`).toBeLessThanOrEqual(spec.max)
            const ys = r.coverage.podPositionsFt
            if (spec.placement && ys.length) {
              expect(ys[0], `${p.id} ${seats} first pod`).toBeLessThanOrEqual(spec.placement.first_max_ft + 1e-9)
              for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeLessThanOrEqual(spec.placement.spacing_max_ft + 1e-9)
            }
          }
        }
      }
    }
  })

  it('if the margin would need more than the maximum but the rated range fits, it uses the maximum and says so', () => {
    const plan = planRoom({ seats: 14, displays: 1, mode: 'MTR' })!
    const rally = PRODUCTS.find((p) => p.id === 'logitech-rally-bar-tap-ip')!
    const tight = { ...rally, companions: { ...rally.companions, mic_pods: { ...rally.companions.mic_pods, max: 1 } } }
    const r = explain(tight, { plan, mode: 'MTR', displays: 1 })
    expect(r.micPods.recommended).toBe(1)
    const n = r.notes.find((x) => x.aspect === 'pods' && x.tone === 'warn')!
    expect(n.text).toContain('the most Logitech allows')
    expect(r.notes.some((x) => x.text.startsWith('Needs '))).toBe(false)
  })
})
