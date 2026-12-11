// Bill of materials for one setup (spec §14). Pure logic.
// Catalog items come from manufacturer data; cable lengths and display sizes are labelled estimates.
import { sizeDisplay } from './display'
import { hubsNeeded, micExtension } from './schematic'
import type { Mode, RoomPlan } from './layout'
import { farthestSeatFt, type Recommendation } from './recommend'

export interface BomLine {
  category: 'Video bar' | 'Display' | 'Microphones' | 'Control' | 'Table connectivity' | 'Cabling' | 'Network & power'
  item: string
  qty: number
  purpose: string
  basis: 'catalog' | 'estimate' | 'note'
}

/** Routing allowance for a table-to-display-wall run: down through the table, along the floor, up the wall. */
export const ROUTING_ALLOWANCE_FT = 10

/** Cable run from the table connection (a quarter of the way down the table) to the display wall. */
export function tableRunFt(plan: RoomPlan): number {
  return Math.ceil(plan.table.frontGapFt + plan.table.lengthFt * 0.25 + ROUTING_ALLOWANCE_FT)
}

export function buildBom(r: Recommendation, plan: RoomPlan, mode: Mode, displays: 1 | 2): BomLine[] {
  const p = r.product
  const lines: BomLine[] = []
  const run = tableRunFt(plan)

  lines.push({ category: 'Video bar', item: `${p.brand} ${p.model}`, qty: 1, purpose: 'Camera, microphones and speakers', basis: 'catalog' })
  lines.push({
    category: 'Display',
    item: `${sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value).sizeIn}" commercial 4K display (any brand)`,
    qty: displays,
    purpose: displays === 2 ? 'Far-end people and content side by side' : 'Far-end people and content',
    basis: 'estimate',
  })

  if (r.micPods.chosen > 0) {
    lines.push({
      category: 'Microphones',
      item: r.micPods.model ?? 'Expansion microphone',
      qty: r.micPods.chosen,
      purpose: 'Pick up voices at the far end of the table',
      basis: 'catalog',
    })
  }

  const hub = p.companions.mic_pods.hub
  if (hub && r.micPods.chosen > 0) {
    lines.push({
      category: 'Microphones',
      item: `${hub.model}${hub.part_number ? ` (${hub.part_number})` : ''}`,
      qty: hubsNeeded(r.micPods.chosen, hub.inputs),
      purpose: 'Under-table hub: pods daisy-chain through it to the bar',
      basis: 'catalog',
    })
    const ext = micExtension(p.companions.mic_pods, run)
    const spec = p.companions.mic_pods
    if (ext.extensions > 0 && spec.extension) {
      lines.push({
        category: 'Cabling',
        item: `${spec.extension.model} (${spec.extension.part_number}), ${spec.extension.length_ft} ft`,
        qty: ext.extensions,
        purpose: `Hub to bar: run ≈ ${run} ft is longer than the hub's captive cable`,
        basis: 'catalog',
      })
    } else if (ext.tooLong && spec.cat_coupler) {
      lines.push({
        category: 'Cabling',
        item: `${spec.cat_coupler.model} (${spec.cat_coupler.part_number}) + ${spec.cat_coupler.cable}`,
        qty: 1,
        purpose: `Hub to bar: run ≈ ${run} ft exceeds the extension cable limit`,
        basis: 'catalog',
      })
    }
  }

  for (const a of r.addOns) {
    if (a.item.includes(' × ')) continue // mic pods, listed above
    const isController = mode === 'MTR' && a.item === p.companions.controller.model
    lines.push({
      category: isController ? 'Control' : 'Table connectivity',
      item: a.item,
      qty: 1,
      purpose: a.why,
      basis: 'catalog',
    })
  }
  if (mode === 'MTR' && p.companions.controller.included && p.companions.controller.model) {
    lines.push({ category: 'Control', item: `${p.companions.controller.model} (included with bar)`, qty: 0, purpose: 'Touch controller', basis: 'note' })
  }

  // Cabling (estimates)
  lines.push({ category: 'Cabling', item: 'HDMI cable, bar to display (~6 ft)', qty: displays, purpose: 'Video to each display', basis: 'estimate' })
  const tableOption = p.companions.table_connectivity.options.find((o) => o.usb_pd === true)
  if (tableOption?.model === 'Logitech Extend') {
    lines.push({ category: 'Cabling', item: `Cat6a cable, table to display wall (~${run} ft)`, qty: 1, purpose: 'Extend table box to display box', basis: 'estimate' })
  } else if (tableOption) {
    lines.push({ category: 'Cabling', item: `Cat6 cable, table to bar (~${run} ft)`, qty: 1, purpose: `Connects ${tableOption.model} to the bar`, basis: 'estimate' })
  } else if (mode === 'BYOD') {
    lines.push({
      category: 'Cabling',
      item: `USB-C path, table to bar (~${run} ft)`,
      qty: 1,
      purpose: 'Laptop to bar; check USB-C length limits, an extender may be needed',
      basis: 'estimate',
    })
  }

  // Network & power
  lines.push({ category: 'Network & power', item: 'Network drop at display wall', qty: 1, purpose: 'Bar to the network', basis: 'note' })
  if (mode === 'MTR' && p.companions.controller.model && !tableOption?.model.startsWith(p.companions.controller.model)) {
    lines.push({ category: 'Network & power', item: 'PoE network drop at the table', qty: 1, purpose: 'Powers the touch controller', basis: 'note' })
  }
  lines.push({
    category: 'Network & power',
    item: 'Power outlets behind the display(s)',
    qty: displays + 1,
    purpose: 'Displays and video bar',
    basis: 'note',
  })
  return lines
}

const csvCell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const BOM_DISCLAIMER = 'Planning estimate. Verify with a certified AV integrator before purchase.'

export function bomToCsv(lines: BomLine[], title: string): string {
  const rows: (string | number)[][] = [
    [title],
    [BOM_DISCLAIMER],
    [],
    ['Category', 'Item', 'Qty', 'Purpose', 'Basis'],
    ...lines.map((l) => [l.category, l.item, l.qty, l.purpose, l.basis]),
  ]
  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n'
}
