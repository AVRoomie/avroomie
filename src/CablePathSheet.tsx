// AV-202 cable path: the default table-to-wall route on a plan, its length build-up, the cables that follow it,
// and the other routes an integrator might choose, each with a small side section and its estimated length.
import { pathStartFt, ROUTE_ASSUMPTIONS, type RouteId } from './engine/cablePath'
import { displayDimensions } from './engine/display'
import type { RoomPlan } from './engine/layout'
import type { RouteCheck, Schematic } from './engine/schematic'

const PATH = '#0c8a80'

export function CablePathSheet({ s, plan }: { s: Schematic; plan: RoomPlan }) {
  const def = s.routes[0]
  const pathCables = s.cables.filter((c) => s.pathCables.includes(c.id))
  const name = (tag: string) => s.devices.find((d) => d.tag === tag)?.title ?? tag
  return (
    <div className="cable-path">
      <div className="cp-top">
        <figure>
          <PlanView s={s} plan={plan} />
          <figcaption>
            <span className="callout">1</span> CABLE PATH PLAN <small>Default route: {def.name.replace(' (default)', '')}. Table connection to the box behind the display.</small>
          </figcaption>
        </figure>
        <div className="schedules">
          <div>
            <h4>Default route: length build-up</h4>
            <table>
              <tbody>
                {def.segments.map((g) => (
                  <tr key={g.label}>
                    <td>{g.label}</td>
                    <td className="num">{g.ft.toFixed(1)} ft</td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Estimated cable run (rounded up)</td>
                  <td className="num">≈ {def.lengthFt} ft</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div>
            <h4>Cables in this path</h4>
            {pathCables.length === 0 ? (
              <p>No cables run between the table and the display wall in this setup.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>From → To</th>
                    <th>Cable type</th>
                    <th>Est. length</th>
                    <th>Stated limit</th>
                  </tr>
                </thead>
                <tbody>
                  {pathCables.map((c) => (
                    <tr key={c.id}>
                      <td>{c.id}</td>
                      <td>
                        {name(c.from.tag)} → {name(c.to.tag)}
                      </td>
                      <td>{c.type}</td>
                      <td>{c.to.tag === 'NET-01' ? `≈ ${def.lengthFt} ft to the wall, then to the closet` : c.lengthFt !== null ? `≈ ${c.lengthFt} ft` : '—'}</td>
                      <td>{c.maxFt !== undefined ? `${Math.floor(c.maxFt)} ft` : 'Not stated'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div>
            <h4>Assumptions</h4>
            <ol className="gen-notes">
              <li>Lengths are estimates from the room plan, rounded up to the next foot. Field verify before ordering.</li>
              <li>
                Table height {ROUTE_ASSUMPTIONS.tableHeightFt} ft; {ROUTE_ASSUMPTIONS.serviceLoopFt / 2} ft service loop at each end; raised floor cavity{' '}
                {ROUTE_ASSUMPTIONS.raisedFloorFt} ft; poke-thru {ROUTE_ASSUMPTIONS.floorBelowFt} ft down and back up through the floor below.
              </li>
              <li>The floor box sits under the table connection, on the table's centre line. Route cables inside the table base.</li>
              <li>Keep power and low-voltage cables in separate conduits or raceway compartments. Provide pull string in all conduit.</li>
            </ol>
          </div>
        </div>
      </div>

      <div>
        <h4 className="cp-h">
          <span className="callout">2</span> ROUTE OPTIONS <small>Same room, other ways to get from the table to the display wall. The cable schedule uses the default route.</small>
        </h4>
        <div className="cp-options">
          {s.routes.map((r) => (
            <RouteCard key={r.id} r={r} plan={plan} boxAffIn={s.elevation.boxAffIn} ceilingAffIn={s.elevation.ceilingAffIn} />
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- plan view (top down, display wall at the top) ---------- */

function PlanView({ s, plan }: { s: Schematic; plan: RoomPlan }) {
  const L = plan.lengthFt.value
  const W = plan.widthFt.value
  const t = plan.table
  const conn = pathStartFt(plan)
  const k = Math.min(560 / W, 440 / L) // px per foot
  const ox = 100
  const oy = 40
  const x = (ft: number) => ox + ft * k
  const y = (ft: number) => oy + ft * k
  const cx = W / 2
  const dispW = displayDimensions(s.display.sizeIn).widthIn / 12
  const dispXs = s.display.count === 1 ? [cx] : [cx - dispW / 2 - 0.17, cx + dispW / 2 + 0.17]
  const r = s.routes[0]
  // Devices at each end of the path, tagged so they can be found on AV-102
  const tagsIn = (zone: string, skip: RegExp) =>
    s.devices
      .filter((d) => d.zone === zone && !skip.test(d.tag))
      .map((d) => d.tag)
      .join(', ')
  const underTable = tagsIn('below-table', /^$/)
  const atWall = tagsIn('display-wall', /^(VB|MON)-/)
  return (
    <svg viewBox={`0 0 ${x(W) + 170} ${y(L) + 40}`} width="100%" className="cp-plan">
      <rect x={x(0)} y={y(0)} width={W * k} height={L * k} className="wall-face" />
      <line x1={x(0)} y1={y(0)} x2={x(W)} y2={y(0)} className="wall-thick" />
      <text x={x(cx)} y={y(0) - 22} className="note">
        DISPLAY WALL
      </text>
      {dispXs.map((dx) => (
        <rect key={dx} x={x(dx - dispW / 2)} y={y(0) + 2} width={dispW * k} height={4} className="bar-face" />
      ))}
      <rect x={x(cx - t.widthFt / 2)} y={y(t.frontGapFt)} width={t.widthFt * k} height={t.lengthFt * k} rx={10} className="table-plan" />
      <text x={x(cx)} y={y(t.frontGapFt + t.lengthFt * 0.62)} className="note">
        TABLE
      </text>

      {/* Alternative: along the floor to the (left) side wall, then along the walls */}
      <path d={`M ${x(cx)} ${y(conn)} H ${x(0) + 6} V ${y(0) + 8} H ${x(cx) - 14}`} className="alt-route" />
      <text x={x(0) - 10} y={y(conn / 2) - 6} className="note small" textAnchor="end" fill="#868e96">
        ALT: ALONG
      </text>
      <text x={x(0) - 10} y={y(conn / 2) + 8} className="note small" textAnchor="end" fill="#868e96">
        THE WALL
      </text>

      {/* Default route */}
      <line x1={x(cx)} y1={y(conn)} x2={x(cx)} y2={y(0) + 8} stroke={PATH} strokeWidth={5} strokeLinecap="round" />
      <rect x={x(cx) - 9} y={y(conn) - 9} width={18} height={18} className="floor-box" />
      <line x1={x(cx) + 9} y1={y(conn)} x2={x(W) + 8} y2={y(conn)} className="leader" />
      <text x={x(W) + 12} y={y(conn) - 6} className="note left small">
        FLOOR BOX
      </text>
      <text x={x(W) + 12} y={y(conn) + 12} className="note left small">
        UNDER TABLE
      </text>
      {underTable && (
        <text x={x(W) + 12} y={y(conn) + 30} className="note left small" fill="#555">
          {underTable} · AV-102
        </text>
      )}
      <rect x={x(cx) - 9} y={y(0) + 4} width={18} height={10} className="box" />
      <line x1={x(cx) + 9} y1={y(0) + 9} x2={x(W) + 8} y2={y(0) + 30} className="leader" />
      <text x={x(W) + 12} y={y(0) + 24} className="note left small">
        BOX BEHIND
      </text>
      <text x={x(W) + 12} y={y(0) + 42} className="note left small">
        DISPLAY{atWall ? ` (${atWall})` : ''}
      </text>

      {/* Dimension along the floor run, text turned to read along it */}
      <g className="dim">
        <line x1={x(cx) + 22} y1={y(0) + 8} x2={x(cx) + 22} y2={y(conn)} />
        <line x1={x(cx) + 16} y1={y(conn)} x2={x(cx) + 28} y2={y(conn)} />
        <line x1={x(cx) + 16} y1={y(0) + 8} x2={x(cx) + 28} y2={y(0) + 8} />
      </g>
      {/* Its text sits in the margin between the two box labels, clear of the table */}
      <text x={x(W) + 12} y={(y(0) + y(conn)) / 2 + 12} className="note left" fill={PATH}>
        CABLE RUN ≈ {r.lengthFt} FT
      </text>
      <text x={x(W) + 12} y={(y(0) + y(conn)) / 2 + 28} className="note left small">
        {conn.toFixed(1)} FT IN THE FLOOR
      </text>

      <text x={x(0)} y={y(L) + 22} className="note left small">
        ROOM {L} × {W} FT · NORTH NOT SHOWN · NTS
      </text>
    </svg>
  )
}

/* ---------- route option card with a side section ---------- */

function RouteCard({ r, plan, boxAffIn, ceilingAffIn }: { r: RouteCheck; plan: RoomPlan; boxAffIn: number; ceilingAffIn: number }) {
  return (
    <div className={`cp-card${r.isDefault ? ' default' : ''}`}>
      <Section id={r.id} conn={pathStartFt(plan)} box={boxAffIn / 12} ceiling={ceilingAffIn / 12} />
      <div className="cp-card-head">
        <strong>{r.name}</strong>
        <span className="cp-len">≈ {r.lengthFt} ft</span>
      </div>
      <p className="cp-path">{r.path}</p>
      <dl>
        <dt>Needs (by others)</dt>
        <dd>{r.infrastructure.join('; ')}</dd>
        <dt>Good for</dt>
        <dd>{r.goodFor}</dd>
        <dt>Watch out</dt>
        <dd>{r.watchOut}</dd>
        <dt>Cable limits</dt>
        <dd className={r.overLimit.length ? 'warn' : 'ok'}>
          {r.overLimit.length === 0
            ? 'All path cables within their stated limits.'
            : r.overLimit.map((o) => `${o.id} is over its ${Math.floor(o.maxFt)} ft limit${o.fix ? ` (use ${o.fix})` : ''}`).join('; ')}
        </dd>
      </dl>
    </div>
  )
}

/** Side section, display wall on the right: floor, ceiling, table, display and the route line. */
function Section({ id, conn, box, ceiling }: { id: RouteId; conn: number; box: number; ceiling: number }) {
  const A = ROUTE_ASSUMPTIONS
  const zMax = conn + 2
  const W = 230
  const H = 120
  const top = ceiling + 0.8
  const bottom = -A.floorBelowFt - 0.6
  const sx = (W - 20) / zMax
  const sy = (H - 10) / (top - bottom)
  const px = (z: number) => 6 + (zMax - z) * sx
  const py = (h: number) => 5 + (top - h) * sy
  const wallX = px(0)
  const pts: [number, number][] = {
    'floor-box': [
      [conn, A.tableHeightFt],
      [conn, -0.25],
      [0.15, -0.25],
      [0.15, box],
    ],
    'poke-thru': [
      [conn, A.tableHeightFt],
      [conn, -A.floorBelowFt + 0.3],
      [0.15, -A.floorBelowFt + 0.3],
      [0.15, box],
    ],
    'raised-floor': [
      [conn, A.tableHeightFt],
      [conn, -A.raisedFloorFt / 2],
      [0.15, -A.raisedFloorFt / 2],
      [0.15, box],
    ],
    'floor-and-wall': [
      [conn, A.tableHeightFt],
      [conn, 0.12],
      [0.15, 0.12],
      [0.15, box],
    ],
    ceiling: [
      [conn, A.tableHeightFt],
      [conn, ceiling + 0.4],
      [0.15, ceiling + 0.4],
      [0.15, box],
    ],
  }[id] as [number, number][]
  const d = pts.map(([z, h], i) => `${i ? 'L' : 'M'} ${px(z)} ${py(h)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="cp-section">
      {/* ceiling */}
      <line x1={0} y1={py(ceiling)} x2={wallX} y2={py(ceiling)} className="thin dashed" />
      {/* floor and what is under it */}
      {id === 'raised-floor' ? (
        <>
          <line x1={0} y1={py(0)} x2={wallX} y2={py(0)} className="thin" />
          <rect x={0} y={py(-A.raisedFloorFt)} width={wallX} height={5} className="slab" />
        </>
      ) : (
        <rect x={0} y={py(0)} width={wallX} height={id === 'poke-thru' ? 6 : 7} className="slab" />
      )}
      {id === 'poke-thru' && <line x1={0} y1={py(-A.floorBelowFt)} x2={W} y2={py(-A.floorBelowFt)} className="thin dashed" />}
      {/* wall */}
      <rect x={wallX} y={py(top)} width={7} height={py(bottom) - py(top)} className="wall-section" />
      {/* display and table */}
      <rect x={wallX - 3} y={py(box + 1.4)} width={3} height={2.8 * sy} className="display-face" />
      <rect x={px(conn + 1.6)} y={py(A.tableHeightFt)} width={3.2 * sx} height={3} className="table-section" />
      {id === 'ceiling' && <line x1={px(conn)} y1={py(A.tableHeightFt)} x2={px(conn)} y2={py(ceiling)} stroke="#555" strokeWidth={5} />}
      <path d={d} stroke={PATH} strokeWidth={2.6} fill="none" strokeLinejoin="round" strokeDasharray={id === 'floor-and-wall' ? '5 3' : undefined} />
    </svg>
  )
}
