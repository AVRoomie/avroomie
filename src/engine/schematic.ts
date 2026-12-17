// AV schematic model for one setup: devices, ports, cables, power and data needs, display elevation.
// Pure logic. Mirrors integrator drawing conventions: device tags (VB-01), cable IDs by signal (V101, N101, P101),
// zones (above table, below table, display wall). Anything a datasheet doesn't state is marked "not stated".
import type { Product } from '../catalog/types'
import { cableRoutes, type CableRoute } from './cablePath'
import { withoutBrand } from './names'
import { displayBottomFor, ELEVATION, sizeDisplay, wallBoxAffIn, type DisplayPlan } from './display'
export { ELEVATION }
import type { Mode, RoomPlan } from './layout'
import { farthestSeatFt, type Recommendation } from './recommend'

export type Zone = 'above-table' | 'below-table' | 'display-wall' | 'by-others'
export type Signal = 'video' | 'usb' | 'network' | 'power' | 'audio'
export type Basis = 'catalog' | 'estimate' | 'not stated'

export const ZONE_LABEL: Record<Zone, string> = {
  'above-table': 'Above table',
  'below-table': 'Below table',
  'display-wall': 'Display wall',
  'by-others': 'Building (by others)',
}
export const ZONES: Zone[] = ['above-table', 'below-table', 'display-wall', 'by-others']

export const SIGNAL_LABEL: Record<Signal, string> = {
  video: 'Video',
  usb: 'USB / data',
  network: 'Network',
  power: 'Power',
  audio: 'Microphone / audio',
}
const PREFIX: Record<Signal, string> = { video: 'V', usb: 'C', network: 'N', power: 'P', audio: 'A' }

export interface Port {
  label: string
  conn: string
}
export interface Device {
  tag: string
  title: string
  maker: string
  model: string
  zone: Zone
  ports: Port[]
  byOthers?: boolean
  note?: string
}
export interface End {
  tag: string
  port: string
}
export interface Cable {
  id: string
  signal: Signal
  from: End
  to: End
  type: string
  lengthFt: number | null
  basis: Basis
  note?: string
  /** Longest run the manufacturer allows for this connection, when the datasheet states one. */
  maxFt?: number
  /** Who provides the cable: the AV contractor (default), the device itself (in the box or captive), or IT. */
  supply?: CableSupply
}
export type CableSupply = 'AV' | 'included' | 'IT'
export type Trade = 'Electrical' | 'IT / network' | 'General contractor' | 'Furniture'
export interface Requirement {
  location: 'Display wall' | 'Table' | 'Between table and wall'
  item: string
  qty: number
  detail: string
  trade: Trade
}

export interface Elevation {
  lensAffIn: number
  displayBottomAffIn: number
  displayCenterAffIn: number
  displayTopAffIn: number
  boxAffIn: number
  ceilingAffIn: number
  /** Published bar height, when known. */
  barHeightIn: number | null
  clearanceNote?: string
  source: string
}

/** One device IT has to patch into the building network (AV-303). */
export interface NetworkEndpoint {
  tag: string
  device: string
  location: string
  /** Port at the device end, e.g. "LAN (PoE++)". */
  port: string
  cableId: string
  cable: string
  /** How the device is powered, when it is powered over the network port. */
  poe: string | null
}

/** What IT needs for this room, gathered on one sheet (AV-303). */
export interface NetworkSummary {
  endpoints: NetworkEndpoint[]
  /** The manufacturer's published ports/domains page, when the catalog has one. */
  firewall: { title: string; url: string } | null
  brand: string
  /** The controller pairs with the bar over the network: the rule IT must keep (e.g. same IP subnet). */
  pairing: { text: string; source: string } | null
}

/** A connection with no cable of its own, e.g. a controller that pairs with the bar over the LAN (AV-101, dotted). */
export interface LogicalLink {
  from: string
  to: string
  label: string
  source?: string
}

export interface Schematic {
  title: string
  logical: LogicalLink[]
  network: NetworkSummary
  devices: Device[]
  cables: Cable[]
  requirements: Requirement[]
  display: DisplayPlan
  elevation: Elevation
  /** Distance from the table connection point to the display wall, routing included (default route). */
  tableRunFt: number
  /** Table-to-wall routes, default first, each with the cables that would be over their limit on it. */
  routes: RouteCheck[]
  /** Cables that run between the table and the display wall, so follow the cable path. */
  pathCables: string[]
  notes: string[]
}

/**
 * Rally Mic Pod Extension Cables needed for the hub-to-bar run: the hub's captive cable covers the first stretch,
 * each extension adds its length, up to the bar's published maximum.
 */
export function micExtension(pods: Product['companions']['mic_pods'], runFt: number) {
  const captive = pods.hub?.cable_ft ?? pods.cable_ft ?? 0
  const ext = pods.extension
  if (runFt <= captive) return { extensions: 0, tooLong: false }
  if (!ext) return { extensions: 0, tooLong: true }
  const n = Math.ceil((runFt - captive) / ext.length_ft)
  return n <= ext.max_count ? { extensions: n, tooLong: false } : { extensions: 0, tooLong: true }
}

/** Our allowance for a pod cable: down through the table, across to the hub, and a little slack. */
export const POD_DROP_ALLOWANCE_FT = 2

/** Estimated cable run from each pod to a hub mounted under the middle of the group. */
export function podToHubRuns(positionsFt: number[]): number[] {
  const middle = (Math.min(...positionsFt) + Math.max(...positionsFt)) / 2
  return positionsFt.map((y) => Math.abs(y - middle) + POD_DROP_ALLOWANCE_FT)
}

export const PREMIUM_HDMI = 'Premium High Speed HDMI (18 Gbps, certified)'

/**
 * HDMI cable grade for a run, from the signal at each end. 4K60 needs 18 Gbps (Premium High Speed); plain
 * High Speed HDMI is rated 10.2 Gbps. A "4K" output with no published frame rate gets Premium too, to be safe.
 */
export function hdmiCable(...rates: (string | null | undefined)[]): { type: string; note?: string } {
  if (rates.some((r) => r && /^4K\s*60/i.test(r))) return { type: PREMIUM_HDMI, note: '4K60 signal' }
  if (rates.some((r) => r && /^4K$/i.test(r.trim()))) return { type: PREMIUM_HDMI, note: '4K output, frame rate not published: Premium covers 4K60' }
  return { type: 'High Speed HDMI' }
}

/** Hubs needed for a number of pods; when hubs chain, one input on each is used by the next hub. */
export function hubsNeeded(pods: number, inputs: number): number {
  if (pods <= 0) return 0
  return pods <= inputs ? 1 : Math.ceil((pods - 1) / (inputs - 1))
}

export interface RouteCheck extends CableRoute {
  overLimit: { id: string; maxFt: number; fix?: string }[]
}

export function buildSchematic(r: Recommendation, plan: RoomPlan, mode: Mode, displays: 1 | 2): Schematic {
  const p = r.product
  const devices: Device[] = []
  const cables: Cable[] = []
  const counters: Record<string, number> = {}
  const notes: string[] = []

  const add = (d: Omit<Device, 'ports'>) => {
    // The brand prints on its own line in each drawing box, so the model never repeats it (site review 2)
    const dev = { ...d, model: withoutBrand(d.model, d.maker), ports: [] as Port[] }
    devices.push(dev)
    return dev.tag
  }
  const port = (tag: string, label: string, conn: string) => {
    const dev = devices.find((d) => d.tag === tag)!
    if (!dev.ports.some((x) => x.label === label)) dev.ports.push({ label, conn })
    return { tag, port: label }
  }
  const link = (signal: Signal, from: [string, string, string], to: [string, string, string], c: Omit<Cable, 'id' | 'signal' | 'from' | 'to'>) => {
    const prefix = PREFIX[signal]
    counters[prefix] = (counters[prefix] ?? 100) + 1
    cables.push({ id: `${prefix}${counters[prefix]}`, signal, from: port(...from), to: port(...to), ...c })
  }

  // Display sizing from the farthest seat
  const display = sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value)
  // Display height clears the bar (task D4)
  const bottom = displayBottomFor(p.dimensions)
  const routes = cableRoutes(plan, wallBoxAffIn(display.heightIn, bottom.affIn))
  const run = routes[0].lengthFt

  // Devices on the display wall
  const poe = /PoE/i.test(p.power?.bar ?? '')
  add({ tag: 'VB-01', title: 'Video bar', maker: p.brand, model: p.model, zone: 'display-wall' })
  for (let i = 1; i <= displays; i++) {
    add({ tag: `MON-0${i}`, title: `${display.sizeIn}" display`, maker: 'Any brand', model: 'Commercial 4K display', zone: 'display-wall' })
  }
  add({ tag: 'REC-01', title: 'Duplex receptacle', maker: 'Electrical', model: 'Behind display', zone: 'by-others', byOthers: true })
  // Most meeting rooms get data jacks wired back to the company LAN, not a switch in the room (Jonathan)
  add({ tag: 'NET-01', title: 'Network data ports', maker: 'Owner IT', model: 'Jacks to company LAN', zone: 'by-others', byOthers: true })

  // Video
  const barHdmi = hdmiCable(p.displays.max_resolution)
  for (let i = 1; i <= displays; i++) {
    link('video', ['VB-01', `HDMI OUT ${i}`, 'HDMI'], [`MON-0${i}`, 'HDMI IN', 'HDMI'], {
      type: barHdmi.type,
      lengthFt: 6,
      basis: 'estimate',
      note: [p.displays.max_resolution ? `Bar output up to ${p.displays.max_resolution}` : null, barHdmi.note].filter(Boolean).join('; ') || undefined,
    })
  }

  // Bar network and power
  link('network', ['VB-01', poe ? 'LAN (PoE++)' : 'LAN', 'RJ45'], ['NET-01', 'WALL JACK', 'RJ45'], {
    type: 'Cat6 patch cord to the wall data port',
    lengthFt: null,
    basis: 'not stated',
    note: [
      poe ? `Bar is powered over the network: ${p.power?.bar}` : 'Horizontal cable to the network closet by IT',
      'Assign to the AV/collaboration VLAN per IT policy',
    ].join('. '),
  })
  if (!poe) {
    link('power', ['VB-01', 'POWER', 'DC'], ['REC-01', 'OUTLET', 'AC'], {
      type: 'Manufacturer power supply',
      lengthFt: null,
      basis: 'catalog',
      supply: 'included',
      note: p.power?.bar ?? undefined,
    })
  }
  for (let i = 1; i <= displays; i++) {
    link('power', [`MON-0${i}`, 'POWER', 'AC'], ['REC-01', 'OUTLET', 'AC'], { type: 'AC power cord', lengthFt: 6, basis: 'estimate', supply: 'included', note: 'Usually ships with the display' })
  }

  // Table connection: laptop
  const pd = p.companions.table_connectivity.options.find((o) => o.usb_pd === true)
  const ctl = p.companions.controller
  const laptopAtTable = mode === 'BYOD' || pd !== undefined
  if (laptopAtTable) add({ tag: 'LAP-01', title: 'Laptop', maker: 'User', model: 'USB-C', zone: 'above-table', byOthers: true })
  let tableReceptacle = false
  let tableDataDrop = false
  const tableOutlet = (): [string, string, string] => {
    if (!tableReceptacle) {
      add({ tag: 'REC-02', title: 'Receptacle at table', maker: 'Electrical', model: 'Floor box / poke-thru', zone: 'by-others', byOthers: true })
      tableReceptacle = true
    }
    return ['REC-02', 'OUTLET', 'AC']
  }

  if (pd?.model === 'Logitech Extend') {
    add({ tag: 'TX-01', title: 'Extend table side', maker: 'Logitech', model: 'Extend (TX)', zone: 'below-table' })
    add({ tag: 'RX-01', title: 'Extend display side', maker: 'Logitech', model: 'Extend (RX)', zone: 'display-wall' })
    add({ tag: 'PSU-01', title: 'USB-C power adapter', maker: 'Any brand', model: 'Not included', zone: 'below-table' })
    const tc = pd.table_cable
    link('usb', ['LAP-01', 'USB-C', 'USB-C'], ['TX-01', 'LAPTOP', 'USB-C'], {
      type: tc ? `${tc.type}${tc.included ? ` (included with ${pd.model})` : ''}` : 'USB-C (table cable)',
      lengthFt: tc ? Math.round(tc.length_m * 3.28084) : null,
      basis: tc ? 'catalog' : 'not stated',
      note: [tc ? `${tc.length_m} m per datasheet` : null, pd.laptop_requires ? `Laptop needs ${pd.laptop_requires}` : null].filter(Boolean).join('. ') || undefined,
      supply: tc?.included ? 'included' : undefined,
    })
    link('network', ['TX-01', 'LINK', 'RJ45'], ['RX-01', 'LINK', 'RJ45'], {
      type: pd.max_run_requires ?? 'Cat6a',
      lengthFt: run,
      basis: 'estimate',
      note: pd.max_run_by_cable
        ? `${pd.max_run_by_cable.value.map((r) => `${r.cable} up to ${r.max_m} m`).join('; ')} (${p.brand}). Direct homerun recommended; verify patching per ${pd.model} installation guide`
        : pd.max_run_m
          ? `Up to ${pd.max_run_m} m per datasheet`
          : undefined,
      maxFt: pd.max_run_m ? Math.floor(pd.max_run_m * 3.28084) : undefined,
    })
    link('power', ['PSU-01', 'USB-C', 'USB-C'], ['TX-01', 'POWER IN', 'USB-C'], {
      type: 'USB-C (adapter cable)',
      lengthFt: null,
      basis: 'catalog',
      supply: 'included',
      note: pd.pd_requires,
    })
    link('power', ['PSU-01', 'AC', 'AC'], tableOutlet(), { type: 'AC cord of the adapter', lengthFt: null, basis: 'estimate', supply: 'included' })
    const rx = pd.display_side
    if (rx) {
      const rxHdmi = hdmiCable(rx.hdmi_out_rate)
      link('video', ['RX-01', 'HDMI OUT', 'HDMI'], ['VB-01', 'HDMI IN', 'HDMI'], {
        type: rxHdmi.type,
        lengthFt: 6,
        basis: 'estimate',
        note: `RX: ${rx.to_bar[0]}`,
      })
      link('usb', ['RX-01', 'USB', 'USB-A'], ['VB-01', 'USB (EXTEND)', 'USB'], {
        type: 'USB 2.0',
        lengthFt: 6,
        basis: 'estimate',
        note: rx.wiring_diagram ? `Port on the bar per ${rx.wiring_diagram}` : undefined,
      })
      link('power', ['RX-01', 'POWER', 'DC'], ['REC-01', 'OUTLET', 'AC'], { type: 'Included power supply', lengthFt: null, basis: 'catalog', note: rx.power, supply: 'included' })
    } else {
      link('usb', ['RX-01', 'TO BAR', '—'], ['VB-01', 'EXTEND', '—'], {
        type: 'Per manufacturer',
        lengthFt: null,
        basis: 'not stated',
        note: 'Display-side connection to the bar is not detailed in the catalog datasheets',
      })
    }
  } else if (pd && ctl.model && pd.model.startsWith(ctl.model)) {
    // One table console that is both touch controller and laptop USB-C (e.g. Yealink CTP25)
    add({ tag: 'TP-01', title: 'Table console', maker: p.brand, model: ctl.model, zone: 'above-table' })
    const boxed = ctl.included_cables
    const laptopM = boxed?.laptop_m
    link('usb', ['LAP-01', 'USB-C', 'USB-C'], ['TP-01', 'USB-C', 'USB-C'], {
      type: laptopM ? `USB-C cable, ${laptopM} m (in the ${ctl.model} box)` : 'USB-C',
      lengthFt: laptopM ? Math.round(laptopM * 3.28084) : null,
      basis: laptopM ? 'catalog' : 'not stated',
      supply: laptopM ? 'included' : undefined,
    })
    const viaEthernet = /Cat5e|Ethernet/i.test(ctl.connection ?? '')
    const fromBar = /from the bar/i.test(ctl.connection ?? '')
    // The console's own Ethernet cable covers the run when it is long enough; otherwise buy one (task: site review)
    const linkM = boxed?.link_m
    const linkFt = linkM ? Math.floor(linkM * 3.28084) : null
    const boxedReaches = linkFt !== null && run <= linkFt
    link('network', ['TP-01', viaEthernet ? 'LAN (PoE)' : 'LINK', viaEthernet ? 'RJ45' : '—'], ['VB-01', 'TABLE CONSOLE', viaEthernet ? 'RJ45' : '—'], {
      type: !viaEthernet
        ? 'Per manufacturer'
        : boxedReaches
          ? `Ethernet cable, ${linkM} m / ${linkFt} ft (in the ${ctl.model} box)`
          : `Cat5e or better${fromBar ? ', powered from the bar' : ''}`,
      lengthFt: run,
      basis: viaEthernet ? 'catalog' : 'not stated',
      supply: boxedReaches ? 'included' : undefined,
      note: viaEthernet
        ? [
            ctl.connection,
            linkFt !== null && !boxedReaches ? `The included ${linkM} m (${linkFt} ft) cable is too short for this run: purchase Cat5e or better` : null,
            ctl.poe ? `${ctl.model} power: PoE ${ctl.poe.value}` : null,
          ]
            .filter(Boolean)
            .join('. ')
        : 'Connection method not stated in the datasheet',
    })
    if (/PD power adapter/i.test(p.power?.controller ?? '')) {
      add({ tag: 'PSU-01', title: 'USB-C PD adapter', maker: p.brand, model: `In kit ${ctl.included_in_kit ?? ''}`.trim(), zone: 'below-table' })
      link('power', ['PSU-01', 'USB-C', 'USB-C'], ['TP-01', 'POWER IN', 'USB-C'], { type: 'USB-C to C (in kit)', lengthFt: null, basis: 'catalog', supply: 'included' })
      link('power', ['PSU-01', 'AC', 'AC'], tableOutlet(), { type: 'AC cord of the adapter', lengthFt: null, basis: 'estimate', supply: 'included' })
    }
  } else if (laptopAtTable) {
    // No table accessory: the laptop cable runs to the bar
    link('usb', ['LAP-01', 'USB-C', 'USB-C'], ['VB-01', 'USB-C (DEVICE)', 'USB-C'], {
      type: 'USB-C',
      lengthFt: run,
      basis: 'estimate',
      note: 'Long USB-C runs exceed passive cable limits; plan a USB-C extender',
    })
    notes.push('No table USB-C accessory is stated for this bar, so the laptop connects at the bar.')
  }

  // Touch controller (MTR), when it is a separate device
  if (mode === 'MTR' && ctl.model && !devices.some((d) => d.model === withoutBrand(ctl.model!, p.brand))) {
    const poeCtl = Boolean(ctl.poe) || /PoE/i.test(p.power?.controller ?? '') || /PoE/i.test(ctl.connection ?? '')
    // Some controllers pair straight to a PoE port on the bar (e.g. Cisco Room Navigator), not to the building network
    const toBar = /direct to the bar/i.test(ctl.connection ?? '')
    add({
      tag: 'TP-01',
      title: 'Touch controller',
      maker: p.brand,
      model: ctl.model,
      zone: 'above-table',
      note: poeCtl ? undefined : 'Connection method not stated in the datasheet', // pairing is drawn as a dotted link (s.logical)
    })
    if (toBar) {
      link('network', ['TP-01', 'LAN (PoE)', 'RJ45'], ['VB-01', 'POE (CONTROLLER)', 'RJ45'], {
        type: 'Cat6, powered from the bar',
        lengthFt: run,
        basis: 'estimate',
        note: [ctl.connection, ctl.cable_note].filter(Boolean).join('. '),
      })
    } else if (poeCtl && ctl.poe_injector) {
      // Jonathan: draw the manufacturer's PoE injector, so the drawing shows where the controller's power comes from
      // (the table outlet) and how it reaches the company network (data cable to the switch), not just "PoE".
      const std = ctl.poe ? /802\.3a[ft]/i.exec(ctl.poe.value)?.[0] : null
      const inj = ctl.poe_injector
      add({ tag: 'INJ-01', title: 'PoE injector', maker: p.brand, model: inj.part_number ?? inj.model, zone: 'below-table' })
      link('network', ['TP-01', 'LAN (PoE)', 'RJ45'], ['INJ-01', 'POE OUT', 'RJ45'], {
        type: ctl.cable_spec ? `Cat6, AWG 23-24 (${ctl.model} minimum: ${ctl.cable_spec.value})` : 'Cat6',
        lengthFt: 10,
        basis: 'estimate',
        note: [`Data and power to the ${ctl.model}${ctl.poe ? `: PoE ${ctl.poe.value}` : ''}`, ctl.poe ? null : (p.power?.controller ?? null)].filter(Boolean).join('. '),
      })
      link('network', ['INJ-01', 'DATA IN', 'RJ45'], ['NET-01', 'FLOOR BOX JACK', 'RJ45'], {
        type: 'Cat6',
        lengthFt: run,
        basis: 'estimate',
        note: [
          `Data only: puts the ${ctl.model} on the company network (DHCP address, internet for the manufacturer's cloud management and Teams)`,
          ctl.pairing ? `${ctl.pairing.value} as VB-01` : null,
          `A PoE${std ? ` ${std}` : ''} data port can power the ${ctl.model} instead: then cable it straight to the jack and skip the injector`,
        ]
          .filter(Boolean)
          .join('. '),
        supply: 'IT',
      })
      link('power', ['INJ-01', 'POWER', 'AC'], tableOutlet(), {
        type: 'Injector power cord (in the plug set)',
        lengthFt: null,
        basis: 'catalog',
        supply: 'included',
        note: inj.model,
      })
      tableDataDrop = true
    } else if (poeCtl) {
      // A PoE controller with no manufacturer injector on record: name what the switch must supply
      const net = devices.find((d) => d.tag === 'NET-01')!
      const std = ctl.poe ? /802\.3a[ft]/i.exec(ctl.poe.value)?.[0] : null
      net.model = `Jacks to company LAN · PoE${std ? ` ${std}` : ''}`
      link('network', ['TP-01', 'LAN (PoE)', 'RJ45'], ['NET-01', 'FLOOR BOX JACK (PoE)', 'RJ45'], {
        type: ctl.cable_spec ? `Cat6, AWG 23-24 (${ctl.model} minimum: ${ctl.cable_spec.value})` : /Cat5e/i.test(ctl.connection ?? '') ? 'Cat5e (min.)' : 'Cat6',
        lengthFt: run,
        basis: 'estimate',
        note:
          [
            ctl.poe ? `PoE ${ctl.poe.value}` : (p.power?.controller ?? ctl.connection),
            ctl.pairing ? `${ctl.pairing.value} as VB-01` : null,
          ]
            .filter(Boolean)
            .join('. ') || undefined,
        supply: 'IT',
      })
      tableDataDrop = true
    }
  }

  // Extra microphones
  const podSpec = p.companions.mic_pods
  const hub = podSpec.hub
  const hubTags: string[] = []
  if (hub && r.micPods.chosen > 0) {
    // Pods plug into hubs under the table; each hub uses its captive cable to reach the bar or the previous hub.
    const hubs = hubsNeeded(r.micPods.chosen, hub.inputs)
    for (let h = 1; h <= hubs; h++) {
      const tag = `HUB-0${h}`
      hubTags.push(tag)
      add({ tag, title: 'Mic pod hub', maker: p.brand, model: hub.model, zone: 'below-table' })
    }
    const ext = micExtension(podSpec, run)
    hubTags.forEach((tag, h) => {
      const toBar = h === 0
      const captive = `Hub captive 12-pin cable${hub.cable_ft ? ` (${hub.cable_ft} ft)` : ''}`
      let type = captive
      let note: string | undefined
      if (toBar && ext.extensions > 0 && podSpec.extension) {
        type = `${captive} + ${ext.extensions} × ${podSpec.extension.model} (${podSpec.extension.part_number}, ${podSpec.extension.length_ft} ft)`
        note = `Run ≈ ${run} ft; extension fits standard 19 mm conduit`
      } else if (toBar && ext.tooLong) {
        note = podSpec.cat_coupler
          ? `Run ≈ ${run} ft exceeds the extension limit: use ${podSpec.cat_coupler.model} (${podSpec.cat_coupler.part_number}) with ${podSpec.cat_coupler.cable}, max ${podSpec.cat_coupler.max_run_ft} ft`
          : `Run ≈ ${run} ft is longer than the captive cable and no extension is listed`
      }
      const captiveFt = hub.cable_ft ?? podSpec.cable_ft ?? 0
      const extLimit = podSpec.extension ? captiveFt + podSpec.extension.max_count * podSpec.extension.length_ft : undefined
      link('audio', [tag, 'OUT', '12-PIN'], toBar ? ['VB-01', 'MIC POD IN', '12-PIN'] : [hubTags[h - 1], `IN ${hub.inputs}`, '12-PIN'], {
        type,
        lengthFt: toBar ? run : hub.cable_ft ?? null,
        basis: toBar ? 'estimate' : 'catalog',
        note,
        maxFt: toBar ? extLimit : undefined,
        supply: 'included',
      })
    })
  }
  // Can each pod's captive cable reach the hub? Checked for a single hub, which covers every Logitech pod limit today.
  const podRuns = hubTags.length === 1 ? podToHubRuns(r.coverage.podPositionsFt) : []
  const isTight = (i: number) => podSpec.cable_ft != null && podRuns[i - 1] > podSpec.cable_ft
  for (let i = 1; i <= r.micPods.chosen; i++) {
    add({ tag: `MIC-0${i}`, title: 'Table microphone', maker: p.brand, model: r.micPods.model ?? 'Expansion mic', zone: 'above-table' })
    const pos = r.coverage.podPositionsFt[i - 1] ?? plan.table.frontGapFt
    if (hub) {
      // One hub: every input takes a pod. Several hubs: the last input of each chains to the next hub.
      const single = hubTags.length === 1
      const h = single ? 0 : Math.min(Math.floor((i - 1) / (hub.inputs - 1)), hubTags.length - 1)
      const input = single ? i : ((i - 1) % (hub.inputs - 1)) + 1
      link('audio', [`MIC-0${i}`, 'MIC', '12-PIN'], [hubTags[h], `IN ${input}`, '12-PIN'], {
        type: `Pod captive 12-pin cable${podSpec.cable_ft ? ` (${podSpec.cable_ft} ft)` : ''}`,
        lengthFt: podSpec.cable_ft ?? null,
        basis: 'catalog',
        note: isTight(i)
          ? `TIGHT: run ≈ ${podRuns[i - 1].toFixed(1)} ft, cable is ${podSpec.cable_ft} ft. See general notes`
          : podSpec.topology,
        supply: 'included',
      })
    } else if (podSpec.connection) {
      // Daisy chain over shielded Cat cable (e.g. Rally Mic Pod 2 from the bar's Logitech Link port):
      // the bar feeds the first pod through the cable path; each pod's OUT feeds the next pod's IN.
      const cn = podSpec.connection
      const M_TO_FT = 3.28084
      const first = i === 1
      const prevPos = r.coverage.podPositionsFt[i - 2] ?? 0
      const beyondChain = cn.chain_max != null && i > cn.chain_max
      const limitM = first ? cn.host_max_m : cn.between_pods_max_m
      link(
        'audio',
        first ? ['VB-01', cn.bar_port.toUpperCase(), 'RJ45'] : [`MIC-0${i - 1}`, 'OUT', 'RJ45'],
        [`MIC-0${i}`, 'IN', 'RJ45'],
        {
          type: cn.cable,
          lengthFt: first ? Math.ceil(run + pos) : Math.ceil(Math.abs(pos - prevPos) + POD_DROP_ALLOWANCE_FT * 2),
          basis: 'estimate',
          maxFt: limitM != null ? Math.floor(limitM * M_TO_FT) : undefined,
          note: [
            limitM == null
              ? (cn.notes ?? 'Maximum length not published')
              : first
                ? `Bar to first pod: Cat6 shielded up to ${cn.host_max_m} m${cn.host_max_cat5e_m ? `, Cat5e shielded up to ${cn.host_max_cat5e_m} m` : ''}`
                : `Pod to pod: up to ${cn.between_pods_max_m} m`,
            beyondChain ? `${p.brand} lists daisy chains of up to ${cn.chain_max} pods; how pod ${i} connects is not stated: confirm with ${p.brand}` : null,
          ]
            .filter(Boolean)
            .join('. '),
        },
      )
    } else {
      link('audio', [`MIC-0${i}`, 'MIC', '—'], ['VB-01', 'MIC IN', '—'], {
        type: 'Manufacturer mic cable',
        lengthFt: Math.ceil(pos + 10),
        basis: 'estimate',
        note: 'Topology (daisy-chain or home-run) not stated by the manufacturer',
      })
    }
  }

  const tightPods = podRuns.map((_, k) => k + 1).filter(isTight)
  if (tightPods.length) {
    notes.push(
      `${tightPods.map((i) => `MIC-0${i}`).join(' and ')}: the pod cable may not reach the hub (estimate: hub under the middle of the pods, plus ${POD_DROP_ALLOWANCE_FT} ft for the table drop and slack). Measure on site; if short, move the outer pods closer to the hub.`,
    )
  }

  // Cables that leave the table for the display wall or the building. The table receptacle (REC-02) is under
  // the table, so its power cords stay local.
  const crossing = cables.filter((c) => {
    if (c.to.tag === 'REC-02') return false
    const za = devices.find((d) => d.tag === c.from.tag)!.zone
    const zb = devices.find((d) => d.tag === c.to.tag)!.zone
    const atTable = (z: string) => z === 'above-table' || z === 'below-table'
    return atTable(za) !== atTable(zb) // one end at the table, the other away from it (either direction)
  })
  const ids = (list: Cable[]) => list.map((c) => c.id).join(', ')
  // Line voltage never shares the low-voltage conduit. Nothing generates that today; if a change ever does, say so.
  const acInPath = crossing.filter((c) => c.signal === 'power' && [c.from.port, c.to.port].some((port) => /\bAC\b|OUTLET/.test(port)))
  if (acInPath.length) {
    notes.push(`CHECK: ${ids(acInPath)} is line voltage and must not share the low-voltage conduit. Run it in a separate raceway per local code.`)
  }
  if (tableReceptacle) {
    notes.push('Power to the table receptacle (REC-02) by the electrical contractor, in a separate raceway per local code.')
  }

  // Network (task D5): what IT needs beyond the port itself
  notes.push(
    `Network: DHCP (or a reserved address) and outbound internet access for the bar's cloud services. Ports and domains: ${
      p.network_requirements ? `${p.network_requirements.title}, ${p.network_requirements.url}` : `see ${p.brand}'s network requirements`
    }.`,
  )

  // Infrastructure by others, derived from the cables: what each trade installs, and where.
  const wallPlugs = cables.filter((c) => c.to.tag === 'REC-01')
  const boxAff = Math.round(wallBoxAffIn(display.heightIn, bottom.affIn))
  const requirements: Requirement[] = [
    {
      location: 'Display wall',
      item: 'Recessed 2-gang power/data box behind the display',
      qty: 1,
      detail: `Recessed so the display mounts flush. Centred on the display group, ℄ ${boxAff}" AFF (AV-201). Holds the receptacle and the data port.`,
      trade: 'Electrical',
    },
    {
      location: 'Display wall',
      item: 'Duplex receptacle, in the 2-gang box',
      qty: Math.ceil(wallPlugs.length / 2),
      detail: `${wallPlugs.length} plug(s): ${ids(wallPlugs)}`,
      trade: 'Electrical',
    },
    {
      location: 'Display wall',
      item: poe ? 'Data port, PoE++ (Class 6)' : 'Data port',
      qty: 1,
      detail: poe ? `Powers the video bar: ${p.power?.bar}` : 'Video bar LAN, home run to the network closet',
      trade: 'IT / network',
    },
    {
      location: 'Display wall',
      item: 'Conduit from the 2-gang box to above the ceiling',
      qty: 1,
      detail: 'For the data cable to the closet. Size per cable fill; pull string.',
      trade: 'Electrical',
    },
    {
      location: 'Display wall',
      item: 'In-wall backing for the display mount',
      qty: displays,
      detail: `Sized for ${display.sizeIn}" display(s); weight per the display and mount datasheets`,
      trade: 'General contractor',
    },
  ]
  if (crossing.length || tableReceptacle || tableDataDrop) {
    const parts = [
      tableReceptacle ? 'power (1 duplex receptacle)' : null,
      tableDataDrop ? (devices.some((d) => d.tag === 'INJ-01') ? 'data (1 port)' : 'data (1 PoE port)') : null,
      crossing.length ? `AV pass-through for ${ids(crossing)}` : null,
    ].filter(Boolean)
    requirements.push({
      location: 'Table',
      item: 'Floor box under the table connection',
      qty: 1,
      detail: `Compartments: ${parts.join('; ')}. Keep power and low voltage apart. Position on AV-202.`,
      trade: 'Electrical',
    })
    if (tableReceptacle) {
      requirements.push({ location: 'Table', item: 'Duplex receptacle, in the floor box', qty: 1, detail: 'Table power adapter (PSU-01)', trade: 'Electrical' })
    }
    if (tableDataDrop) {
      const injected = devices.some((d) => d.tag === 'INJ-01')
      requirements.push({
        location: 'Table',
        item: injected ? 'Data port, in the floor box' : 'Data port (PoE), in the floor box',
        qty: 1,
        detail: injected
          ? `Company network for the ${ctl.model}, through the PoE injector (INJ-01); no PoE needed at this port`
          : `${ctl.model}: ${p.power?.controller ?? ctl.connection ?? 'PoE'}`,
        trade: 'IT / network',
      })
    }
    requirements.push({
      location: 'Table',
      item: 'Cable pass-through in the table base',
      qty: 1,
      detail: 'From the table connection down to the floor box, with a grommet or cubby at the top',
      trade: 'Furniture',
    })
  }
  if (crossing.length) {
    const [, inFloor, upWall] = routes[0].segments
    requirements.push({
      location: 'Between table and wall',
      item: 'Conduit, floor box to the 2-gang box',
      qty: 1,
      detail: `≈ ${Math.ceil(inFloor.ft + upWall.ft)} ft (${inFloor.ft} ft in the floor, ${upWall.ft} ft up the wall); carries ${ids(crossing)}. Size per cable fill; pull string. Other routes on AV-202.`,
      trade: 'Electrical',
    })
  }

  const displayCenterAffIn = bottom.affIn + display.heightIn / 2
  return {
    title: `${plan.tier.label} room, ${plan.seats.value} seats, ${mode}, ${displays} display${displays > 1 ? 's' : ''}`,
    devices,
    cables,
    requirements,
    network: networkSummary(devices, cables, p),
    logical:
      ctl.pairing && devices.some((d) => d.tag === 'TP-01') && reachesLan(cables, 'TP-01')
        ? [{ from: 'TP-01', to: 'VB-01', label: 'PAIRING ONLY, NO CABLE · OVER THE COMPANY LAN · SAME IP SUBNET', source: ctl.pairing.source }]
        : [],
    display,
    elevation: {
      ...ELEVATION,
      displayBottomAffIn: bottom.affIn,
      barHeightIn: p.dimensions?.height_in ?? null,
      clearanceNote: bottom.note,
      displayCenterAffIn,
      displayTopAffIn: bottom.affIn + display.heightIn,
      boxAffIn: displayCenterAffIn,
    },
    tableRunFt: run,
    routes: routes.map((rt) => ({
      ...rt,
      overLimit: crossing
        .filter((c) => c.maxFt !== undefined && rt.lengthFt > c.maxFt)
        .map((c) => ({
          id: c.id,
          maxFt: c.maxFt!,
          fix: c.signal === 'audio' && podSpec.cat_coupler ? `${podSpec.cat_coupler.model}, up to ${podSpec.cat_coupler.max_run_ft} ft` : undefined,
        })),
    })),
    pathCables: crossing.map((c) => c.id),
    notes,
  }
}

/**
 * The part of the schematic that goes through the cable path: the cables between the table and the display wall,
 * plus one hop from the devices at their ends (e.g. laptop → Extend TX, Extend RX → bar). The bar and the building
 * connections (network, receptacles) are end points only, so the detail doesn't pull in the whole room.
 */
export function pathConnection(s: Schematic): Pick<Schematic, 'devices' | 'cables'> {
  const endOnly = (tag: string) => tag === 'VB-01' || tag === 'NET-01' || tag.startsWith('REC-') || tag.startsWith('MON-')
  const path = s.cables.filter((c) => s.pathCables.includes(c.id))
  const ends = new Set(path.flatMap((c) => [c.from.tag, c.to.tag]))
  const hubs = [...ends].filter((t) => !endOnly(t))
  const cables = s.cables.filter((c) => s.pathCables.includes(c.id) || hubs.includes(c.from.tag) || hubs.includes(c.to.tag))
  const tags = new Set(cables.flatMap((c) => [c.from.tag, c.to.tag]))
  // Each device keeps only the ports used in this detail
  const devices = s.devices
    .filter((d) => tags.has(d.tag))
    .map((d) => ({
      ...d,
      ports: d.ports.filter((p) => cables.some((c) => (c.from.tag === d.tag && c.from.port === p.label) || (c.to.tag === d.tag && c.to.port === p.label))),
    }))
  return { devices, cables }
}

/** True when a device reaches the building network (NET-01), directly or through a PoE injector. */
function reachesLan(cables: Cable[], tag: string): boolean {
  const next = cables.filter((c) => c.signal === 'network' && c.from.tag === tag).map((c) => c.to.tag)
  return next.includes('NET-01') || (next.includes('INJ-01') && cables.some((c) => c.from.tag === 'INJ-01' && c.to.tag === 'NET-01'))
}

/** Every device cabled to the building network (NET-01), with what IT must provide for it. */
export function networkSummary(devices: Device[], cables: Cable[], p: Product): NetworkSummary {
  const endpoints = cables
    .filter((c) => c.signal === 'network' && c.to.tag === 'NET-01')
    .map((c): NetworkEndpoint => {
      // Through a PoE injector, the endpoint IT sees is the device behind it, powered by the injector
      if (c.from.tag === 'INJ-01') {
        const d = devices.find((x) => x.tag === 'TP-01')!
        return {
          tag: d.tag,
          device: `${d.maker} ${d.model} (through PoE injector INJ-01)`,
          location: ZONE_LABEL[d.zone],
          port: 'LAN (PoE)',
          cableId: c.id,
          cable: c.type,
          poe: 'From the PoE injector at the table; the data port needs no PoE',
        }
      }
      const d = devices.find((x) => x.tag === c.from.tag)!
      return {
        tag: d.tag,
        device: `${d.maker} ${d.model}`,
        location: ZONE_LABEL[d.zone],
        port: c.from.port,
        cableId: c.id,
        cable: c.type,
        poe: /PoE/i.test(c.from.port)
          ? d.tag === 'TP-01' && p.companions.controller.poe
            ? p.companions.controller.poe.value
            : 'Yes, from the data port (class: see the data drops below)'
          : null,
      }
    })
  const pairing = endpoints.some((e) => e.tag === 'TP-01') ? (p.companions.controller.pairing ?? null) : null
  return {
    endpoints,
    firewall: p.network_requirements ? { title: p.network_requirements.title, url: p.network_requirements.url } : null,
    brand: p.brand,
    pairing: pairing ? { text: `${p.companions.controller.model} ${pairing.value.charAt(0).toLowerCase()}${pairing.value.slice(1)}`, source: pairing.source } : null,
  }
}
