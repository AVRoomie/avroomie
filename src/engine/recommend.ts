// Recommendation engine (spec §7): filter → score → explain. Pure logic, no UI imports.
// Rule: a null catalog value is "not confirmed" and never counts as supported.
import { cameraFrame, cameraToTableFt, seatPoints } from './camera'
import { len, type Units } from './units'
import type { Product, TableOption } from '../catalog/types'
import { CAMERA_SETBACK_SOURCE, CAMERA_TABLE_SETBACK_FT, tableConnFt, type Mode, type RoomPlan } from './layout'

export type Tone = 'ok' | 'warn' | 'info'

/** What a note is about, so two setups can be compared aspect by aspect. */
export type Aspect = 'mics' | 'camera' | 'room' | 'pods' | 'platform' | 'controller' | 'displays' | 'charging' | 'laptop' | 'availability' | 'notices'

export const ASPECT_LABEL: Record<Aspect, string> = {
  mics: 'Microphone reach',
  camera: 'Camera framing',
  room: 'Room size rating',
  pods: 'Extra mics',
  platform: 'Teams Rooms',
  controller: 'Touch controller',
  displays: 'Displays',
  charging: 'Laptop at the table',
  laptop: 'Laptop requirement',
  availability: 'Availability',
  notices: 'Field notices',
}

/**
 * One line on a setup card. The tone sets its icon, and each icon has one meaning (task B1):
 *   ok   ✓  meets the requirement, from a sourced value
 *   warn !  a gap or risk the user must act on: the text always says what to do
 *   info i  a requirement or information, not a problem
 */
export interface Note {
  aspect: Aspect
  tone: Tone
  text: string
  /** Points this note takes off the score (0 or negative). The ranking is 100 + the sum of impacts. */
  impact?: number
  /** Link for more detail (e.g. a field notice). */
  href?: string
}

export interface AddOn {
  item: string
  why: string
}

export interface MicPods {
  supported: boolean
  model: string | null
  /** Pods the engine recommends for this room. */
  recommended: number
  /** Pods actually in this setup (the user may change it). */
  chosen: number
  /** Most pods the user can pick: the published max, or 1 when expansion exists but no max is published. */
  pickerMax: number
  /** True when the published max is unknown. */
  maxUnknown: boolean
}

export interface Coverage {
  barRangeFt: number | null
  podRangeFt: number | null
  farthestSeatFt: number
  /** Distance of each pod from the display wall. */
  podPositionsFt: number[]
  /** How far from the display wall voices are picked up; null when a range is unpublished. */
  reachFt: number | null
  coversTable: boolean | null
  /** People the built-in mics are rated for, when the manufacturer rates by headcount. */
  seatLimit?: number | null
  /** The camera's horizontal field of view, degrees; null when unpublished. */
  cameraHfovDeg?: number | null
}

export interface Recommendation {
  product: Product
  score: number
  notes: Note[]
  addOns: AddOn[]
  micPods: MicPods
  coverage: Coverage
}

export interface Excluded {
  product: Product
  reasons: string[]
}

export interface RecommendResult {
  recommended: Recommendation[]
  excluded: Excluded[]
}

/** Hard, reflective room finishes the user can tick (site review). Advice only: no manufacturer publishes a reduction. */
export type Surface = 'glass' | 'hard-floor' | 'high-ceiling'
export const SURFACE_LABEL: Record<Surface, string> = {
  glass: 'Glass walls',
  'hard-floor': 'Hard floor',
  'high-ceiling': 'High ceiling',
}

export interface RecommendInput {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  surfaces?: Surface[]
  /** Windows behind the seating, facing the camera (backlight). */
  windowsFacingCamera?: boolean
  /** Units for lengths in the card text (the engine still works in feet). */
  units?: Units
}

/** The 'i' line for reflective surfaces, or null when none are ticked. */
export function surfacesNote(surfaces: Surface[] = []): Note | null {
  if (!surfaces.length) return null
  const list = surfaces.map((s) => SURFACE_LABEL[s].toLowerCase())
  const named = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]
  return {
    aspect: 'mics',
    tone: 'info',
    text: `${named.charAt(0).toUpperCase()}${named.slice(1)} reflect sound, so voices pick up less clearly than the published mic range suggests. AVRoomie tightens its design rule to ${Math.round(MIC_DESIGN_MARGIN_REFLECTIVE * 100)}% of the rated range (from ${Math.round(MIC_DESIGN_MARGIN * 100)}%); acoustic treatment helps too. Manufacturers publish no reduction factor`,
  }
}

/** Distance from the bar (display wall) to the farthest seat. */
export function farthestSeatFt(plan: RoomPlan): number {
  return plan.table.frontGapFt + plan.table.lengthFt
}

/** Hard requirements. Returns the reasons a product can't be used; empty = it passes. */
export function hardFailures(p: Product, { plan, mode, displays, units }: RecommendInput): string[] {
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
    fails.push(...roomSizeIssues(p, plan, units))
  }

  const modeOk = mode === 'MTR' ? p.modes.mtr : p.modes.byod
  const instead = p.modes.use_instead?.[mode]
  if (instead) {
    fails.push(mode === 'BYOD' ? `For laptop-only rooms, use ${instead.model}` : `For Teams Rooms, use ${instead.model}`)
  } else if (modeOk !== true) {
    fails.push(modeOk === false ? `Doesn't support ${mode}` : `${mode} support not confirmed by the manufacturer`)
  }

  // A laptop-only room may drive fewer screens than with a touch controller (task B4)
  const maxDisplays = mode === 'MTR' ? p.displays.max_in_mtr : (p.displays.max_in_byod_only ?? p.displays.max_in_byod)
  if (displays === 2 && (maxDisplays === null || maxDisplays < 2)) {
    fails.push(
      maxDisplays === null ? `Two displays in ${mode} not confirmed by the manufacturer` : `Supports ${maxDisplays} display in ${mode}`,
    )
  }
  return fails
}

/** Room dimensions beyond what the manufacturer rates the bar for. */
export function roomSizeIssues(p: Product, plan: RoomPlan, units: Units = 'ft'): string[] {
  const c = p.coverage
  const issues: string[] = []
  if (c.max_room_length_ft != null && plan.lengthFt.value > c.max_room_length_ft) {
    issues.push(`Rated for rooms up to ${len(c.max_room_length_ft, units)} long`)
  }
  if (c.max_room_width_ft != null && plan.widthFt.value > c.max_room_width_ft) {
    issues.push(`Rated for rooms up to ${len(c.max_room_width_ft, units)} wide`)
  }
  return issues
}

/** Upper limit when searching for the pod count a room needs. */
const MAX_PODS_TO_TRY = 8

/**
 * AVRoomie design rule, not a manufacturer figure (site review 2): manufacturer mic ranges are best-case, so a seat
 * counts as covered only within this share of the rated range. Reflective rooms (glass, hard floor, high ceiling)
 * use the tighter value.
 */
export const MIC_DESIGN_MARGIN = 0.85
export const MIC_DESIGN_MARGIN_REFLECTIVE = 0.75
export const micMargin = (surfaces: Surface[] = []) => (surfaces.length ? MIC_DESIGN_MARGIN_REFLECTIVE : MIC_DESIGN_MARGIN)

/**
 * Every seat is covered by the bar (distance from the display wall within margin × bar range) or by the nearest pod
 * (straight-line distance from the pod to the seat within margin × pod range). Seats from camera.ts seatPoints.
 */
export function seatsCovered(plan: RoomPlan, barRangeFt: number, podRangeFt: number | null, podYs: number[], margin: number): boolean {
  return seatPoints(plan).every(
    (s) =>
      s.yFt <= barRangeFt * margin ||
      (podRangeFt !== null && podYs.some((y) => Math.hypot(s.xFt, s.yFt - y) <= podRangeFt * margin)),
  )
}

/**
 * How many extra mic pods reach the farthest seat (0 if the bar's own mics reach).
 * Uses the pod's own published range when known; otherwise assumes each pod covers about as far
 * as the bar does (an estimate, flagged in the notes).
 */
export function micPodsNeeded(p: Product, plan: RoomPlan, margin = MIC_DESIGN_MARGIN): number {
  const range = p.coverage.mic_pickup_range_ft
  const distance = farthestSeatFt(plan)
  // Bars rated by headcount (Cisco Room Bar: 5 people): over the limit, one external mic. The maximum
  // is not published, so one is the honest estimate.
  const seatLimit = p.coverage.builtin_mic_max_seats
  if (seatLimit != null) return plan.seats.value > seatLimit ? 1 : 0
  if (range === null) return plan.micPods // unknown range: fall back to the tier default
  if (distance <= range * margin) return 0
  const podRange = p.companions.mic_pods.pickup_range_ft ?? range
  // Smallest count whose real table positions cover every seat, with the same margin. It may exceed the
  // product's maximum; explain() turns that into a warning.
  for (let n = 1; n < MAX_PODS_TO_TRY; n++) {
    if (seatsCovered(plan, range, podRange, podPositions(n, plan, p.companions.mic_pods.placement), margin)) return n
  }
  return MAX_PODS_TO_TRY
}

/** Table space kept free for the USB-C box and touch controller: this far in front of the box, and behind it. */
const CLEAR_BEFORE_FT = 0.8
const CLEAR_AFTER_FT = 1.6
const TABLE_EDGE_FT = 0.5

/**
 * Where pods sit, as distances from the display wall. Pods spread evenly along the whole table, whatever the bar
 * reaches. If the manufacturer publishes limits (bar to first pod, pod to pod), the group tightens to respect them.
 * If a pod would land on the USB-C box or touch controller, the whole group slides to the nearest free spot,
 * so the spacing stays the same.
 */
export function podPositions(count: number, plan: RoomPlan, limits?: { first_max_ft: number; spacing_max_ft: number }): number[] {
  if (count <= 0) return []
  const { frontGapFt, lengthFt } = plan.table
  const spacing = Math.min(lengthFt / count, limits?.spacing_max_ft ?? Infinity)
  const firstMax = limits?.first_max_ft ?? Infinity
  const centredFirst = frontGapFt + (lengthFt - spacing * (count - 1)) / 2
  const group = (first: number) => Array.from({ length: count }, (_, i) => first + i * spacing)
  const ideal = Math.min(centredFirst, firstMax)

  const conn = tableConnFt(plan.table)
  const isFree = (pods: number[]) =>
    pods[0] <= firstMax &&
    pods[0] >= frontGapFt + TABLE_EDGE_FT &&
    pods[count - 1] <= frontGapFt + lengthFt - TABLE_EDGE_FT &&
    pods.every((y) => y <= conn - CLEAR_BEFORE_FT || y >= conn + CLEAR_AFTER_FT)
  for (let shift = 0; shift <= lengthFt / 2; shift += 0.1) {
    for (const first of [ideal - shift, ideal + shift]) if (isFree(group(first))) return group(first)
  }
  return group(ideal) // table too short to keep everything apart
}

export function coverageFor(p: Product, plan: RoomPlan, pods: number, margin = MIC_DESIGN_MARGIN): Coverage {
  const barRangeFt = p.coverage.mic_pickup_range_ft
  const podRangeFt = p.companions.mic_pods.pickup_range_ft ?? null
  const farthest = farthestSeatFt(plan)
  const positions = podPositions(pods, plan, p.companions.mic_pods.placement)
  let reachFt: number | null = barRangeFt
  if (barRangeFt !== null && pods > 0) {
    reachFt = podRangeFt !== null ? Math.max(barRangeFt, ...positions.map((y) => y + podRangeFt)) : null
  }
  // Bars rated by headcount: on their own mics they cover the room up to that many people
  const seatLimit = p.coverage.builtin_mic_max_seats ?? null
  const bySeats = seatLimit !== null && pods === 0 ? plan.seats.value <= seatLimit : null
  return {
    barRangeFt,
    podRangeFt,
    farthestSeatFt: farthest,
    podPositionsFt: positions,
    reachFt,
    coversTable:
      bySeats ??
      (barRangeFt === null || (pods > 0 && podRangeFt === null) ? null : seatsCovered(plan, barRangeFt, podRangeFt, positions, margin)),
    seatLimit,
    cameraHfovDeg: p.camera?.hfov_deg ?? null,
  }
}

function tableOptionNote(o: TableOption, brand: string): Note {
  if (o.usb_pd === true && o.usb_pd_watts) {
    return {
      aspect: 'charging',
      tone: 'ok',
      text: `Laptop charging up to ${o.usb_pd_watts}W via ${o.model}${o.pd_requires ? ` (needs ${lowerFirst(o.pd_requires)})` : ''}${o.usb_pd_note ? ` ${o.usb_pd_note}` : ''}`,
    }
  }
  if (o.usb_pd === true) {
    return { aspect: 'charging', tone: 'warn', text: `${o.model} charges the laptop, but the wattage isn't published: confirm with ${brand} or your integrator` }
  }
  return { aspect: 'charging', tone: 'warn', text: `Laptop charging through ${o.model} not stated: confirm with ${brand} or plan a table power outlet` }
}

/** "Standard USB-C adapter" → "standard USB-C adapter", but leave acronyms like "USB-C port" alone. */
const lowerFirst = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1))

export interface ExplainOptions {
  /** Pod count the user picked; omitted = use the recommended count. */
  micPods?: number
  /** Today as YYYY-MM-DD, for date checks (tests pass a fixed day). */
  today?: string
}

/** "2026-09-03" → "September 3, 2026" */
export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** Is the bar's listed mic accessory on its own compatibility list? True when the bar has no list (nothing to check). */
export function micPodCompatible(p: Product): boolean {
  const pod = p.companions.mic_pods
  const list = p.compatible_accessories?.value
  if (!list || !pod.model) return true
  return list.some((a) => a.model === pod.model && (a.generation === undefined || pod.generation === undefined || a.generation === pod.generation))
}

/**
 * Microsoft's Teams Rooms licensing page: Basic is 'at no additional cost' for up to 25 rooms; 'Dual screen support'
 * is Pro only; a license covers 'a Teams Rooms on Android device and touch console'.
 */
export const MTR_LICENSING = { url: 'https://learn.microsoft.com/en-us/microsoftteams/rooms/rooms-licensing', verified: '2026-12-17' }

/** After this many days a product's specs count as stale and the card says to re-check them. */
export const STALE_AFTER_DAYS = 183

/** The oldest 'verified' date anywhere in a product's catalog entry: how fresh its specs are, conservatively. */
export function specsVerified(p: Product): string | null {
  const dates: string[] = []
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) x.forEach(walk)
    else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) {
        if (k === 'verified' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) dates.push(v)
        else walk(v)
      }
    }
  }
  walk(p)
  return dates.length ? dates.sort()[0] : null
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/** A Teams Rooms certification that has ended, as a warning; undefined while it is current or unknown. */
export function mtrCertificationWarning(p: Product, today = new Date().toISOString().slice(0, 10)): string | undefined {
  const end = p.mtr_certification?.cert_end_date
  if (!end || end >= today) return undefined
  const pending = /re-certification is pending/i.test(p.mtr_certification?.notes ?? '') ? ' Microsoft lists re-certification as pending.' : ''
  return `Microsoft Teams Rooms certification for this device ended on ${longDate(end)}.${pending} Check Microsoft's certified-devices list before buying.`
}

export function explain(p: Product, input: RecommendInput, opts: ExplainOptions = {}): Recommendation {
  const { plan, mode } = input
  const notes: Note[] = []
  const addOns: AddOn[] = []

  // Coverage by the bar alone
  const range = p.coverage.mic_pickup_range_ft
  const distance = Math.round(farthestSeatFt(plan))
  const seatLimit = p.coverage.builtin_mic_max_seats
  if (seatLimit != null) {
    const fits = plan.seats.value <= seatLimit
    notes.push({
      aspect: 'mics',
      tone: fits ? 'ok' : 'warn',
      text: `Bar mics rated for up to ${seatLimit} people${range ? ` within ${len(range, input.units)}` : ''}${fits ? '' : `: add a ${p.brand} external mic (added to this setup)`}`,
    })
  } else if (range !== null) {
    // Margin shown like the camera check; the pass mark is AVRoomie's design rule (see MIC_DESIGN_MARGIN)
    const margin = micMargin(input.surfaces)
    const passes = distance <= range * margin
    const spare = range - distance
    const marginText = spare >= 0 ? `${len(Math.round(spare), input.units)} margin` : `${len(Math.round(-spare), input.units)} short`
    notes.push({
      aspect: 'mics',
      tone: passes ? 'ok' : 'warn',
      text: `Bar mics reach ${len(range, input.units)}; farthest seat ≈ ${len(distance, input.units)} (${marginText})${
        passes
          ? ''
          : distance <= range
            ? `: AVRoomie's design rule keeps seats within ${Math.round(margin * 100)}% of the rated range (manufacturer ranges are best-case), so add extra mics`
            : ': add extra mics to cover the far end'
      }`,
    })
  } else {
    notes.push({ aspect: 'mics', tone: 'warn', text: `Mic pickup range not published: confirm with ${p.brand} or your integrator` })
  }

  if (plan.lengthFt.source === 'estimated') {
    for (const issue of roomSizeIssues(p, plan, input.units)) {
      notes.push({
        aspect: 'room',
        tone: 'warn',
        text: `${issue}; the estimated room is larger, so enter real dimensions to confirm`,
        impact: -15,
      })
    }
  } else if (roomSizeIssues(p, plan).length === 0 && p.coverage.max_room_length_ft != null) {
    notes.push({ aspect: 'room', tone: 'ok', text: `Room is within the ${len(p.coverage.max_room_length_ft, input.units)} rating` })
  }

  // Mic pods
  const pod = p.companions.mic_pods
  let needed = micPodsNeeded(p, plan, micMargin(input.surfaces))
  // The datasheet maximum wins over AVRoomie's margin: if the rated range works within the maximum, use the maximum
  // and say the margin is thinner, instead of asking for more mics than the manufacturer allows.
  const ratedNeed = micPodsNeeded(p, plan, 1)
  const capped = pod.supported === true && pod.max !== null && needed > pod.max && ratedNeed <= pod.max
  if (capped) needed = pod.max!
  const compatible = micPodCompatible(p)
  if (!compatible) {
    const gen = pod.generation ? ` (generation ${pod.generation})` : ''
    notes.push({ aspect: 'pods', tone: 'warn', text: `${pod.model}${gen} is not compatible with ${p.model}; use a mic from its accessory list`, impact: -40 })
  }
  const supported = pod.supported === true && compatible
  const pickerMax = supported ? (pod.max ?? 1) : 0
  if (needed > 0) {
    if (supported && pod.max !== null && needed > pod.max) {
      notes.push({ aspect: 'pods', tone: 'warn', text: `Needs ${needed} mic pods but supports only ${pod.max}: pick a bar made for larger rooms`, impact: -40 })
    } else if (supported) {
      const estimate = pod.pickup_range_ft == null ? ' (estimate: pod pickup range not published)' : ''
      notes.push({
        aspect: 'pods',
        tone: capped ? 'warn' : 'info',
        text: capped
          ? `${needed} extra mics, the most ${p.brand} allows: the far seats are within the rated range but inside AVRoomie's ${Math.round(micMargin(input.surfaces) * 100)}% design margin, so verify pickup on site`
          : `${needed} extra mic${needed > 1 ? 's' : ''} recommended${estimate}`,
        impact: -5 * needed,
      })
    } else {
      notes.push({ aspect: 'pods', tone: 'warn', text: `Room needs extra mics, but expansion isn't confirmed: check ${p.brand}'s accessory list or pick another bar`, impact: -40 })
    }
  }
  if (supported) {
    notes.push(
      pod.max !== null
        ? { aspect: 'pods', tone: 'ok', text: `Expandable to ${pod.max} extra mics${pod.model ? ` (${pod.model.replace(/ Table Microphone$/, '')})` : ''}` }
        : { aspect: 'pods', tone: 'ok', text: 'Supports extra mics (maximum not published)', impact: -3 },
    )
  } else if (needed === 0) {
    notes.push({ aspect: 'pods', tone: 'info', text: 'No extra mic expansion listed' })
  }
  const recommendedPods = Math.min(needed, pickerMax)
  const chosen = Math.max(0, Math.min(opts.micPods ?? recommendedPods, pickerMax))
  if (chosen > 0) {
    addOns.push({
      item: `${chosen} × ${pod.model ?? 'expansion mic'}`,
      why: opts.micPods !== undefined && chosen !== recommendedPods ? 'Your choice' : 'Reach the far end of the table',
    })
  }

  const surfaces = surfacesNote(input.surfaces)
  if (surfaces) notes.push(surfaces)

  // Large rooms (site review 2): the only loudspeakers are in the bar, and no bar publishes a speaker coverage distance
  if (plan.tier.id === 'large') {
    notes.push({
      aspect: 'mics',
      tone: 'info',
      text: 'Far-end voice level at the back of the room: verify during commissioning; consider ceiling speakers for rooms beyond this tier',
    })
  }

  // Backlight (site review 2): Microsoft says the camera and display should not point into the light
  if (input.windowsFacingCamera) {
    notes.push({
      aspect: 'camera',
      tone: 'warn',
      text: 'Windows behind the seating face the camera, so people look dark and washed out (Microsoft): add shades or move the display wall',
      impact: -10,
      href: 'https://learn.microsoft.com/en-us/microsoftteams/hybrid-meetings-room-design',
    })
  }

  // Camera setback (site review 2): Microsoft puts the camera about 1.5 m from the front of the table
  const setback = cameraToTableFt(plan)
  if (setback < CAMERA_TABLE_SETBACK_FT - 0.05) {
    notes.push({
      aspect: 'camera',
      tone: 'warn',
      text: `Table front is about ${len(Math.round(setback * 10) / 10, input.units)} from the camera; Microsoft recommends about 1.5 m (5 ft) so everyone is in view: move the table back or use a shorter table`,
      impact: -10,
      href: CAMERA_SETBACK_SOURCE,
    })
  }

  // Camera framing (site review): do the seats nearest the display fit in one frame?
  const hfov = p.camera?.hfov_deg ?? null
  if (hfov === null) {
    notes.push({ aspect: 'camera', tone: 'info', text: 'Camera field of view not in our catalog: check the nearest seats fit the frame' })
  } else {
    const frame = cameraFrame(plan, hfov)
    if (frame.outside.length === 0) {
      notes.push({ aspect: 'camera', tone: 'ok', text: `Camera frames every seat (${hfov}° wide; the nearest seats need about ${frame.neededDeg}°)`, href: p.camera?.source })
    } else {
      notes.push({
        aspect: 'camera',
        tone: 'warn',
        text: `${frame.outside.length} seat(s) nearest the display fall outside the camera's ${hfov}° view (about ${frame.neededDeg}° needed): move the table back from the display or choose a wider camera`,
        impact: -10,
        href: p.camera?.source,
      })
    }
  }

  // Platform and controller
  if (mode === 'MTR') {
    notes.push({
      aspect: 'platform',
      tone: 'ok',
      text: p.modes.mtr_compute === 'appliance' ? 'Runs Teams Rooms on the bar, no PC needed' : 'Teams Rooms needs a separate PC',
    })
    const certWarning = mtrCertificationWarning(p, opts.today)
    const cert = p.mtr_certification
    if (certWarning) notes.push({ aspect: 'platform', tone: 'warn', text: certWarning, impact: -25 })
    else if (cert?.android_certified && cert.cert_end_date) {
      notes.push({
        aspect: 'platform',
        tone: 'ok',
        text: `Teams Rooms certified (Android${cert.android_version ? ` ${cert.android_version}` : ''}, through ${longDate(cert.cert_end_date)})`,
        href: cert.source,
      })
    } else {
      notes.push({ aspect: 'platform', tone: 'info', text: "Teams Rooms certification not in our catalog: check Microsoft's certified-devices list" })
    }
    // Licensing (site review). Tiers only, never prices; checked against Microsoft's page on MTR_LICENSING.verified.
    notes.push({
      aspect: 'platform',
      tone: 'info',
      text:
        input.displays === 2
          ? 'Teams Rooms license needed: two displays (dual screen) need Teams Rooms Pro. One license covers the bar and its touch console'
          : 'Teams Rooms license needed: Basic is free for up to 25 rooms, Pro beyond that. One license covers the bar and its touch console',
      href: MTR_LICENSING.url,
    })
    const ctl = p.companions.controller
    if (ctl.model && !ctl.included) {
      addOns.push({
        item: ctl.model,
        why: ctl.included_in_kit ? `Touch controller (or buy kit ${ctl.included_in_kit})` : 'Touch controller, sold separately',
      })
      notes.push({ aspect: 'controller', tone: 'info', text: `${ctl.model} sold separately`, impact: -5 })
    } else if (ctl.model) {
      notes.push({ aspect: 'controller', tone: 'ok', text: `${ctl.model} touch controller included` })
    }
  }

  if (input.displays === 2) {
    notes.push({
      aspect: 'displays',
      tone: 'ok',
      text: mode === 'BYOD' ? 'Two displays as extended desktop: laptop is display 1, room displays 2 and 3' : 'Drives two displays',
    })
  }

  // Table USB-C (spec §9): one cable that also charges the laptop
  const pdOption = p.companions.table_connectivity.options.find((o) => o.usb_pd === true)
  if (pdOption) {
    const chargingNote = tableOptionNote(pdOption, p.brand)
    chargingNote.impact = pdOption.usb_pd_watts == null ? -5 : 0
    notes.push(chargingNote)
    if (pdOption.laptop_requires) {
      notes.push({ aspect: 'laptop', tone: 'info', text: `Laptop needs ${lowerFirst(pdOption.laptop_requires)}` })
    }
    // One device can be both the touch controller and the table USB-C (e.g. Yealink CTP25): list it once.
    const sameAsController = addOns.find((a) => pdOption.model.startsWith(a.item))
    if (sameAsController) {
      sameAsController.why += ', also the table USB-C'
    } else if (!pdOption.included) {
      addOns.push({
        item: pdOption.model,
        why: pdOption.included_in_kit ? `Table USB-C (or buy kit ${pdOption.included_in_kit})` : 'Single USB-C cable at the table',
      })
      chargingNote.impact -= 10
    }
    if (pdOption.pd_requires) addOns.push({ item: 'USB-C power adapter', why: 'Powers laptop charging at the table' })
  } else {
    notes.push({
      aspect: 'charging',
      tone: 'warn',
      text: [
        "No first-party table USB-C kit. Laptop connects to the bar's USB-C port (DisplayPort Alt Mode).",
        p.companions.table_connectivity.card_note ?? 'Plan a table power outlet for laptop charging.',
      ].join(' '),
      impact: -25,
    })
  }

  // Not yet shipping (task B5) and manufacturer field notices (task B6)
  if (p.status === 'announced') {
    notes.push({
      aspect: 'availability',
      tone: 'warn',
      text: `Announced, not yet shipping. Availability: ${p.availability ?? 'unconfirmed'}. Check with a distributor before planning around it.`,
      impact: -20,
    })
  }
  for (const fn of p.field_notices ?? []) {
    notes.push({ aspect: 'notices', tone: 'info', text: `Field notice ${fn.id} (${fn.date}): ${fn.title}`, href: fn.url })
  }

  // Stale specs (site review): manufacturer pages change, so old values need a fresh look
  const verified = specsVerified(p)
  const today = opts.today ?? new Date().toISOString().slice(0, 10)
  if (verified && daysBetween(verified, today) > STALE_AFTER_DAYS) {
    notes.push({
      aspect: 'notices',
      tone: 'warn',
      text: `Specs last verified ${longDate(verified)}, over 6 months ago: re-check the manufacturer's datasheet before buying`,
    })
  }

  const score = 100 + notes.reduce((sum, n) => sum + (n.impact ?? 0), 0)

  return {
    product: p,
    score,
    notes,
    addOns,
    micPods: {
      supported,
      model: pod.model,
      recommended: recommendedPods,
      chosen,
      pickerMax,
      maxUnknown: supported && pod.max === null,
    },
    coverage: coverageFor(p, plan, chosen, micMargin(input.surfaces)),
  }
}

/** How many "!" items a setup carries: the first thing the ranking looks at. */
export const warningCount = (r: Recommendation) => r.notes.filter((n) => n.tone === 'warn').length

export function recommend(products: Product[], input: RecommendInput): RecommendResult {
  const recommended: Recommendation[] = []
  const excluded: Excluded[] = []
  for (const p of products) {
    const reasons = hardFailures(p, input)
    if (reasons.length) excluded.push({ product: p, reasons })
    else recommended.push(explain(p, input))
  }
  // Fewest "!" items first (each is something the buyer must act on), then highest score; ties broken by brand
  // name so the order never favors anyone arbitrarily.
  recommended.sort(
    (a, b) => warningCount(a) - warningCount(b) || b.score - a.score || a.product.brand.localeCompare(b.product.brand),
  )
  return { recommended, excluded }
}
