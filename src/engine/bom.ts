// Bill of materials for one setup (spec §14). Pure logic.
// Built from the schematic, so the parts list, the cable schedule and the infrastructure schedule always agree.
// Catalog items come from manufacturer data; cable lengths and display sizes are labelled estimates.
import { cableRoutes } from './cablePath'
import { displayBottomFor, sizeDisplay, wallBoxAffIn, type BarSize } from './display'
import { type Mode, type RoomPlan } from './layout'
import { farthestSeatFt, type Recommendation } from './recommend'
import { buildSchematic, hubsNeeded, micExtension, type Cable } from './schematic'

/** Who buys or installs it. AV-furnished parts come first, then what ships in the box, then the other trades. */
export type BomSection = 'AV equipment' | 'Cabling' | 'Included with equipment' | 'By others'
export const BOM_SECTIONS: BomSection[] = ['AV equipment', 'Cabling', 'Included with equipment', 'By others']

export interface BomLine {
  section: BomSection
  category: string
  item: string
  partNumber?: string
  qty: number
  /** Device tags or cable IDs on the drawing set, so each line can be found on the sheets. */
  refs?: string
  purpose: string
  suppliedBy: string
  basis: 'catalog' | 'estimate' | 'note' | 'not stated'
}

/**
 * Cable run from the table connection to the box behind the display, along the default route (floor box).
 * See cablePath.ts for the segments and allowances.
 */
export function tableRunFt(plan: RoomPlan, displays: 1 | 2, bar?: BarSize): number {
  const display = sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value)
  return cableRoutes(plan, wallBoxAffIn(display.heightIn, displayBottomFor(bar).affIn))[0].lengthFt
}

const AV = 'AV contractor'

export function buildBom(r: Recommendation, plan: RoomPlan, mode: Mode, displays: 1 | 2): BomLine[] {
  const s = buildSchematic(r, plan, mode, displays)
  const p = r.product
  const lines: BomLine[] = []
  const run = s.tableRunFt
  const tags = (prefix: string) =>
    s.devices
      .filter((d) => d.tag.startsWith(prefix))
      .map((d) => d.tag)
      .join(', ') || undefined
  const equip = (l: Omit<BomLine, 'section' | 'suppliedBy'>) => lines.push({ section: 'AV equipment', suppliedBy: AV, ...l })

  // Equipment
  // A bundle is one line with its part number; the devices it contains follow under 'Included with equipment'
  const bundle = p.bundle
  if (bundle) {
    equip({
      category: 'Video bar',
      item: `${p.brand} ${bundle.name}`,
      partNumber: bundle.part_number ?? undefined,
      qty: 1,
      refs: mode === 'MTR' ? 'VB-01, TP-01' : 'VB-01',
      purpose: `Bundle: ${bundle.contains.join(' and ')}${bundle.part_note ? ` (${bundle.part_note})` : ''}`,
      basis: 'catalog',
    })
    lines.push({
      section: 'Included with equipment',
      category: 'Video bar',
      item: `${p.brand} ${p.model}`,
      qty: 1,
      refs: 'VB-01',
      purpose: `Camera, microphones and speakers (in the ${bundle.name} bundle)`,
      suppliedBy: 'Included',
      basis: 'catalog',
    })
  } else {
    equip({ category: 'Video bar', item: `${p.brand} ${p.model}`, qty: 1, refs: 'VB-01', purpose: 'Camera, microphones and speakers', basis: 'catalog' })
  }
  equip({
    category: 'Display',
    item: `${s.display.sizeIn}" commercial 4K display (any brand)`,
    qty: displays,
    refs: tags('MON-'),
    purpose: displays === 2 ? 'Far-end people and content side by side' : 'Far-end people and content',
    basis: 'estimate',
  })
  equip({
    category: 'Mounting',
    item: `Display wall mount for ${s.display.sizeIn}" (any brand)`,
    qty: displays,
    refs: tags('MON-'),
    purpose: `Bottom of display ${s.elevation.displayBottomAffIn}" AFF (AV-201); rated for the display weight`,
    basis: 'note',
  })
  // Bar mount: in the box for some bars, sold separately for others (per product, from the datasheet's box contents)
  const mount = p.bar_mount
  const where = `Below the display, lens ${s.elevation.lensAffIn}" AFF.`
  if (mount?.wall_mount_included) {
    lines.push({
      section: 'Included with equipment',
      category: 'Mounting',
      item: `${p.model} ${mount.in_box ?? 'wall mount'}`,
      qty: 1,
      refs: 'VB-01',
      purpose: `In the box with the bar. ${where}`,
      suppliedBy: 'Included',
      basis: 'catalog',
    })
  } else {
    equip({
      category: 'Mounting',
      item: `${p.model} wall mount`,
      qty: 1,
      refs: 'VB-01',
      purpose: `Sold separately${mount?.in_box ? ` (the box has a ${mount.in_box.toLowerCase()} only)` : ''}; pick from ${p.brand}'s mounting options. ${where}`,
      basis: mount ? 'catalog' : 'note',
    })
  }

  if (r.micPods.chosen > 0) {
    equip({
      category: 'Microphones',
      item: r.micPods.model ?? 'Expansion microphone',
      partNumber: p.companions.mic_pods.part_number,
      qty: r.micPods.chosen,
      refs: tags('MIC-'),
      purpose: 'Pick up voices at the far end of the table',
      basis: 'catalog',
    })
  }
  const spec = p.companions.mic_pods
  if (spec.requires && r.micPods.chosen > 0) {
    equip({
      category: 'Microphones',
      item: spec.requires,
      qty: 1,
      purpose: `Needed for the ${spec.model ?? 'table mics'}, per the manufacturer; check the quantity for ${r.micPods.chosen} mics`,
      basis: 'not stated',
    })
  }
  const hub = spec.hub
  if (hub && r.micPods.chosen > 0) {
    equip({
      category: 'Microphones',
      item: hub.model,
      partNumber: hub.part_number,
      qty: hubsNeeded(r.micPods.chosen, hub.inputs),
      refs: tags('HUB-'),
      purpose: 'Under-table hub: pods connect through it to the bar',
      basis: 'catalog',
    })
    const ext = micExtension(spec, run)
    const hubLink = s.cables.find((c) => c.from.tag === 'HUB-01' && c.to.tag === 'VB-01')?.id
    if (ext.extensions > 0 && spec.extension) {
      equip({
        category: 'Microphones',
        item: `${spec.extension.model}, ${spec.extension.length_ft} ft`,
        partNumber: spec.extension.part_number,
        qty: ext.extensions,
        refs: hubLink,
        purpose: `Hub to bar: run ≈ ${run} ft is longer than the hub's captive cable`,
        basis: 'catalog',
      })
    } else if (ext.tooLong && spec.cat_coupler) {
      equip({
        category: 'Microphones',
        item: `${spec.cat_coupler.model} + ${spec.cat_coupler.cable}`,
        partNumber: spec.cat_coupler.part_number,
        qty: 1,
        refs: hubLink,
        purpose: `Hub to bar: run ≈ ${run} ft exceeds the extension cable limit`,
        basis: 'catalog',
      })
    }
  }

  const ctl = p.companions.controller
  const tableOption = p.companions.table_connectivity.options.find((o) => o.usb_pd === true)
  for (const a of r.addOns) {
    if (a.item.includes(' × ')) continue // mic pods, listed above
    const isController = mode === 'MTR' && a.item === ctl.model
    const isTable = a.item === tableOption?.model
    equip({
      category: isController ? 'Control' : 'Table connectivity',
      item: a.item,
      partNumber: isTable ? tableOption?.part_number : undefined,
      qty: 1,
      refs: isController ? 'TP-01' : isTable ? (tags('TX-') ? `${tags('TX-')}, ${tags('RX-')}` : tags('TP-')) : a.item === 'USB-C power adapter' ? 'PSU-01' : undefined,
      purpose: a.why,
      basis: 'catalog',
    })
  }
  if (mode === 'MTR' && ctl.included && ctl.model) {
    lines.push({
      section: 'Included with equipment',
      category: 'Control',
      item: `${ctl.model} touch controller`,
      qty: 1,
      refs: 'TP-01',
      purpose: p.bundle ? `In the ${p.bundle.name} bundle` : 'Ships with the video bar',
      suppliedBy: 'Included',
      basis: 'catalog',
    })
  }

  // Conditional: a PoE injector, only when the table data port can't power the controller (site review)
  const ctlDrop = s.cables.find((c) => c.from.tag === 'TP-01' && c.to.tag === 'NET-01')
  if (ctlDrop && ctl.poe_injector) {
    equip({
      category: 'Control',
      item: `${ctl.poe_injector.model} (only if needed), or any 802.3af/at PoE injector`,
      partNumber: ctl.poe_injector.part_number ?? undefined,
      qty: 1,
      refs: `TP-01, ${ctlDrop.id}`,
      purpose: `Only if the table data port has no PoE: powers the ${ctl.model}. Also needs an AC outlet at the table.`,
      basis: 'note',
    })
  }

  // Cables, from the cable schedule. Identical cables (same type and length) share one line.
  const groups = new Map<string, Cable[]>()
  for (const c of s.cables) {
    if (c.supply === 'IT') continue // part of the data drop, listed with the infrastructure
    const key = `${c.supply ?? 'AV'}|${c.type}|${c.lengthFt}`
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  const devTitle = (tag: string) => s.devices.find((d) => d.tag === tag)?.title ?? tag
  for (const list of groups.values()) {
    const c = list[0]
    const included = c.supply === 'included'
    const ends = `${devTitle(c.from.tag)} → ${devTitle(c.to.tag)}`
    lines.push({
      section: included ? 'Included with equipment' : 'Cabling',
      category: 'Cable',
      item: `${c.type}${c.lengthFt !== null ? `, ≈ ${c.lengthFt} ft` : ''}`,
      qty: list.length,
      refs: list.map((x) => x.id).join(', '),
      purpose: [ends, c.note].filter(Boolean).join('. '),
      suppliedBy: included ? 'Included' : AV,
      basis: included ? 'note' : c.basis,
    })
  }

  // Infrastructure by other trades, from the infrastructure schedule (AV-302).
  for (const req of s.requirements) {
    lines.push({
      section: 'By others',
      category: req.location,
      item: req.item,
      qty: req.qty,
      purpose: req.detail,
      suppliedBy: req.trade,
      basis: 'note',
    })
  }
  // Grouped by section, in list order (the sort is stable, so lines keep their order within a section)
  return lines.sort((x, y) => BOM_SECTIONS.indexOf(x.section) - BOM_SECTIONS.indexOf(y.section))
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
    ['Section', 'Category', 'Item', 'Part number', 'Qty', 'Drawing ref', 'Supplied by', 'Purpose', 'Basis'],
    ...lines.map((l) => [l.section, l.category, l.item, l.partNumber ?? '', l.qty, l.refs ?? '', l.suppliedBy, l.purpose, l.basis]),
  ]
  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n'
}
