// Room layout engine: pure functions, no UI imports.
// Turns user input (seats and/or room size) into a room plan with tier, table and device positions.
import tierData from '../../data/room-tiers.json'

export type Mode = 'BYOD' | 'MTR'

export interface Tier {
  id: string
  label: string
  minSeats: number
  maxSeats: number
  displays: number[]
  micPods: number
}

export interface RoomInput {
  seats?: number
  lengthFt?: number // along the table, display wall to back wall
  widthFt?: number
  displays: 1 | 2
  mode: Mode
}

/** A value plus where it came from, so the UI can label estimated vs entered values (spec §5). */
export interface Sourced<T> {
  value: T
  source: 'entered' | 'estimated'
}

export interface RoomPlan {
  tier: Tier
  seats: Sourced<number>
  lengthFt: Sourced<number>
  widthFt: Sourced<number>
  table: { lengthFt: number; widthFt: number; frontGapFt: number }
  micPods: number
  warnings: string[]
  reasons: string[]
}

// Layout assumptions. No manufacturer publishes these, so they are CALIBRATED so that the
// room sizes HP Poly publishes per bar class come out right (series page, 2026-12-11):
//   15 x 10 ft (X32, huddle/small) -> 4 seats; 20 x 15 ft (X52, medium) -> 8; 28 x 15 ft (X72, large) -> 16.
// Still assumptions: adjust from field experience.
export const ASSUMPTIONS = {
  seatWidthFt: 2.5, // table edge per person
  tableEndFt: 1, // extra table length beyond the seats
  narrowTableFt: 3.5, // table width for 6 seats or fewer
  wideTableFt: 4.5,
  sideClearanceFt: 3, // table edge to side wall (chair + walkway)
  backClearanceFt: 3, // table end to back wall
  frontGapFt: 4, // table end to display wall
}

export const TIERS: Tier[] = tierData.tiers

export function tierForSeats(seats: number): Tier {
  return TIERS.find((t) => seats <= t.maxSeats) ?? TIERS[TIERS.length - 1]
}

/** Seats along both long sides; the display end stays open. */
export function tableForSeats(seats: number) {
  const perSide = Math.ceil(seats / 2)
  return {
    lengthFt: perSide * ASSUMPTIONS.seatWidthFt + ASSUMPTIONS.tableEndFt,
    widthFt: seats <= 6 ? ASSUMPTIONS.narrowTableFt : ASSUMPTIONS.wideTableFt,
  }
}

export function roomForSeats(seats: number) {
  const table = tableForSeats(seats)
  return {
    lengthFt: ASSUMPTIONS.frontGapFt + table.lengthFt + ASSUMPTIONS.backClearanceFt,
    widthFt: table.widthFt + 2 * ASSUMPTIONS.sideClearanceFt,
  }
}

/** How many seats fit a room, given the clearances. Never fewer than 2. */
export function seatsForRoom(lengthFt: number, widthFt: number): number {
  const usableLength = lengthFt - ASSUMPTIONS.frontGapFt - ASSUMPTIONS.backClearanceFt - ASSUMPTIONS.tableEndFt
  const perSide = Math.floor(usableLength / ASSUMPTIONS.seatWidthFt)
  const canFitTable = widthFt - 2 * ASSUMPTIONS.sideClearanceFt >= ASSUMPTIONS.narrowTableFt
  if (!canFitTable || perSide < 1) return 2
  return Math.max(2, perSide * 2)
}

export function planRoom(input: RoomInput): RoomPlan | null {
  const hasSeats = input.seats !== undefined && input.seats > 0
  const hasSize = (input.lengthFt ?? 0) > 0 && (input.widthFt ?? 0) > 0
  if (!hasSeats && !hasSize) return null

  const warnings: string[] = []
  const seats: Sourced<number> = hasSeats
    ? { value: input.seats!, source: 'entered' }
    : { value: seatsForRoom(input.lengthFt!, input.widthFt!), source: 'estimated' }

  const estimate = roomForSeats(seats.value)
  const lengthFt: Sourced<number> = hasSize
    ? { value: input.lengthFt!, source: 'entered' }
    : { value: estimate.lengthFt, source: 'estimated' }
  const widthFt: Sourced<number> = hasSize
    ? { value: input.widthFt!, source: 'entered' }
    : { value: estimate.widthFt, source: 'estimated' }

  if (hasSeats && hasSize) {
    const fits = seatsForRoom(lengthFt.value, widthFt.value)
    if (seats.value > fits) {
      warnings.push(
        `${seats.value} seats in a ${lengthFt.value}×${widthFt.value} ft room is tight: about ${fits} fit comfortably.`,
      )
    }
  }

  const tier = tierForSeats(seats.value)
  if (seats.value > tier.maxSeats) {
    warnings.push(`More than ${tier.maxSeats} seats is beyond the rooms AVRoomie plans for in v1.`)
  }
  if (!tier.displays.includes(input.displays)) {
    warnings.push(`${tier.label} rooms usually have ${tier.displays.join(' or ')} display(s).`)
  }

  const table = tableForSeats(seats.value)
  const reasons = [
    `${seats.value} seats → ${tier.label} tier (${tier.minSeats}–${tier.maxSeats} seats).`,
    tier.micPods > 0
      ? `${tier.micPods} table mic pod${tier.micPods > 1 ? 's' : ''} to reach the far end of the table.`
      : 'The video bar’s built-in mics should cover the table; no extra mic pods.',
    `Farthest seat is about ${Math.round(ASSUMPTIONS.frontGapFt + table.lengthFt)} ft from the display wall.`,
    input.mode === 'MTR'
      ? 'MTR: the room runs Microsoft Teams on its own; a touch controller sits on the table.'
      : 'BYOD: people connect their laptop with one USB-C cable at the table.',
  ]

  return {
    tier,
    seats,
    lengthFt,
    widthFt,
    table: { ...table, frontGapFt: ASSUMPTIONS.frontGapFt },
    micPods: tier.micPods,
    warnings,
    reasons,
  }
}
