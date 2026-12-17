// Isometric room illustration, generated from the room plan (no images, no 3D library).
// World units are feet: x across the display wall, y away from it (room length), z up.
// Painter's order is explicit: walls, wall items, floor, far chairs, table, table items, near chairs, glass.
import type { CSSProperties } from 'react'
import { frameOnFloor } from './engine/camera'
import { ASSUMPTIONS, tableConnFt, type Mode, type RoomPlan } from './engine/layout'

type P3 = [number, number, number]
interface Shape {
  pts: P3[]
  fill?: string
  stroke?: string
  width?: number
  dash?: string
  opacity?: number
  /** Animation group: 'rise' for walls, 'pop' for objects. */
  anim?: 'rise' | 'pop'
  delay?: number
  closed?: boolean
}

const C = Math.cos(Math.PI / 6)
const S = Math.sin(Math.PI / 6)
const project = ([x, y, z]: P3): [number, number] => [(x - y) * C, (x + y) * S - z]

const WALL_H = 8.5

/** Wall fabric colours per tier (our own palette). */
export const TIER_COLOURS: Record<string, { wall: string; wallSide: string; seat: string }> = {
  huddle: { wall: '#d9b48f', wallSide: '#c99f78', seat: '#d98b6a' },
  small: { wall: '#b5726b', wallSide: '#a3625b', seat: '#a8a4b0' },
  medium: { wall: '#9fb3c8', wallSide: '#8ca1b7', seat: '#b9c2cc' },
  large: { wall: '#8fae9c', wallSide: '#7c9b89', seat: '#a9c7bd' },
}

const shade = {
  wood: '#dcc6a6',
  woodDark: '#c8ae8a',
  white: '#f7f7f5',
  whiteSide: '#e6e6e2',
  whiteDark: '#d6d6d1',
  screen: '#20242b',
  screenEdge: '#111318',
  bar: '#2c3038',
  frame: '#3a3f47',
  floor: '#eceae6',
  shadow: 'rgba(40, 40, 50, 0.16)',
  metal: '#7d838c',
}

/** Box from (x,y,z) with size (dx,dy,dz); returns the three visible faces. */
function box(x: number, y: number, z: number, dx: number, dy: number, dz: number, top: string, front: string, side: string, extra: Partial<Shape> = {}): Shape[] {
  const X = x + dx
  const Y = y + dy
  const Z = z + dz
  return [
    { pts: [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], fill: front, ...extra }, // faces +y
    { pts: [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], fill: side, ...extra }, // faces +x
    { pts: [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], fill: top, ...extra },
  ]
}

function circle(cx: number, cy: number, z: number, r: number, n = 28): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]
  })
}

/** Superellipse table top: n≈2 is an oval (huddle), n≈7 is a standard rectangular table with rounded corners. */
function tableOutline(cx: number, cy: number, halfW: number, halfL: number, n: number, steps = 64): [number, number][] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const along = Math.sign(s) * Math.abs(s) ** (2 / n)
    const boat = 0.96 + 0.04 * Math.cos(along * (Math.PI / 2)) // nearly straight sides, like a standard table
    return [cx + Math.sign(c) * Math.abs(c) ** (2 / n) * halfW * boat, cy + along * halfL]
  })
}

function chair(x: number, y: number, facing: 1 | -1, seat: string, delay: number): Shape[] {
  const out: Shape[] = []
  const pop = { anim: 'pop' as const, delay }
  // Five-star base with casters
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3
    const tip: P3 = [x + Math.cos(a) * 0.95, y + Math.sin(a) * 0.95, 0.15]
    out.push({ pts: [[x, y, 0.3], tip], stroke: shade.frame, width: 0.09, ...pop })
    out.push({ pts: circle(tip[0], tip[1], 0.06, 0.08, 8), fill: '#2a2d33', ...pop })
  }
  out.push(...box(x - 0.08, y - 0.08, 0.3, 0.16, 0.16, 1.05, shade.metal, shade.metal, '#5f656d', pop))
  // Seat
  out.push(...box(x - 0.8, y - 0.8, 1.35, 1.6, 1.6, 0.28, seat, darken(seat, 0.1), darken(seat, 0.18), pop))
  // Back, on the side away from the table
  const bx = facing === 1 ? x - 0.92 : x + 0.66
  out.push(...box(bx, y - 0.72, 1.75, 0.26, 1.44, 1.55, darken(seat, -0.05), darken(seat, 0.06), darken(seat, 0.14), pop))
  return out
}

function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - amount))))
  const r = f(n >> 16)
  const g = f((n >> 8) & 255)
  const b = f(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export interface SceneProps {
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  /** Display width in feet from the sizing rule. */
  displayWidthFt: number
  displayHeightFt: number
  micPodPositionsFt?: number[]
  barRangeFt?: number | null
  /** The bar camera's horizontal field of view, degrees. */
  cameraHfovDeg?: number | null
  podRangeFt?: number | null
  showCoverage?: boolean
  animate?: boolean
  /** Draw a laptop with its USB-C cable to the table connection. */
  laptop?: boolean
  className?: string
  title?: string
}

export function RoomScene({
  plan,
  mode,
  displays,
  displayWidthFt,
  displayHeightFt,
  micPodPositionsFt = [],
  barRangeFt = null,
  cameraHfovDeg = null,
  podRangeFt = null,
  showCoverage = true,
  animate = true,
  laptop = false,
  className,
  title,
}: SceneProps) {
  const L = plan.lengthFt.value
  const W = plan.widthFt.value
  const t = plan.table
  const colours = TIER_COLOURS[plan.tier.id] ?? TIER_COLOURS.medium
  const cx = W / 2
  const shapes: Shape[] = []
  const wallRise = { anim: 'rise' as const, delay: 0 }

  // Floor and walls (back wall carries the displays, left wall runs the length of the room)
  shapes.push({ pts: [[0, 0, 0], [W, 0, 0], [W, L, 0], [0, L, 0]], fill: shade.floor, anim: 'pop', delay: 0 })
  shapes.push(...box(-0.35, -0.35, 0, 0.35, L + 0.35, WALL_H, shade.frame, colours.wallSide, colours.wallSide, wallRise))
  shapes.push(...box(0, -0.35, 0, W, 0.35, WALL_H, shade.frame, colours.wall, colours.wall, wallRise))
  // Panel seams
  for (let x = 4; x < W - 0.5; x += 4) shapes.push({ pts: [[x, 0, 0.2], [x, 0, WALL_H]], stroke: darken(colours.wall, 0.08), width: 0.05, ...wallRise })
  for (let y = 4; y < L - 0.5; y += 4) shapes.push({ pts: [[0, y, 0.2], [0, y, WALL_H]], stroke: darken(colours.wallSide, 0.08), width: 0.05, ...wallRise })

  // Wood accent wall behind the displays
  const dispW = displayWidthFt
  const totalDisp = displays * dispW + (displays - 1) * 0.35
  const accentW = Math.min(W - 0.6, totalDisp + 2.4)
  shapes.push(...box(cx - accentW / 2, 0, 0, accentW, 0.08, WALL_H, shade.woodDark, shade.wood, shade.woodDark, { anim: 'rise', delay: 150 }))
  for (let x = cx - accentW / 2 + 0.6; x < cx + accentW / 2; x += 0.6) {
    shapes.push({ pts: [[x, 0.08, 0.1], [x, 0.08, WALL_H - 0.1]], stroke: shade.woodDark, width: 0.03, anim: 'rise', delay: 150 })
  }

  // Whiteboard on the side wall
  const wbLen = Math.min(6, L * 0.35)
  const wbY = Math.min(L * 0.5, L - wbLen - 1)
  shapes.push(...box(0, wbY, 3, 0.06, wbLen, 3.2, shade.whiteSide, shade.whiteDark, shade.white, { anim: 'pop', delay: 250 }))

  // Floating credenza under the displays
  const credW = Math.min(W - 1.2, Math.max(totalDisp + 0.6, 4))
  shapes.push(...box(cx - credW / 2, 0.08, 1.1, credW, 1.3, 1.25, shade.white, shade.whiteSide, shade.whiteDark, { anim: 'pop', delay: 300 }))
  for (let x = cx - credW / 2 + 0.25; x < cx + credW / 2 - 0.1; x += 0.25) {
    shapes.push({ pts: [[x, 1.38, 1.2], [x, 1.38, 2.25]], stroke: shade.whiteDark, width: 0.03, anim: 'pop', delay: 300 })
  }

  // Displays (bottom at 51" AFF) and the video bar (lens at 48")
  const bottom = 51 / 12
  const xs = displays === 1 ? [cx] : [cx - dispW / 2 - 0.18, cx + dispW / 2 + 0.18]
  xs.forEach((x, i) => {
    shapes.push(...box(x - dispW / 2, 0.08, bottom, dispW, 0.14, displayHeightFt, shade.screenEdge, shade.screen, shade.screenEdge, { anim: 'pop', delay: 380 + i * 80 }))
    // Glass reflection
    shapes.push({
      pts: [[x - dispW / 2 + dispW * 0.55, 0.23, bottom + displayHeightFt], [x + dispW / 2, 0.23, bottom + displayHeightFt], [x + dispW / 2, 0.23, bottom + displayHeightFt * 0.45]],
      fill: 'rgba(255,255,255,0.07)',
      anim: 'pop',
      delay: 380 + i * 80,
    })
  })
  shapes.push(...box(cx - 1.6, 0.1, 48 / 12 - 0.17, 3.2, 0.32, 0.34, '#3a3f48', shade.bar, '#1d2026', { anim: 'pop', delay: 460 }))

  // Camera field of view on the floor (violet, dashed edge)
  if (showCoverage && cameraHfovDeg) {
    const pts = frameOnFloor(cx, 0.4, W, L, cameraHfovDeg).map(([x, y]) => [x, y, 0.015] as P3)
    shapes.push({ pts, fill: 'rgba(139, 92, 246, 0.07)', stroke: 'rgba(139, 92, 246, 0.55)', width: 0.05, dash: '0.25 0.2', anim: 'pop', delay: 500 })
  }

  // Mic coverage on the floor
  if (showCoverage && barRangeFt) {
    const arc: P3[] = [[cx, 0.4, 0.02]]
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI
      arc.push([clamp(cx + Math.cos(a) * barRangeFt, 0, W), clamp(0.4 + Math.sin(a) * barRangeFt, 0, L), 0.02])
    }
    shapes.push({ pts: arc, fill: 'rgba(246, 166, 72, 0.07)', stroke: 'rgba(214, 130, 40, 0.6)', width: 0.06, dash: '0.3 0.2', anim: 'pop', delay: 520 })
  }
  if (showCoverage && podRangeFt) {
    micPodPositionsFt.forEach((y) => {
      const pts = circle(cx, y, 0.02, podRangeFt, 48).map(([a, b, c]) => [clamp(a, 0, W), clamp(b, 0, L), c] as P3)
      shapes.push({ pts, fill: 'rgba(246, 166, 72, 0.06)', stroke: 'rgba(214, 130, 40, 0.5)', width: 0.05, dash: '0.3 0.2', anim: 'pop', delay: 560 })
    })
  }

  // Table geometry
  const tableTop = 2.45
  const halfW = t.widthFt / 2
  const halfL = t.lengthFt / 2
  const tcy = t.frontGapFt + halfL
  const seats = plan.seats.value
  const outline = tableOutline(cx, tcy, halfW, halfL, seats <= 4 ? 2.4 : 7)
  shapes.push({ pts: outline.map(([x, y]) => [x + 0.35, y + 0.35, 0.01] as P3), fill: shade.shadow, anim: 'pop', delay: 520 })

  // Chairs on the far side (smaller x) are drawn before the table, near-side chairs after it
  const left = Math.ceil(seats / 2)
  const right = seats - left
  const seatY = (i: number) => t.frontGapFt + ASSUMPTIONS.tableEndFt / 2 + ASSUMPTIONS.seatWidthFt * (i + 0.5)
  const chairOffset = halfW + 1.05
  const farChairs: Shape[] = []
  const nearChairs: Shape[] = []
  for (let i = 0; i < left; i++) farChairs.push(...chair(cx - chairOffset, seatY(i), 1, colours.seat, 640 + i * 55))
  for (let i = 0; i < right; i++) nearChairs.push(...chair(cx + chairOffset, seatY(i), -1, colours.seat, 700 + i * 55))
  shapes.push(...farChairs)

  // Pedestals
  const pedCount = Math.max(1, Math.round(t.lengthFt / 7))
  for (let i = 0; i < pedCount; i++) {
    const py = t.frontGapFt + (t.lengthFt * (i + 0.5)) / pedCount
    shapes.push(...box(cx - halfW * 0.35, py - 0.6, 0, halfW * 0.7, 1.2, tableTop - 0.12, '#3b3f46', '#30343a', '#26292e', { anim: 'pop', delay: 560 }))
  }

  // Table edge (faces turned toward the viewer) and top
  const edge: Shape[] = []
  for (let i = 0; i < outline.length; i++) {
    const [x1, y1] = outline[i]
    const [x2, y2] = outline[(i + 1) % outline.length]
    // Outward normal for a counter-clockwise outline; keep edges facing +x/+y
    const nx = y2 - y1
    const ny = -(x2 - x1)
    if (nx + ny > 0) {
      edge.push({ pts: [[x1, y1, tableTop - 0.14], [x2, y2, tableTop - 0.14], [x2, y2, tableTop], [x1, y1, tableTop]], fill: '#d9dbdd', stroke: '#d9dbdd', width: 0.02, anim: 'pop', delay: 600 })
    }
  }
  shapes.push(...edge)
  shapes.push({ pts: outline.map(([x, y]) => [x, y, tableTop] as P3), fill: '#fbfbfb', stroke: '#e4e5e7', width: 0.03, anim: 'pop', delay: 600 })

  // Table devices: USB-C cubby, touch controller (MTR), mic pods
  const cubbyY = tableConnFt(t)
  shapes.push(...box(cx - 0.35, cubbyY - 0.2, tableTop, 0.7, 0.4, 0.04, '#5b6af0', '#4b58c9', '#3f4bb0', { anim: 'pop', delay: 760 }))
  if (mode === 'MTR') {
    shapes.push(...box(cx - 0.45, cubbyY + 0.6, tableTop, 0.9, 0.6, 0.18, '#22262d', '#2e333b', '#1a1d22', { anim: 'pop', delay: 780 }))
  }
  if (laptop) {
    // Laptop on the near (right) side: keyboard toward the chair, lid on the table-centre edge. USB-C cable to the cubby.
    const lx = cx + t.widthFt * 0.22
    const ly = cubbyY + 0.15
    const z = tableTop + 0.02
    shapes.push({ pts: [[lx + 0.3, ly - 0.55, z], [lx + 0.25, ly - 0.85, z], [cx + 0.6, cubbyY - 0.45, z], [cx + 0.35, cubbyY, z + 0.02]], stroke: '#1f2227', width: 0.05, closed: false, anim: 'pop', delay: 840 })
    shapes.push(...box(lx, ly - 0.55, z, 0.75, 1.1, 0.05, '#c9ccd2', '#b3b7be', '#a2a6ad', { anim: 'pop', delay: 820 }))
    shapes.push({ pts: [[lx + 0.12, ly - 0.45, z + 0.06], [lx + 0.55, ly - 0.45, z + 0.06], [lx + 0.55, ly + 0.45, z + 0.06], [lx + 0.12, ly + 0.45, z + 0.06]], fill: '#2a2e35', anim: 'pop', delay: 820 })
    shapes.push({ pts: [[lx, ly - 0.55, z + 0.05], [lx, ly + 0.55, z + 0.05], [lx - 0.22, ly + 0.55, z + 0.78], [lx - 0.22, ly - 0.55, z + 0.78]], fill: '#b3b7be', stroke: '#9a9ea6', width: 0.02, anim: 'pop', delay: 830 })
  }
  micPodPositionsFt.forEach((y, i) => {
    shapes.push({ pts: circle(cx, y, tableTop + 0.06, 0.38, 20), fill: '#3a3e46', stroke: '#24272c', width: 0.03, anim: 'pop', delay: 800 + i * 60 })
    shapes.push({ pts: circle(cx, y, tableTop + 0.07, 0.1, 10), fill: '#f6a648', anim: 'pop', delay: 800 + i * 60 })
  })

  shapes.push(...nearChairs)

  // Glass partition at the open corner
  const gl = Math.min(3, L * 0.25)
  shapes.push({ pts: [[W, 0, 0], [W, gl, 0], [W, gl, WALL_H], [W, 0, WALL_H]], fill: 'rgba(170, 200, 215, 0.22)', stroke: shade.frame, width: 0.12, anim: 'rise', delay: 120 })

  // Fit the drawing
  const projected = shapes.map((s) => s.pts.map(project))
  const all = projected.flat()
  const minX = Math.min(...all.map((p) => p[0]))
  const maxX = Math.max(...all.map((p) => p[0]))
  const minY = Math.min(...all.map((p) => p[1]))
  const maxY = Math.max(...all.map((p) => p[1]))
  const pad = 1.2

  return (
    <svg
      className={`scene ${animate ? 'animated' : ''} ${className ?? ''}`}
      viewBox={`${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`}
      role="img"
      aria-label={title ?? `Illustration of a ${plan.tier.label.toLowerCase()} room with ${seats} seats`}
    >
      {shapes.map((s, i) => {
        const pts = projected[i].map((p) => p.join(',')).join(' ')
        const style = { '--d': `${s.delay ?? 0}ms` } as CSSProperties
        const cls = s.anim ? `a-${s.anim}` : undefined
        return s.pts.length === 2 || (s.fill === undefined && s.closed === false) ? (
          <polyline key={i} points={pts} fill="none" stroke={s.stroke} strokeWidth={s.width ?? 0.05} strokeLinecap="round" className={cls} style={style} />
        ) : (
          <polygon
            key={i}
            points={pts}
            fill={s.fill ?? 'none'}
            stroke={s.stroke ?? s.fill}
            strokeWidth={s.width ?? 0.015}
            strokeDasharray={s.dash}
            strokeLinejoin="round"
            opacity={s.opacity}
            className={cls}
            style={style}
          />
        )
      })}
    </svg>
  )
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
