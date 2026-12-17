// Camera coverage: which seats one camera frame takes in, from the bar's published horizontal field of view.
// Same seat layout as the plan view and the 3D room (layout.ts ASSUMPTIONS); the geometry below is an estimate.
import { ASSUMPTIONS, type RoomPlan } from './layout'

/** Lens to display wall (the bar sits on the wall under the display). Estimate. */
export const LENS_FROM_WALL_FT = 0.3
/** Table edge to the centre of a seated person's head. Estimate, between the plan view and 3D chair positions. */
export const HEAD_FROM_TABLE_FT = 1

export interface SeatPoint {
  side: 'left' | 'right'
  /** 1 = nearest the display wall. */
  n: number
  /** Across the room from the bar's centre line, feet (left negative). */
  xFt: number
  /** Away from the display wall, feet. */
  yFt: number
}

export function seatPoints(plan: RoomPlan): SeatPoint[] {
  const seats = plan.seats.value
  const left = Math.ceil(seats / 2)
  const x = plan.table.widthFt / 2 + HEAD_FROM_TABLE_FT
  const y = (i: number) => plan.table.frontGapFt + ASSUMPTIONS.tableEndFt / 2 + ASSUMPTIONS.seatWidthFt * (i + 0.5)
  return [
    ...Array.from({ length: left }, (_, i): SeatPoint => ({ side: 'left', n: i + 1, xFt: -x, yFt: y(i) })),
    ...Array.from({ length: seats - left }, (_, i): SeatPoint => ({ side: 'right', n: i + 1, xFt: x, yFt: y(i) })),
  ]
}

/** Angle off the camera's centre line, degrees. */
export const offAxisDeg = (s: SeatPoint) => (Math.atan2(Math.abs(s.xFt), s.yFt - LENS_FROM_WALL_FT) * 180) / Math.PI

export interface CameraFrame {
  hfovDeg: number
  /** Seats whose head is outside the frame (always the ones nearest the display). */
  outside: SeatPoint[]
  /** Widest field of view the seats need, degrees: the nearest seats set it. */
  neededDeg: number
}

/** Lens to the front (display end) of the table, feet. */
export const cameraToTableFt = (plan: RoomPlan) => plan.table.frontGapFt - LENS_FROM_WALL_FT

export function cameraFrame(plan: RoomPlan, hfovDeg: number): CameraFrame {
  const seats = seatPoints(plan)
  const neededDeg = Math.ceil(2 * Math.max(...seats.map(offAxisDeg)))
  return { hfovDeg, outside: seats.filter((s) => offAxisDeg(s) > hfovDeg / 2), neededDeg }
}

/**
 * The camera's view across the floor, as a polygon for the plan and 3D views: from the lens to where the edges of
 * the frame meet the walls. Room coordinates in feet: x across (0 = left wall), y away from the display wall.
 */
export function frameOnFloor(lensX: number, lensY: number, roomW: number, roomL: number, hfovDeg: number, steps = 36): [number, number][] {
  const half = (hfovDeg / 2) * (Math.PI / 180)
  const pts: [number, number][] = [[lensX, lensY]]
  for (let i = 0; i <= steps; i++) {
    const a = -half + (2 * half * i) / steps
    const dx = Math.sin(a)
    const dy = Math.cos(a)
    // Distance along the ray to the first wall it meets (back wall, or a side wall)
    const toBack = (roomL - lensY) / dy
    const toSide = dx === 0 ? Infinity : dx > 0 ? (roomW - lensX) / dx : -lensX / dx
    const t = Math.min(toBack, toSide)
    pts.push([lensX + dx * t, lensY + dy * t])
  }
  return pts
}
