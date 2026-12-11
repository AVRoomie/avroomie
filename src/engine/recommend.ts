// Recommendation engine (spec §7): filter → score → explain. Pure logic, no UI imports.
// Rule: a null catalog value is "not confirmed" and never counts as supported.
import type { Product, TableOption } from '../catalog/types'
import type { Mode, RoomPlan } from './layout'

export type Tone = 'ok' | 'warn' | 'info'
export interface Note {
  tone: Tone
  text: string
}

export interface AddOn {
  item: string
  why: string
}

export interface Recommendation {
  product: Product
  score: number
  notes: Note[]
  addOns: AddOn[]
  micPodsNeeded: number
}

export interface Excluded {
  product: Product
  reasons: string[]
}

export interface RecommendResult {
  recommended: Recommendation[]
  excluded: Excluded[]
}

export interface RecommendInput {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
}

/** Distance from the bar (display wall) to the farthest seat. */
export function farthestSeatFt(plan: RoomPlan): number {
  return plan.table.frontGapFt + plan.table.lengthFt
}

/** Hard requirements. Returns the reasons a product can't be used; empty = it passes. */
export function hardFailures(p: Product, { plan, mode, displays }: RecommendInput): string[] {
  const fails: string[] = []
  const c = p.coverage

  if (!c.room_types.includes(plan.tier.id)) {
    fails.push(`Made for ${c.room_types.join('/')} rooms, not ${plan.tier.label.toLowerCase()}`)
  }
  if (c.max_seats !== null && plan.seats.value > c.max_seats) {
    fails.push(`Rated for up to ${c.max_seats} people`)
  }
  // Only measured (user-entered) dimensions can rule a bar out; estimated ones only warn (see explain).
  if (plan.lengthFt.source === 'entered') {
    fails.push(...roomSizeIssues(p, plan))
  }

  const modeOk = mode === 'MTR' ? p.modes.mtr : p.modes.byod
  if (modeOk !== true) {
    fails.push(modeOk === false ? `Doesn't support ${mode}` : `${mode} support not confirmed by the manufacturer`)
  }

  const maxDisplays = mode === 'MTR' ? p.displays.max_in_mtr : p.displays.max_in_byod
  if (displays === 2 && (maxDisplays === null || maxDisplays < 2)) {
    fails.push(
      maxDisplays === null ? `Two displays in ${mode} not confirmed by the manufacturer` : `Supports ${maxDisplays} display in ${mode}`,
    )
  }
  return fails
}

/** Room dimensions beyond what the manufacturer rates the bar for. */
export function roomSizeIssues(p: Product, plan: RoomPlan): string[] {
  const c = p.coverage
  const issues: string[] = []
  if (c.max_room_length_ft != null && plan.lengthFt.value > c.max_room_length_ft) {
    issues.push(`Rated for rooms up to ${c.max_room_length_ft} ft long`)
  }
  if (c.max_room_width_ft != null && plan.widthFt.value > c.max_room_width_ft) {
    issues.push(`Rated for rooms up to ${c.max_room_width_ft} ft wide`)
  }
  return issues
}

/** How many extra mic pods reach the farthest seat (0 if the bar's own mics reach). */
export function micPodsNeeded(p: Product, plan: RoomPlan): number {
  const range = p.coverage.mic_pickup_range_ft
  const distance = farthestSeatFt(plan)
  if (range === null) return plan.micPods // unknown range: fall back to the tier default
  if (distance <= range) return 0
  return Math.ceil((distance - range) / range)
}

function tableOptionNote(o: TableOption): Note {
  if (o.usb_pd === true && o.usb_pd_watts) {
    return {
      tone: 'ok',
      text: `Laptop charging up to ${o.usb_pd_watts}W via ${o.model}${o.pd_requires ? ` (needs ${lowerFirst(o.pd_requires)})` : ''}`,
    }
  }
  if (o.usb_pd === true) {
    return { tone: 'warn', text: `${o.model} charges the laptop, but the wattage isn't published` }
  }
  return { tone: 'warn', text: `Laptop charging through ${o.model} not stated` }
}

/** "Standard USB-C adapter" → "standard USB-C adapter", but leave acronyms like "USB-C port" alone. */
const lowerFirst = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1))

export function explain(p: Product, input: RecommendInput): Recommendation {
  const { plan, mode } = input
  const notes: Note[] = []
  const addOns: AddOn[] = []
  let score = 100

  // Coverage
  const range = p.coverage.mic_pickup_range_ft
  const distance = Math.round(farthestSeatFt(plan))
  if (range !== null) {
    notes.push({ tone: distance <= range ? 'ok' : 'warn', text: `Mics reach ${range} ft; farthest seat ≈ ${distance} ft` })
  } else {
    notes.push({ tone: 'warn', text: 'Mic pickup range not published' })
  }

  if (plan.lengthFt.source === 'estimated') {
    for (const issue of roomSizeIssues(p, plan)) {
      notes.push({ tone: 'warn', text: `${issue}; the estimated room is larger, so enter real dimensions to confirm` })
      score -= 15
    }
  }

  // Mic pods
  const pods = micPodsNeeded(p, plan)
  const pod = p.companions.mic_pods
  if (pods > 0) {
    if (pod.supported && pod.max !== null && pods > pod.max) {
      notes.push({ tone: 'warn', text: `Needs ${pods} mic pods but supports only ${pod.max}` })
      score -= 40
    } else if (pod.supported) {
      addOns.push({ item: `${pods} × ${pod.model ?? 'expansion mic'}`, why: 'Reach the far end of the table' })
      if (pod.max === null) notes.push({ tone: 'warn', text: 'Maximum number of extra mics not published' })
      score -= 5 * pods
    } else {
      notes.push({ tone: 'warn', text: 'Room needs extra mics; expansion not confirmed' })
      score -= 40
    }
  }
  if (pod.supported && pod.max !== null) {
    notes.push({ tone: 'info', text: `Expandable to ${pod.max} extra mics` })
  }

  // Mode specifics
  if (mode === 'MTR') {
    notes.push({
      tone: 'ok',
      text: p.modes.mtr_compute === 'appliance' ? 'Runs Teams Rooms on the bar, no PC needed' : 'Teams Rooms needs a separate PC',
    })
    const ctl = p.companions.controller
    if (ctl.model && !ctl.included) {
      addOns.push({
        item: ctl.model,
        why: ctl.included_in_kit ? `Touch controller (or buy kit ${ctl.included_in_kit})` : 'Touch controller, sold separately',
      })
      score -= 5
    } else if (ctl.model) {
      notes.push({ tone: 'ok', text: `${ctl.model} touch controller included` })
    }
  }

  if (mode === 'BYOD' && input.displays === 2) {
    notes.push({ tone: 'info', text: 'Extended desktop: laptop screen is display 1, room displays are 2 and 3' })
  }

  // Table USB-C (spec §9): one cable that also charges the laptop
  const options = p.companions.table_connectivity.options
  const pdOption = options.find((o) => o.usb_pd === true)
  if (pdOption) {
    notes.push(tableOptionNote(pdOption))
    if (pdOption.laptop_requires) notes.push({ tone: 'info', text: `Laptop needs ${lowerFirst(pdOption.laptop_requires)}` })
    // One device can be both the touch controller and the table USB-C (e.g. Yealink CTP25): list it once.
    const sameAsController = addOns.find((a) => pdOption.model.startsWith(a.item))
    if (sameAsController) {
      sameAsController.why += ', also the table USB-C'
    } else if (!pdOption.included) {
      addOns.push({
        item: pdOption.model,
        why: pdOption.included_in_kit ? `Table USB-C (or buy kit ${pdOption.included_in_kit})` : 'Single USB-C cable at the table',
      })
      score -= 10
    }
    if (pdOption.pd_requires) addOns.push({ item: 'USB-C power adapter', why: 'Powers laptop charging at the table' })
    if (pdOption.usb_pd_watts == null) score -= 5
  } else {
    notes.push({ tone: 'warn', text: 'No table USB-C with laptop charging stated; laptop connects at the bar' })
    score -= 25
  }

  return { product: p, score, notes, addOns, micPodsNeeded: pods }
}

export function recommend(products: Product[], input: RecommendInput): RecommendResult {
  const recommended: Recommendation[] = []
  const excluded: Excluded[] = []
  for (const p of products) {
    const reasons = hardFailures(p, input)
    if (reasons.length) excluded.push({ product: p, reasons })
    else recommended.push(explain(p, input))
  }
  // Highest score first; ties broken by brand name so the order never favors anyone arbitrarily.
  recommended.sort((a, b) => b.score - a.score || a.product.brand.localeCompare(b.product.brand))
  return { recommended, excluded }
}
