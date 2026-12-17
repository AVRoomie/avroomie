import { describe, expect, it } from 'vitest'
import { PRODUCTS } from '../catalog'
import { displayBottomFor, displayDimensions, ELEVATION, groupWidthIn, sizeDisplay, STANDARD_SIZES_IN } from './display'
import { planRoom } from './layout'
import { buildBom } from './bom'
import { explain, farthestSeatFt, hardFailures } from './recommend'
import { buildSchematic, hdmiCable, hubsNeeded, micExtension, podToHubRuns, PREMIUM_HDMI } from './schematic'

const byId = (id: string) => PRODUCTS.find((p) => p.id === id)!
const setup = (id: string, seats: number, mode: 'BYOD' | 'MTR', displays: 1 | 2, micPods?: number) => {
  const plan = planRoom({ seats, displays, mode })!
  const r = explain(byId(id), { plan, mode, displays }, { micPods })
  return buildSchematic(r, plan, mode, displays)
}

describe('display sizing', () => {
  it('rounds up to a standard size', () => {
    expect(STANDARD_SIZES_IN).toContain(sizeDisplay(15, 1, 12).sizeIn)
    expect(sizeDisplay(10, 1, 12).sizeIn).toBe(55)
    expect(sizeDisplay(25, 1, 12).sizeIn).toBe(85)
  })

  it('caps at the largest standard size and warns', () => {
    const d = sizeDisplay(40, 1, 20)
    expect(d.sizeIn).toBe(98)
    expect(d.warnings.length).toBeGreaterThan(0)
  })

  it('steps down to the largest pair that fits an entered wall, and says so', () => {
    const d = sizeDisplay(25, 2, 12) // viewing distance calls for 85"
    expect(d.sizeIn).toBe(65)
    expect(d.warnings[0]).toMatch(/largest size that fits/)
  })

  it('says when two displays cannot fit at all', () => {
    expect(sizeDisplay(25, 2, 9).warnings[0]).toMatch(/too narrow for two displays/)
  })

  it('an estimated room always has a wall wide enough for its displays, at full size', () => {
    for (const displays of [1, 2] as const) {
      for (let seats = 2; seats <= 20; seats++) {
        const plan = planRoom({ seats, displays, mode: 'MTR' })!
        const d = sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value)
        expect(groupWidthIn(d.sizeIn, displays), `${seats} seats`).toBeLessThan(plan.widthFt.value * 12)
        expect(d.warnings, `${seats} seats`).toEqual([])
      }
    }
  })

  it('computes 16:9 dimensions', () => {
    const { widthIn, heightIn } = displayDimensions(85)
    expect(widthIn).toBeCloseTo(74.1, 1)
    expect(heightIn).toBeCloseTo(41.7, 1)
  })
})

describe('schematic', () => {
  it('every cable connects two existing devices and has a unique ID', () => {
    for (const p of PRODUCTS) {
      for (const mode of ['BYOD', 'MTR'] as const) {
        const s = setup(p.id, 10, mode, 2, 1)
        const tags = new Set(s.devices.map((d) => d.tag))
        for (const c of s.cables) {
          expect(tags.has(c.from.tag), `${p.id} ${c.id} from`).toBe(true)
          expect(tags.has(c.to.tag), `${p.id} ${c.id} to`).toBe(true)
        }
        expect(new Set(s.cables.map((c) => c.id)).size).toBe(s.cables.length)
      }
    }
  })

  it('Logitech Extend: Cat6a link, table power adapter and receptacle', () => {
    const s = setup('logitech-rally-bar-tap-ip', 16, 'MTR', 1)
    const link = s.cables.find((c) => c.from.tag === 'TX-01' && c.to.tag === 'RX-01')!
    expect(link.type).toBe('Cat6a cable')
    expect(link.lengthFt).toBe(s.tableRunFt)
    expect(s.devices.some((d) => d.tag === 'REC-02')).toBe(true)
    expect(s.requirements.some((r) => r.item === 'Data port, in the floor box')).toBe(true) // Tap IP, through its injector
  })

  it('Yealink A50: one CTP25 console, linked to the bar over Ethernet', () => {
    const s = setup('yealink-meetingbar-a50', 16, 'MTR', 1)
    expect(s.devices.filter((d) => d.maker === 'Yealink' && d.model === 'CTP25')).toHaveLength(1)
    const link = s.cables.find((c) => c.from.tag === 'TP-01' && c.to.tag === 'VB-01')!
    expect(link.from.port).toBe('LAN (PoE)')
    expect(link.note).toContain('PoE IEEE 802.3af (RJ45 port); peak 15.2 W')
  })

  it('CTP25: the included 7.5 m (24 ft) Ethernet cable is used when it reaches, otherwise buy Cat5e or better', () => {
    const tp = (seats: number) => setup('yealink-meetingbar-a40', seats, 'MTR', 1).cables.find((c) => c.from.tag === 'TP-01' && c.to.tag === 'VB-01')!
    const short = tp(8)
    expect(short.lengthFt).toBeLessThanOrEqual(24)
    expect(short).toMatchObject({ supply: 'included', type: 'Ethernet cable, 7.5 m / 24 ft (in the Yealink CTP25 box)' })
    const long = tp(28)
    expect(long.lengthFt).toBeGreaterThan(24)
    expect(long.type).toBe('Cat5e or better')
    expect(long.note).toContain('The included 7.5 m (24 ft) cable is too short for this run')
  })

  it('CTP25: the laptop cable is the 1.8 m USB-C from the box', () => {
    const c101 = setup('yealink-meetingbar-a40', 8, 'MTR', 1).cables.find((c) => c.from.tag === 'LAP-01')!
    expect(c101).toMatchObject({ basis: 'catalog', supply: 'included', lengthFt: 6, type: 'USB-C cable, 1.8 m (in the Yealink CTP25 box)' })
  })

  it('Poly X32: powered over the network, laptop runs to the bar', () => {
    const s = setup('poly-studio-x32', 4, 'BYOD', 1)
    expect(s.cables.some((c) => c.from.tag === 'VB-01' && c.to.tag === 'REC-01')).toBe(false)
    expect(s.cables.find((c) => c.from.tag === 'LAP-01')?.to.tag).toBe('VB-01')
  })

  it('Logitech mic pods daisy-chain through the Mic Pod Hub to the bar', () => {
    const s = setup('logitech-rally-bar-tap-ip', 16, 'MTR', 1, 2)
    expect(s.devices.filter((d) => d.tag.startsWith('MIC-'))).toHaveLength(2)
    expect(s.cables.filter((c) => c.from.tag.startsWith('MIC-')).every((c) => c.to.tag === 'HUB-01')).toBe(true)
    const hubToBar = s.cables.find((c) => c.from.tag === 'HUB-01')!
    expect(hubToBar.to.tag).toBe('VB-01')
    expect(hubToBar.type).toMatch(/1 × Rally Mic Pod Extension Cable \(952-000047/) // ~20 ft run > 9.6 ft captive
  })

  it('mic extension: none when the captive cable reaches, at most 2, else the CAT coupler', () => {
    const pods = byId('logitech-rally-bar-tap-ip').companions.mic_pods
    expect(micExtension(pods, 9)).toEqual({ extensions: 0, tooLong: false })
    expect(micExtension(pods, 40)).toEqual({ extensions: 1, tooLong: false })
    expect(micExtension(pods, 70)).toEqual({ extensions: 2, tooLong: false })
    expect(micExtension(pods, 90).tooLong).toBe(true)
  })

  it('Rally pod hubs stay within the published 2-hub maximum at the 3-pod limit', () => {
    for (const id of ['logitech-rally-bar-mini', 'logitech-rally-bar-tap-ip']) {
      const pods = byId(id).companions.mic_pods
      expect(hubsNeeded(pods.max!, pods.hub!.inputs)).toBeLessThanOrEqual(pods.hub!.max_count!)
    }
  })

  it('flags pod cables that may not reach the hub, and only those', () => {
    expect(podToHubRuns([4, 12, 20])).toEqual([10, 2, 10])
    const tight = (seats: number, pods: number) => {
      const s = setup('logitech-rally-bar-tap-ip', seats, 'MTR', 1, pods)
      const flagged = s.cables.filter((c) => c.note?.startsWith('TIGHT')).map((c) => c.from.tag)
      expect(s.notes.some((n) => n.includes('may not reach the hub'))).toBe(flagged.length > 0)
      return flagged
    }
    expect(tight(20, 3)).toEqual(['MIC-01', 'MIC-03']) // 8 ft apart: 8 + 2 > 9.6 ft
    expect(tight(16, 3)).toEqual([]) // 7 ft apart: 7 + 2 < 9.6 ft
    expect(tight(20, 2)).toEqual([])
  })

  it('three pods share one hub with no port used twice', () => {
    const s = setup('logitech-rally-bar-tap-ip', 16, 'MTR', 1, 3)
    const hubPorts = s.cables.filter((c) => c.to.tag === 'HUB-01').map((c) => c.to.port)
    expect(new Set(hubPorts).size).toBe(3)
    expect(hubsNeeded(3, 3)).toBe(1)
    expect(hubsNeeded(4, 3)).toBe(2)
    expect(hubsNeeded(5, 3)).toBe(2)
  })

  it('Logitech Extend display side feeds the bar with HDMI and USB and has its own power', () => {
    const s = setup('logitech-rally-bar-mini', 8, 'BYOD', 1)
    const fromRx = s.cables.filter((c) => c.from.tag === 'RX-01')
    expect(fromRx.map((c) => c.signal).sort()).toEqual(['power', 'usb', 'video'])
  })

  it('Poly TC10 runs on PoE over Cat5e', () => {
    const s = setup('poly-studio-x72', 16, 'MTR', 1)
    const c = s.cables.find((x) => x.from.tag === 'TP-01')!
    expect(c.to.tag).toBe('NET-01')
    expect(c.type).toMatch(/Cat5e/)
  })

  it('places the display bottom above the camera lens', () => {
    const s = setup('poly-studio-x52', 8, 'BYOD', 1)
    expect(s.elevation.displayBottomAffIn).toBeGreaterThan(s.elevation.lensAffIn)
    expect(s.elevation.displayTopAffIn).toBeLessThan(s.elevation.ceilingAffIn)
  })
})

describe('HDMI grade and Extend table cable (tasks D2, D3)', () => {
  const s = setup('logitech-rally-bar-mini', 8, 'BYOD', 1)
  const cable = (from: string, to: string) => s.cables.find((c) => c.from.tag === from && c.to.tag === to)!

  it('Extend RX → bar (HDMI 2.0 4K60 4:4:4) is Premium High Speed', () => {
    expect(cable('RX-01', 'VB-01').type).toBe(PREMIUM_HDMI)
  })

  it('Rally Bar Mini → display stays High Speed: the bar outputs up to 1080p', () => {
    expect(cable('VB-01', 'MON-01').type).toBe('High Speed HDMI')
  })

  it('grades by signal: 4K60 and 4K with no published frame rate → Premium; 4K30 and 1080p → High Speed', () => {
    expect(hdmiCable('4K60').type).toBe(PREMIUM_HDMI)
    expect(hdmiCable('4K').type).toBe(PREMIUM_HDMI)
    expect(hdmiCable('4K30').type).toBe('High Speed HDMI')
    expect(hdmiCable('1080p', null).type).toBe('High Speed HDMI')
  })

  it('C101 uses the cable that ships with Extend: USB-C to USB-C, 1.5 m ≈ 5 ft, catalog, included', () => {
    const c101 = cable('LAP-01', 'TX-01')
    expect(c101.type).toBe('USB-C to USB-C (included with Logitech Extend)')
    expect(c101.lengthFt).toBe(5)
    expect(c101.basis).toBe('catalog')
    expect(c101.supply).toBe('included')
  })
})

describe('display clears the bar (task D4)', () => {
  it('bottom of display = lens + half the bar + offset + 1", rounded up', () => {
    // A50: 102 mm = 4.02 in tall → 48 + 2.01 + 0 + 1 = 51.01 → 52
    expect(displayBottomFor({ height_in: 4.02, mount_offset_in: null }).affIn).toBe(52)
    // Rally Bar: 164 mm = 6.46 in → 48 + 3.23 + 1 = 52.23 → 53; with a 2" mount offset → 55
    expect(displayBottomFor({ height_in: 6.46, mount_offset_in: null }).affIn).toBe(53)
    expect(displayBottomFor({ height_in: 6.46, mount_offset_in: 2 }).affIn).toBe(55)
  })

  it('never below the reference default, and a note when the bar height is unknown', () => {
    expect(displayBottomFor({ height_in: 3.1, mount_offset_in: 0 }).affIn).toBe(ELEVATION.displayBottomAffIn)
    expect(displayBottomFor({ height_in: null })).toEqual({ affIn: ELEVATION.displayBottomAffIn, note: 'Bar height not published; verify mount clearance on site.' })
  })

  it('the drawing uses the raised display: Rally Bar sits the display at 53" AFF', () => {
    const e = setup('logitech-rally-bar-tap-ip', 12, 'MTR', 1).elevation
    expect(e.displayBottomAffIn).toBe(53)
    expect(e.barHeightIn).toBeCloseTo(6.46)
    expect(setup('poly-studio-x52', 8, 'MTR', 1).elevation.clearanceNote).toBe('Bar height not published; verify mount clearance on site.')
  })
})

describe('network notes (tasks D5, D6)', () => {
  const s = setup('logitech-rally-bar-mini', 8, 'BYOD', 1)
  const id = (from: string, to: string) => s.cables.find((c) => c.from.tag === from && c.to.tag === to)!

  it('D5: N101 says which VLAN, and the notes give DHCP/outbound and the brand network page', () => {
    expect(id('VB-01', 'NET-01').note).toMatch(/Assign to the AV\/collaboration VLAN per IT policy/)
    expect(s.notes.some((n) => n.startsWith('Network: DHCP') && n.includes('https://hub.sync.logitech.com/collabosguides/'))).toBe(true)
    for (const p of PRODUCTS) expect(p.network_requirements?.url, p.id).toMatch(/^https:\/\//)
  })

  it('D6: N102 (Extend TX → RX) gives the run limits per cable and the homerun advice', () => {
    const n = id('TX-01', 'RX-01').note!
    expect(n).toContain('Cat6a (U/FTP) up to 100 m; Cat5e/Cat6 (UTP) up to 60 m (Logitech)')
    expect(n).toContain('Direct homerun recommended; verify patching per Logitech Extend installation guide')
  })
})

describe('Rally Bar 2 with Rally Mic Pod 2 (task C2)', () => {
  const s = setup('logitech-rally-bar-2', 20, 'MTR', 1, 3)
  const audio = s.cables.filter((c) => c.signal === 'audio')

  it('daisy-chains the pods over shielded Cat6 from the Logitech Link port, through the cable path', () => {
    expect(audio[0].from).toMatchObject({ tag: 'VB-01', port: 'LOGITECH LINK' })
    expect(audio[0].to).toMatchObject({ tag: 'MIC-01', port: 'IN' })
    expect(audio[0].type).toBe('Cat6 SF/UTP shielded')
    expect(audio[0].maxFt).toBe(229)
    expect(s.pathCables).toContain(audio[0].id)
    expect(audio[1].from).toMatchObject({ tag: 'MIC-01', port: 'OUT' })
    expect(audio[1].maxFt).toBe(32)
    // A third pod is past the 2-pod chain Logitech documents: the drawing says to confirm
    expect(audio[2].note).toMatch(/up to 2 pods; how pod 3 connects is not stated: confirm with Logitech/)
    expect(s.devices.some((d) => d.tag.startsWith('HUB-'))).toBe(false)
  })

  it('names Rally Mic Pod 2 with its part number in the parts list', () => {
    const p = PRODUCTS.find((x) => x.id === 'logitech-rally-bar-2')!
    expect(p.companions.mic_pods).toMatchObject({ model: 'Rally Mic Pod 2', generation: 2, max: 4, part_number: '989-001214' })
  })
})

describe('Cisco Room Bar wiring (task C1)', () => {
  it('Room Navigator pairs straight to the bar PoE port; the IP mic gets the PoE port note', () => {
    const s = setup('cisco-room-bar', 6, 'MTR', 1)
    const nav = s.cables.find((c) => c.from.tag === 'TP-01')!
    expect(nav.to).toMatchObject({ tag: 'VB-01', port: 'POE (CONTROLLER)' })
    expect(nav.note).toMatch(/8 m flat Ethernet/)
    const mic = s.cables.find((c) => c.to.tag === 'MIC-01')!
    expect(mic.from.tag).toBe('VB-01')
    expect(mic.maxFt).toBeUndefined()
    expect(mic.note).toMatch(/confirm the port plan with Cisco/)
  })
})

describe('network summary for IT (AV-303)', () => {
  it('lists every device cabled to the building network, with PoE where the port supplies power', () => {
    const s = setup('logitech-rally-bar-tap-ip', 8, 'MTR', 1)
    const tags = s.network.endpoints.map((e) => e.tag)
    expect(tags).toContain('VB-01')
    expect(new Set(tags).size).toBe(tags.length)
    for (const e of s.network.endpoints) expect(s.cables.find((c) => c.id === e.cableId)?.to.tag).toBe('NET-01')
    expect(s.network.firewall?.url).toMatch(/^https:\/\//)
  })
})

describe('Tap IP on the network (site review)', () => {
  const tapRoom = () => setup('logitech-rally-bar-tap-ip', 8, 'MTR', 1)
  it('Tap IP -> injector carries PoE (Cat6, Logitech minimum Cat5e UTP AWG24); injector -> switch is data, with the same-subnet rule', () => {
    const s = tapRoom()
    const poe = s.cables.find((c) => c.from.tag === 'TP-01' && c.to.tag === 'INJ-01')!
    expect(poe.type).toBe('Cat6, AWG 23-24 (Logitech Tap IP minimum: Cat5e UTP AWG24 or better)')
    expect(poe.note).toContain('PoE IEEE 802.3af Type 1, Class 3; plan 15.4 W per port')
    const data = s.cables.find((c) => c.from.tag === 'INJ-01' && c.to.tag === 'NET-01')!
    expect(data.note).toMatch(/^Data only: puts the Logitech Tap IP on the company network/)
    expect(data.note).toContain('same IP subnet')
    expect(data.note).toContain('skip the injector')
    const power = s.cables.find((c) => c.from.tag === 'INJ-01' && c.signal === 'power')!
    expect(power.to.tag).toBe('REC-02')
  })
  it('AV-303 lists both drops and the same-subnet rule', () => {
    const net = tapRoom().network
    expect(net.endpoints.map((e) => e.tag).sort()).toEqual(['TP-01', 'VB-01'])
    expect(net.endpoints.find((e) => e.tag === 'TP-01')?.poe).toBe('From the PoE injector at the table; the data port needs no PoE')
    expect(net.pairing?.text).toMatch(/^Logitech Tap IP pairs with the bar over the LAN/)
  })
  it('Tap IP 2 with Rally Bar 2 gets a PoE drop (802.3af Class 3)', () => {
    const n = setup('logitech-rally-bar-2', 8, 'MTR', 1).cables.find((c) => c.from.tag === 'TP-01')!
    expect(n.to.tag).toBe('NET-01')
    expect(n.note).toContain('802.3af Type 1, Class 3')
  })
})

describe('logical links on AV-101', () => {
  it('Tap IP pairs with the bar over the LAN: one dotted link, no cable, nothing in the schedule', () => {
    const s = setup('logitech-rally-bar-tap-ip', 8, 'MTR', 1)
    expect(s.logical).toEqual([expect.objectContaining({ from: 'TP-01', to: 'VB-01', label: 'PAIRING ONLY, NO CABLE · OVER THE COMPANY LAN · SAME IP SUBNET' })])
    expect(s.cables.some((c) => c.from.tag === 'TP-01' && c.to.tag === 'VB-01')).toBe(false)
  })
  it('none in BYOD, or for a controller cabled straight to the bar', () => {
    expect(setup('logitech-rally-bar-tap-ip', 8, 'BYOD', 1).logical).toEqual([])
    expect(setup('yealink-meetingbar-a50', 8, 'MTR', 1).logical).toEqual([])
  })
})

describe('device names on drawings (site review 2)', () => {
  const cases = PRODUCTS.flatMap((p) =>
    (['BYOD', 'MTR'] as const).flatMap((mode) => [4, 8, 14].map((seats) => ({ p, mode, seats }))),
  ).filter(({ p, mode, seats }) => {
    const plan = planRoom({ seats, displays: 1, mode })!
    return hardFailures(p, { plan, mode, displays: 1 }).length === 0
  })

  it('no drawing box or network-table row carries a "+" bundle name, and the brand prints once', () => {
    expect(cases.length).toBeGreaterThan(20)
    for (const { p, mode, seats } of cases) {
      const s = setup(p.id, seats, mode, 1)
      for (const d of s.devices) {
        expect(d.model, `${p.id} ${mode} ${d.tag}`).not.toContain('+')
        expect(d.model.toLowerCase().startsWith(`${d.maker.toLowerCase()} `), `${p.id} ${d.tag}: ${d.maker} / ${d.model}`).toBe(false)
      }
      for (const e of s.network.endpoints) expect(e.device, `${p.id} ${e.tag}`).not.toContain('+')
    }
  })

  it('Rally Bar + Tap IP: VB-01 is the Rally Bar, TP-01 the Tap IP, the bundle stays on the parts list', () => {
    const s = setup('logitech-rally-bar-tap-ip', 8, 'MTR', 1)
    const dev = (tag: string) => s.devices.find((d) => d.tag === tag)!
    expect([dev('VB-01').maker, dev('VB-01').model]).toEqual(['Logitech', 'Rally Bar'])
    expect([dev('TP-01').maker, dev('TP-01').model]).toEqual(['Logitech', 'Tap IP'])
    expect(s.network.endpoints.find((e) => e.tag === 'VB-01')?.device).toBe('Logitech Rally Bar')
    const plan = planRoom({ seats: 8, displays: 1, mode: 'MTR' })!
    const bom = buildBom(explain(byId('logitech-rally-bar-tap-ip'), { plan, mode: 'MTR', displays: 1 }), plan, 'MTR', 1)
    expect(bom.find((l) => l.category === 'Video bar' && l.section === 'AV equipment')).toMatchObject({
      item: 'Logitech Rally Bar + Tap IP',
      partNumber: '991-000419',
      refs: 'VB-01, TP-01',
    })
    expect(bom.filter((l) => l.section === 'Included with equipment').map((l) => `${l.item} ${l.refs}`)).toEqual(
      expect.arrayContaining(['Logitech Rally Bar VB-01', 'Logitech Tap IP touch controller TP-01']),
    )
  })

  it('Yealink kits and Cisco keep the brand once (CTP25, Room Navigator)', () => {
    expect(setup('yealink-meetingbar-a40', 8, 'MTR', 1).devices.find((d) => d.tag === 'TP-01')!.model).toBe('CTP25')
    expect(setup('cisco-room-bar', 4, 'MTR', 1).devices.find((d) => d.tag === 'TP-01')!.model).toBe('Room Navigator (table stand)')
  })
})

describe('network switch box names the PoE it supplies (Jonathan, review 2)', () => {
  const net = (id: string) => setup(id, 8, 'MTR', 1).devices.find((d) => d.tag === 'NET-01')!
  it('Logitech Tap IP setups: a drawn Logitech PoE injector (INJ-01), so the switch stays a plain data port', () => {
    for (const id of ['logitech-rally-bar-tap-ip', 'logitech-rally-bar-mini', 'logitech-rally-bar-huddle']) {
      expect(net(id).model, id).toBe('Jacks to company LAN')
      const inj = setup(id, 8, 'MTR', 1).devices.find((d) => d.tag === 'INJ-01')!
      expect([inj.maker, inj.model, inj.zone], id).toEqual(['Logitech', '952-000074', 'below-table'])
    }
  })
  it('a PoE controller with no injector on record (Tap IP 2) keeps a PoE data port', () => {
    expect(net('logitech-rally-bar-2').model).toBe('Jacks to company LAN · PoE 802.3af')
  })
  it('setups with no PoE device on the building network keep the plain box', () => {
    const d = net('yealink-meetingbar-a50')
    expect(d.title).toBe('Network data ports')
    expect(d.model).toBe('Jacks to company LAN')
  })
})
