// AV schematic model for one setup: devices, ports, cables, power and data needs, display elevation.
// Pure logic. Mirrors integrator drawing conventions: device tags (VB-01), cable IDs by signal (V101, N101, P101),
// zones (above table, below table, display wall). Anything a datasheet doesn't state is marked "not stated".
import type { Product } from '../catalog/types'
import { tableRunFt } from './bom'
import { sizeDisplay, type DisplayPlan } from './display'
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
}
export interface Requirement {
  location: 'Display wall' | 'Table' | 'Between table and wall'
  item: string
  qty: number
  detail: string
}

/** Mounting heights in inches above finished floor (AFF). Reference defaults, adjust to site. */
export const ELEVATION = {
  lensAffIn: 48, // camera lens centre
  displayBottomAffIn: 51, // bottom edge of the display, just above the bar
  ceilingAffIn: 108, // 9'-0" ceiling
  source: 'Reference defaults from a typical corporate integrator elevation; confirm on site.',
}

export interface Elevation {
  lensAffIn: number
  displayBottomAffIn: number
  displayCenterAffIn: number
  displayTopAffIn: number
  boxAffIn: number
  ceilingAffIn: number
  source: string
}

export interface Schematic {
  title: string
  devices: Device[]
  cables: Cable[]
  requirements: Requirement[]
  display: DisplayPlan
  elevation: Elevation
  /** Distance from the table connection point to the display wall, routing included. */
  tableRunFt: number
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

/** Hubs needed for a number of pods; when hubs chain, one input on each is used by the next hub. */
export function hubsNeeded(pods: number, inputs: number): number {
  if (pods <= 0) return 0
  return pods <= inputs ? 1 : Math.ceil((pods - 1) / (inputs - 1))
}

export function buildSchematic(r: Recommendation, plan: RoomPlan, mode: Mode, displays: 1 | 2): Schematic {
  const p = r.product
  const devices: Device[] = []
  const cables: Cable[] = []
  const counters: Record<string, number> = {}
  const notes: string[] = []
  const run = tableRunFt(plan)

  const add = (d: Omit<Device, 'ports'>) => {
    const dev = { ...d, ports: [] as Port[] }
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

  // Devices on the display wall
  const poe = /PoE/i.test(p.power?.bar ?? '')
  add({ tag: 'VB-01', title: 'Video bar', maker: p.brand, model: p.model, zone: 'display-wall' })
  for (let i = 1; i <= displays; i++) {
    add({ tag: `MON-0${i}`, title: `${display.sizeIn}" display`, maker: 'Any brand', model: 'Commercial 4K display', zone: 'display-wall' })
  }
  add({ tag: 'REC-01', title: 'Duplex receptacle', maker: 'Electrical', model: 'Behind display', zone: 'by-others', byOthers: true })
  add({ tag: 'NET-01', title: 'Network switch', maker: 'Owner IT', model: 'Building LAN', zone: 'by-others', byOthers: true })

  // Video
  for (let i = 1; i <= displays; i++) {
    link('video', ['VB-01', `HDMI OUT ${i}`, 'HDMI'], [`MON-0${i}`, 'HDMI IN', 'HDMI'], {
      type: 'HDMI, high speed',
      lengthFt: 6,
      basis: 'estimate',
    })
  }

  // Bar network and power
  link('network', ['VB-01', poe ? 'LAN (PoE++)' : 'LAN', 'RJ45'], ['NET-01', 'PORT', 'RJ45'], {
    type: 'Cat6',
    lengthFt: null,
    basis: 'not stated',
    note: poe ? `Bar is powered over the network: ${p.power?.bar}` : 'Run length to the network closet set by site',
  })
  if (!poe) {
    link('power', ['VB-01', 'POWER', 'DC'], ['REC-01', 'OUTLET', 'AC'], {
      type: 'Manufacturer power supply',
      lengthFt: null,
      basis: 'catalog',
      note: p.power?.bar ?? undefined,
    })
  }
  for (let i = 1; i <= displays; i++) {
    link('power', [`MON-0${i}`, 'POWER', 'AC'], ['REC-01', 'OUTLET', 'AC'], { type: 'AC power cord', lengthFt: 6, basis: 'estimate' })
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
    link('usb', ['LAP-01', 'USB-C', 'USB-C'], ['TX-01', 'LAPTOP', 'USB-C'], {
      type: 'USB-C (table cable)',
      lengthFt: null,
      basis: 'not stated',
      note: pd.laptop_requires ? `Laptop needs ${pd.laptop_requires}` : undefined,
    })
    link('network', ['TX-01', 'LINK', 'RJ45'], ['RX-01', 'LINK', 'RJ45'], {
      type: pd.max_run_requires ?? 'Cat6a',
      lengthFt: run,
      basis: 'estimate',
      note: pd.max_run_m ? `Up to ${pd.max_run_m} m per datasheet` : undefined,
    })
    link('power', ['PSU-01', 'USB-C', 'USB-C'], ['TX-01', 'POWER IN', 'USB-C'], {
      type: 'USB-C (adapter cable)',
      lengthFt: null,
      basis: 'catalog',
      note: pd.pd_requires,
    })
    link('power', ['PSU-01', 'AC', 'AC'], tableOutlet(), { type: 'AC', lengthFt: null, basis: 'estimate' })
    const rx = pd.display_side
    if (rx) {
      link('video', ['RX-01', 'HDMI OUT', 'HDMI'], ['VB-01', 'HDMI IN', 'HDMI'], {
        type: 'HDMI, high speed',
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
      link('power', ['RX-01', 'POWER', 'DC'], ['REC-01', 'OUTLET', 'AC'], { type: 'Included power supply', lengthFt: null, basis: 'catalog', note: rx.power })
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
    link('usb', ['LAP-01', 'USB-C', 'USB-C'], ['TP-01', 'USB-C', 'USB-C'], { type: 'USB-C', lengthFt: null, basis: 'not stated' })
    const viaCat5e = /Cat5e/i.test(ctl.connection ?? '')
    link('network', ['TP-01', 'LINK', viaCat5e ? 'RJ45' : '—'], ['VB-01', 'TABLE CONSOLE', viaCat5e ? 'RJ45' : '—'], {
      type: viaCat5e ? 'Cat5e (min.), powered from the bar' : 'Per manufacturer',
      lengthFt: run,
      basis: viaCat5e ? 'catalog' : 'not stated',
      note: viaCat5e ? (ctl.connection ?? undefined) : 'Connection method not stated in the datasheet',
    })
    if (/PD power adapter/i.test(p.power?.controller ?? '')) {
      add({ tag: 'PSU-01', title: 'USB-C PD adapter', maker: p.brand, model: `In kit ${ctl.included_in_kit ?? ''}`.trim(), zone: 'below-table' })
      link('power', ['PSU-01', 'USB-C', 'USB-C'], ['TP-01', 'POWER IN', 'USB-C'], { type: 'USB-C to C (in kit)', lengthFt: null, basis: 'catalog' })
      link('power', ['PSU-01', 'AC', 'AC'], tableOutlet(), { type: 'AC', lengthFt: null, basis: 'estimate' })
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
  if (mode === 'MTR' && ctl.model && !devices.some((d) => d.model === ctl.model)) {
    const poeCtl = /PoE/i.test(p.power?.controller ?? '') || /PoE/i.test(ctl.connection ?? '')
    add({
      tag: 'TP-01',
      title: 'Touch controller',
      maker: p.brand,
      model: ctl.model,
      zone: 'above-table',
      note: poeCtl ? undefined : 'Connection method not stated in the datasheet',
    })
    if (poeCtl) {
      link('network', ['TP-01', 'LAN (PoE)', 'RJ45'], ['NET-01', 'PORT (PoE)', 'RJ45'], {
        type: /Cat5e/i.test(ctl.connection ?? '') ? 'Cat5e (min.)' : 'Cat6',
        lengthFt: run,
        basis: 'estimate',
        note: ctl.connection ?? p.power?.controller ?? undefined,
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
      link('audio', [tag, 'OUT', '12-PIN'], toBar ? ['VB-01', 'MIC POD IN', '12-PIN'] : [hubTags[h - 1], `IN ${hub.inputs}`, '12-PIN'], {
        type,
        lengthFt: toBar ? run : hub.cable_ft ?? null,
        basis: toBar ? 'estimate' : 'catalog',
        note,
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
      })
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

  // Power and data requirements, derived from the cables
  const wallOutlets = cables.filter((c) => c.to.tag === 'REC-01').length
  const requirements: Requirement[] = [
    { location: 'Display wall', item: 'Duplex receptacle', qty: Math.ceil(wallOutlets / 2), detail: `${wallOutlets} plug(s) behind the display(s)` },
    { location: 'Display wall', item: 'Data port', qty: 1, detail: poe ? 'PoE++ Class 6 for the bar' : 'Video bar LAN' },
    {
      location: 'Display wall',
      item: 'In-wall backing for display mount',
      qty: displays,
      detail: `Sized for ${display.sizeIn}" display(s); mount weight per display and mount datasheets`,
    },
  ]
  if (tableReceptacle) requirements.push({ location: 'Table', item: 'Receptacle (floor box or poke-thru)', qty: 1, detail: 'Table power adapter' })
  if (tableDataDrop) requirements.push({ location: 'Table', item: 'Data port (PoE)', qty: 1, detail: `${ctl.model}: ${p.power?.controller}` })
  const crossing = cables.filter((c) => {
    const za = devices.find((d) => d.tag === c.from.tag)!.zone
    const zb = devices.find((d) => d.tag === c.to.tag)!.zone
    return za !== zb && (za === 'above-table' || za === 'below-table') && zb !== 'above-table' && zb !== 'below-table'
  })
  if (crossing.length) {
    requirements.push({
      location: 'Between table and wall',
      item: 'Conduit or floor raceway',
      qty: 1,
      detail: `≈ ${run} ft; carries ${crossing.map((c) => c.id).join(', ')}`,
    })
  }

  const displayCenterAffIn = ELEVATION.displayBottomAffIn + display.heightIn / 2
  return {
    title: `${plan.tier.label} room, ${plan.seats.value} seats, ${mode}, ${displays} display${displays > 1 ? 's' : ''}`,
    devices,
    cables,
    requirements,
    display,
    elevation: {
      ...ELEVATION,
      displayCenterAffIn,
      displayTopAffIn: ELEVATION.displayBottomAffIn + display.heightIn,
      boxAffIn: displayCenterAffIn,
    },
    tableRunFt: run,
    notes,
  }
}
