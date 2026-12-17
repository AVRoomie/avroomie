// Top-down floor plan drawn from a RoomPlan. Display wall at the top, table running away from it.
import type { RoomPlan } from './engine/layout'
import { ASSUMPTIONS, tableConnFt } from './engine/layout'
import { frameOnFloor } from './engine/camera'
import { len, type Units } from './engine/units'
import type { Coverage } from './engine/recommend'

const PX = 24 // pixels per foot
const MARGIN = 2.5 // feet of empty space around the room for labels

interface Props {
  plan: RoomPlan
  displays: 1 | 2
  mode: 'BYOD' | 'MTR'
  /** Mic coverage of the selected setup: bar pickup range and pod positions. */
  coverage?: Coverage
  /** Real display width from the sizing rule; drawn generic when omitted. */
  displayWidthFt?: number
  units?: Units
}

export function RoomPlanView({ plan, displays, mode, coverage, displayWidthFt, units = 'ft' }: Props) {
  const roomL = plan.lengthFt.value
  const roomW = plan.widthFt.value
  const { table } = plan
  const drawW = Math.max(roomW, table.widthFt + 2)
  const drawL = Math.max(roomL, table.frontGapFt + table.lengthFt + 1)
  const vbW = (drawW + MARGIN * 2 + 2.5) * PX // extra room on the right for the mic range label
  const vbH = (drawL + MARGIN * 2) * PX

  // Everything below is in feet; f() converts to pixels inside the margin.
  const f = (ft: number) => (ft + MARGIN) * PX
  const cx = drawW / 2
  const tableX = cx - table.widthFt / 2
  const tableY = table.frontGapFt
  const seats = plan.seats.value
  const left = Math.ceil(seats / 2)
  const right = seats - left
  const seatY = (i: number) => tableY + ASSUMPTIONS.tableEndFt / 2 + ASSUMPTIONS.seatWidthFt * (i + 0.5)

  const displayW = displayWidthFt ?? 4.5
  const displayXs = displays === 1 ? [cx] : [cx - displayW / 2 - 0.175, cx + displayW / 2 + 0.175]
  const podYs = coverage?.podPositionsFt ?? []
  const barRange = coverage?.barRangeFt ?? null
  const podRange = coverage?.podRangeFt ?? null
  const cubbyY = tableConnFt(table)
  const hfov = coverage?.cameraHfovDeg ?? null

  return (
    <svg className="plan" viewBox={`0 0 ${vbW} ${vbH}`} role="img" aria-label="Top-down room plan">
      <defs>
        <pattern id="grid" width={PX} height={PX} patternUnits="userSpaceOnUse">
          <path d={`M ${PX} 0 L 0 0 0 ${PX}`} className="grid-line" />
        </pattern>
      </defs>
      <rect width={vbW} height={vbH} fill="url(#grid)" />

      {/* Room walls */}
      <rect x={f(0)} y={f(0)} width={roomW * PX} height={roomL * PX} className="wall" />
      <text x={f(roomW / 2)} y={f(0) - 10} className="dim">
        {units === 'm' ? len(roomW, 'm') : `${roomW.toFixed(1)} ft`}
      </text>
      <text x={f(0) - 10} y={f(roomL / 2)} className="dim" transform={`rotate(-90 ${f(0) - 10} ${f(roomL / 2)})`}>
        {units === 'm' ? len(roomL, 'm') : `${roomL.toFixed(1)} ft`}
      </text>

      {/* Display wall: displays and the video bar under them */}
      {displayXs.map((x) => (
        <rect key={x} x={f(x - displayW / 2)} y={f(0.15)} width={displayW * PX} height={0.35 * PX} className="display" />
      ))}
      <rect x={f(cx - 1.4)} y={f(0.7)} width={2.8 * PX} height={0.3 * PX} rx={3} className="bar" />
      <text x={f(cx)} y={f(1.6)} className="label">
        {displays === 2 ? 'Displays' : 'Display'} + video bar
      </text>

      {/* Mic pickup: the bar's published range, and each pod's when published. Clipped to the room. */}
      <clipPath id="room-clip">
        <rect x={f(0)} y={f(0)} width={roomW * PX} height={roomL * PX} />
      </clipPath>
      <g clipPath="url(#room-clip)">
        {/* Camera: the bar's published horizontal field of view, from the lens to the walls */}
        {hfov !== null && (
          <polygon points={frameOnFloor(cx, 1, roomW, roomL, hfov).map(([x, y]) => `${f(x)},${f(y)}`).join(' ')} className="fov">
            <title>Camera view: {hfov}° horizontal</title>
          </polygon>
        )}
        {barRange !== null && <circle cx={f(cx)} cy={f(0.85)} r={barRange * PX} className="pickup" />}
        {podRange !== null && podYs.map((y) => <circle key={y} cx={f(cx)} cy={f(y)} r={podRange * PX} className="pickup pod-pickup" />)}
      </g>
      {barRange !== null && barRange < drawL && (
        <text x={f(roomW) + 6} y={f(barRange + 0.85)} className="label range-label">
          ◂ bar mics {len(barRange, units)}
        </text>
      )}

      {/* Table and chairs */}
      <rect x={f(tableX)} y={f(tableY)} width={table.widthFt * PX} height={table.lengthFt * PX} rx={6} className="table" />
      {Array.from({ length: left }, (_, i) => (
        <circle key={`l${i}`} cx={f(tableX - 0.9)} cy={f(seatY(i))} r={0.7 * PX} className="chair" />
      ))}
      {Array.from({ length: right }, (_, i) => (
        <circle key={`r${i}`} cx={f(tableX + table.widthFt + 0.9)} cy={f(seatY(i))} r={0.7 * PX} className="chair" />
      ))}

      {/* Table devices */}
      <rect x={f(cx - 0.35)} y={f(cubbyY - 0.25)} width={0.7 * PX} height={0.5 * PX} rx={2} className="cubby" />
      <text x={f(cx)} y={f(cubbyY + 0.8)} className="label">
        USB-C
      </text>
      {mode === 'MTR' && (
        <>
          <rect x={f(cx - 0.4)} y={f(cubbyY + 1.3)} width={0.8 * PX} height={0.55 * PX} rx={3} className="tablet" />
          <text x={f(cx)} y={f(cubbyY + 2.5)} className="label">
            Touch
          </text>
        </>
      )}
      {podYs.map((y) => (
        <g key={y}>
          <circle cx={f(cx)} cy={f(y)} r={0.32 * PX} className="pod" />
          <text x={f(cx)} y={f(y + 0.9)} className="label">
            Mic
          </text>
        </g>
      ))}
    </svg>
  )
}
