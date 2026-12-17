// Room layout engine: pure functions, no UI imports.
// Turns user input (seats and/or room size) into a room plan with tier, table and device positions.
import tierData from '../../data/room-tiers.json'
import { wallForDisplaysFt } from './display'
import { dims, len, type Units } from './units'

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
  /** Units for lengths in the warnings and reasons (input lengths are always feet). */
  units?: Units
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

// Layout assumptions. No manufacturer publishes these. They were checked against the room sizes HP Poly publishes
// per bar class (series page, 2026-12-11); estimated rooms are labelled as estimates, not exact calibration:
//   15 x 10 ft (X32, huddle/small) -> 4 seats; 20 x 15 ft (X52, medium) -> 8; 28 x 15 ft (X72, large) -> 16.
// Still assumptions: adjust from field experience.
export const ASSUMPTIONS = {
  seatWidthFt: 2.5, // table edge per person
  tableEndFt: 1, // extra table length beyond the seats
  narrowTableFt: 3.5, // table width for 6 seats or fewer
  wideTableFt: 4.5,
  sideClearanceFt: 3, // table edge to side wall (chair + walkway)
  backClearanceFt: 3, // table end to back wall
  // Display wall to the table end. Microsoft puts the camera about 1.5 m (≈ 4.9 ft) from the front of the table so
  // everyone is in view; the lens sits about 0.3 ft off the wall, so 5.25 ft (site review 2). Was 4 ft.
  frontGapFt: 5.25,
  // Tightest gap AVRoomie will draw when an entered room is short. Also used to estimate how many seats a room fits,
  // which keeps the HP Poly calibration above (the camera check then flags the short setback).
  minFrontGapFt: 4,
}

/** Microsoft Teams Rooms guidance: camera about 1.5 m from the front of the table. */
export const CAMERA_TABLE_SETBACK_FT = 1.5 * 3.28084
export const CAMERA_SETBACK_SOURCE = 'https://learn.microsoft.com/en-us/training/modules/plan-microsoft-teams-rooms-surface-hub/5-understand-teams-accessories-components-peripherals'

/** Distance from the display wall to the table USB-C box; the touch controller sits just behind it. */
export const tableConnFt = (table: { lengthFt: number; frontGapFt: number }) => table.frontGapFt + table.lengthFt * 0.25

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
  const usableLength = lengthFt - ASSUMPTIONS.minFrontGapFt - ASSUMPTIONS.backClearanceFt - ASSUMPTIONS.tableEndFt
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
  const table = tableForSeats(seats.value)
  // An entered room that is too short for the full setback pulls the table toward the display (never closer than
  // minFrontGapFt); the camera check then says so.
  const frontGapFt = hasSize
    ? Math.min(ASSUMPTIONS.frontGapFt, Math.max(ASSUMPTIONS.minFrontGapFt, input.lengthFt! - table.lengthFt - ASSUMPTIONS.backClearanceFt))
    : ASSUMPTIONS.frontGapFt
  const farthestFt = frontGapFt + table.lengthFt
  // Two displays can need a wider wall than the table does; an estimated room grows to hold them.
  const displayWallFt = input.displays === 2 ? wallForDisplaysFt(farthestFt, 2) : 0
  const lengthFt: Sourced<number> = hasSize
    ? { value: input.lengthFt!, source: 'entered' }
    : { value: estimate.lengthFt, source: 'estimated' }
  const widthFt: Sourced<number> = hasSize
    ? { value: input.widthFt!, source: 'entered' }
    : { value: Math.max(estimate.widthFt, displayWallFt), source: 'estimated' }

  if (hasSeats && hasSize) {
    const fits = seatsForRoom(lengthFt.value, widthFt.value)
    if (seats.value > fits) {
      warnings.push(
        `${seats.value} seats in a ${dims(lengthFt.value, widthFt.value, input.units)} room is tight: about ${fits} fit comfortably.`,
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

  const reasons = [
    `${seats.value} seats → ${tier.label} tier (${tier.minSeats}–${tier.maxSeats} seats).`,
    ...(hasSize ? [] : ['Room size is an estimate from AVRoomie\'s layout rules, not exact manufacturer calibration: enter your real room size.']),
    `Farthest seat is about ${len(Math.round(farthestFt), input.units)} from the display wall.`,
    ...(widthFt.source === 'estimated' && displayWallFt > estimate.widthFt ? ['Room width leaves space for two displays side by side.'] : []),
    input.mode === 'MTR'
      ? 'MTR: the room runs Microsoft Teams on its own; a touch controller sits on the table.'
      : 'BYOD: people connect their laptop with one USB-C cable at the table.',
  ]

  return {
    tier,
    seats,
    lengthFt,
    widthFt,
    table: { ...table, frontGapFt },
    micPods: tier.micPods,
    warnings,
    reasons,
  }
}
