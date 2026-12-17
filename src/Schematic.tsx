// Printable AV drawing set for one setup, in integrator style: single-line diagram, elevation and riser,
// cable schedule with power and data requirements. Opens in its own tab (?view=schematic).
import { useEffect, useState, type CSSProperties } from 'react'
import { CablePathSheet } from './CablePathSheet'
import { displayDimensions } from './engine/display'
import { CAMERA_TABLE_SETBACK_FT, type RoomPlan } from './engine/layout'
import { pathConnection, SIGNAL_LABEL, ZONE_LABEL, ZONES, type Cable, type Device, type Schematic, type Signal } from './engine/schematic'
import './Schematic.css'
import { cameraToTableFt, LENS_FROM_WALL_FT } from './engine/camera'

const COLOR: Record<Signal, string> = {
  video: '#7b2fd0',
  usb: '#2b8a3e',
  network: '#1864ab',
  power: '#d6336c',
  audio: '#e8590c',
}

interface Props {
  s: Schematic
  plan: RoomPlan
  setupName: string
}

/** One revision of the drawing set. Kept in the URL (?revs=A|2026-12-16|Issued for planning;B|…) so a re-print keeps it. */
export interface Revision {
  rev: string
  date: string
  description: string
}

const today = () => new Date().toISOString().slice(0, 10)

export function parseRevisions(param: string | null): Revision[] {
  const revs = (param ?? '')
    .split(';')
    .map((r) => r.split('|'))
    .filter((r) => r.length === 3 && r[0])
    .map(([rev, date, description]) => ({ rev, date, description }))
  return revs.length ? revs : [{ rev: 'A', date: today(), description: 'Issued for planning' }]
}

const formatRevisions = (revs: Revision[]) => revs.map((r) => [r.rev, r.date, r.description.replace(/[|;]/g, ' ')].join('|')).join(';')

/** A → B → … → Z → AA */
const nextRev = (rev: string) => (rev === 'Z' ? 'AA' : rev.length === 1 ? String.fromCharCode(rev.charCodeAt(0) + 1) : `${rev}A`)

interface SheetDef {
  no: string
  title: string
  body: React.ReactNode
}

/** Zoom levels in the full-size sheet viewer; "Fit" (value null) uses the zoom that fits the screen width. */
const VIEW_ZOOMS: { label: string; value: number | null }[] = [
  { label: 'Fit', value: null },
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1 },
]

/** Sheets keep their full drawing width; on screens narrower than that they are scaled down to fit, like a PDF. */
const SHEET_PX = 1500

function useSheetZoom(): number {
  const fit = () => Math.min(1, (window.innerWidth - 16) / (SHEET_PX + 4))
  const [zoom, setZoom] = useState(fit)
  useEffect(() => {
    const onResize = () => setZoom(fit())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return zoom
}

export function SchematicView({ s, plan, setupName }: Props) {
  const [revs, setRevs] = useState(() => parseRevisions(new URLSearchParams(window.location.search).get('revs')))
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    q.set('revs', formatRevisions(revs))
    window.history.replaceState(null, '', `?${q}`)
  }, [revs])
  const sheetZoom = useSheetZoom()
  // On small screens a sheet opens full size in its own view, to pan around and read
  const [openSheet, setOpenSheet] = useState<string | null>(null)
  const [viewZoom, setViewZoom] = useState(0.5)
  const scaled = sheetZoom < 1
  useEffect(() => {
    if (!openSheet) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenSheet(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSheet])
  const current = revs[revs.length - 1]
  const newRevision = () => {
    const description = window.prompt(`Describe revision ${nextRev(current.rev)}:`, 'Revised for review')
    if (description) setRevs([...revs, { rev: nextRev(current.rev), date: today(), description }])
  }

  const sheets: SheetDef[] = [
    { no: 'AV-101', title: 'AV single line diagram', body: <SingleLine s={s} /> },
    ...(s.pathCables.length > 0 ? [{ no: 'AV-102', title: 'Table connection detail', body: <ConnectionDetail s={s} /> }] : []),
    { no: 'AV-201', title: 'AV elevation and cable riser', body: <ElevationAndRiser s={s} plan={plan} bar={setupName} /> },
    { no: 'AV-202', title: 'Cable path and route options', body: <CablePathSheet s={s} plan={plan} /> },
    { no: 'AV-301', title: 'Cable schedule', body: <CableSchedule s={s} /> },
    { no: 'AV-302', title: 'Infrastructure and notes', body: <InfrastructureAndNotes s={s} /> },
    { no: 'AV-303', title: 'Network and IT summary', body: <NetworkSheet s={s} /> },
  ]
  const cover: SheetDef = { no: 'AV-001', title: 'Cover sheet', body: null }
  const all = [cover, ...sheets]
  cover.body = <CoverSheet s={s} plan={plan} setupName={setupName} sheets={all} revs={revs} />
  const pageOf = (sh: SheetDef, i: number) => (
    <>
      <div className="sheet-body">{sh.body}</div>
      <TitleBlock no={sh.no} title={sh.title} project={s.title} setup={setupName} revs={revs} sheet={i + 1} of={all.length} />
    </>
  )
  const opened = all.find((sh) => sh.no === openSheet)

  return (
    <div className="dwg" style={{ '--sheet-zoom': sheetZoom } as CSSProperties}>
      <div className="dwg-toolbar">
        <strong>AVRoomie drawing set</strong>
        <span>{setupName}</span>
        <span className="dwg-rev">
          Rev {current.rev} · {current.date}
        </span>
        <button onClick={newRevision}>New revision</button>
        <button onClick={() => window.print()}>Print / save PDF</button>
      </div>
      {scaled && (
        <>
          <p className="dwg-rotate" role="note">
            <strong>Turn your phone sideways.</strong> These are landscape drawing sheets: they read much more cleanly
            horizontally.
          </p>
          <p className="dwg-hint">Tap a sheet to open it full size</p>
        </>
      )}
      {all.map((sh, i) => {
        const page = pageOf(sh, i)
        return (
          <section
            className={`sheet${scaled ? ' tappable' : ''}`}
            key={sh.no}
            onClick={scaled ? () => setOpenSheet(sh.no) : undefined}
            aria-label={scaled ? `${sh.no} ${sh.title}: open full size` : undefined}
          >
            {page}
          </section>
        )
      })}
      {opened && (
        <div className="sheet-viewer" role="dialog" aria-label={`${opened.no} ${opened.title}`}>
          <div className="sheet-viewer-bar">
            <strong>{opened.no}</strong>
            <span className="sheet-viewer-zoom">
              {VIEW_ZOOMS.map((z) => (
                <button key={z.label} className={viewZoom === (z.value ?? sheetZoom) ? 'on' : ''} onClick={() => setViewZoom(z.value ?? sheetZoom)}>
                  {z.label}
                </button>
              ))}
            </span>
            <button className="close" onClick={() => setOpenSheet(null)}>
              Close
            </button>
          </div>
          <div className="sheet-viewer-pane">
            <section className="sheet full" style={{ zoom: viewZoom }}>
              {pageOf(opened, all.indexOf(opened))}
            </section>
          </div>
        </div>
      )}
    </div>
  )
}

interface TitleBlockProps {
  no: string
  title: string
  project: string
  setup: string
  revs: Revision[]
  sheet: number
  of: number
}

function TitleBlock({ no, title, project, setup, revs, sheet, of }: TitleBlockProps) {
  return (
    <aside className="title-block">
      <div className="tb-logo">
        AV<span>Roomie</span>
      </div>
      <div className="tb-status">PLANNING DRAWING · NOT FOR CONSTRUCTION</div>
      <div className="tb-field">
        <label>Project</label>
        {project}
      </div>
      <div className="tb-field">
        <label>Setup</label>
        {setup}
      </div>
      <div className="tb-title">{title}</div>
      <div className="tb-revs">
        <table>
          <thead>
            <tr>
              <th>Rev</th>
              <th>Date</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {revs.slice(-4).map((r) => (
              <tr key={r.rev}>
                <td>{r.rev}</td>
                <td>{r.date}</td>
                <td>{r.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tb-grid">
        <div>
          <label>Scale</label>NTS · FT-IN
        </div>
        <div>
          <label>Sheet</label>
          {sheet} of {of}
        </div>
      </div>
      <div className="tb-no">
        <label>Drawing # · Rev {revs[revs.length - 1].rev}</label>
        {no}
      </div>
    </aside>
  )
}

/* ---------- AV-001 cover sheet ---------- */

const ABBREVIATIONS: [string, string][] = [
  ['AFF', 'Above finished floor'],
  ['BYOD', 'Bring your own device: the laptop runs the meeting'],
  ['DP Alt Mode', 'DisplayPort Alternate Mode over USB-C (video from the laptop)'],
  ['MTR', 'Microsoft Teams Rooms: the room system runs the meeting'],
  ['NTS', 'Not to scale'],
  ['FT-IN', "Feet and inches (5'-0\" = 5 feet 0 inches)"],
  ['PD', 'USB Power Delivery (laptop charging over USB-C)'],
  ['PoE', 'Power over Ethernet'],
  ['REC', 'Electrical receptacle'],
  ['TX / RX', 'Transmitter (table side) / receiver (display side) of an extender'],
  ['℄', 'Centre line'],
]

function CoverSheet({ s, plan, setupName, sheets, revs }: { s: Schematic; plan: RoomPlan; setupName: string; sheets: SheetDef[]; revs: Revision[] }) {
  const signals = [...new Set(s.cables.map((c) => c.signal))]
  return (
    <div className="cover">
      <div className="cover-title">
        <h1>
          AV<span>Roomie</span> drawing set
        </h1>
        <p>{s.title}</p>
        <p>{setupName}</p>
      </div>
      <div className="schedules cover-grid">
        <div>
          <h4>Project information</h4>
          <table>
            <tbody>
              <tr>
                <th>Room</th>
                <td>
                  {plan.lengthFt.value} × {plan.widthFt.value} ft ({plan.lengthFt.source}), {plan.tier.label} tier
                </td>
              </tr>
              <tr>
                <th>Seats</th>
                <td>
                  {plan.seats.value} ({plan.seats.source})
                </td>
              </tr>
              <tr>
                <th>Video bar</th>
                <td>{setupName}</td>
              </tr>
              <tr>
                <th>Displays</th>
                <td>
                  {s.display.count} × {s.display.sizeIn}"
                </td>
              </tr>
              <tr>
                <th>Cable path</th>
                <td>
                  {s.routes[0].name}, ≈ {s.routes[0].lengthFt} ft table to wall
                </td>
              </tr>
              <tr>
                <th>Revision</th>
                <td>
                  {revs[revs.length - 1].rev}, {revs[revs.length - 1].date}: {revs[revs.length - 1].description}
                </td>
              </tr>
            </tbody>
          </table>
          <h4>Sheet index</h4>
          <table>
            <thead>
              <tr>
                <th>Sheet</th>
                <th>Title</th>
              </tr>
            </thead>
            <tbody>
              {sheets.map((sh) => (
                <tr key={sh.no}>
                  <td>{sh.no}</td>
                  <td>{sh.title}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h4>Signal legend</h4>
          <SignalLegend signals={signals} logical={s.logical.length > 0} />
          <h4>Abbreviations</h4>
          <table>
            <tbody>
              {ABBREVIATIONS.map(([a, d]) => (
                <tr key={a}>
                  <th>{a}</th>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4>General</h4>
          <p>
            Planning drawings generated by AVRoomie from manufacturer datasheets. Not for construction. Lengths, sizes and quantities are estimates;
            verify with a certified AV integrator and the trades before purchase or installation. Values marked "not stated" are not published by the
            manufacturer.
          </p>
          <p>
            <strong>All dimensions in feet and inches</strong>, whatever units the planner was set to. AFF = above finished floor.
          </p>
        </div>
      </div>
    </div>
  )
}

function SignalLegend({ signals, logical = false }: { signals: Signal[]; logical?: boolean }) {
  return (
    <table>
      <tbody>
        {signals.map((sig) => (
          <tr key={sig}>
            <td>
              <span className="swatch line" style={{ background: COLOR[sig] }} />
            </td>
            <td>{SIGNAL_LABEL[sig]}</td>
          </tr>
        ))}
        <tr>
          <td>
            <span className="swatch line dashed" />
          </td>
          <td>Dashed: runs between zones</td>
        </tr>
        {logical && (
          <tr>
            <td>
              <span className="swatch line dotted" />
            </td>
            <td>Dotted: logical link, no cable</td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

/* ---------- AV-101 single line diagram ---------- */

const COL_W = 210
const GAP = 170
const ROW = 24
const HEAD = 66
const X0 = 30

interface Placed {
  d: Device
  x: number
  y: number
  h: number
  left: string[]
  right: string[]
}

function SingleLine({ s }: { s: Schematic }) {
  const colOf = (tag: string) => ZONES.indexOf(s.devices.find((d) => d.tag === tag)!.zone)
  // Which side each port sits on: toward the device at the other end of its cable.
  const side = new Map<string, 'left' | 'right'>()
  for (const c of s.cables) {
    const a = colOf(c.from.tag)
    const b = colOf(c.to.tag)
    side.set(`${c.from.tag}|${c.from.port}`, b < a ? 'left' : 'right')
    side.set(`${c.to.tag}|${c.to.port}`, a < b ? 'left' : a === b ? 'right' : 'right')
  }

  const placed = new Map<string, Placed>()
  const colBottom: number[] = ZONES.map(() => 70)
  for (const d of s.devices) {
    const col = ZONES.indexOf(d.zone)
    const left = d.ports.filter((p) => side.get(`${d.tag}|${p.label}`) === 'left').map((p) => p.label)
    const right = d.ports.filter((p) => side.get(`${d.tag}|${p.label}`) !== 'left').map((p) => p.label)
    const h = Math.max(left.length, right.length, 1) * ROW + 16
    const y = colBottom[col] + HEAD
    placed.set(d.tag, { d, x: X0 + col * (COL_W + GAP), y, h, left, right })
    colBottom[col] = y + h + 60
  }
  // Cables that skip a zone run along a bus below the devices instead of cutting through them.
  const devBottom = Math.max(...colBottom)
  const long = s.cables.filter((c) => Math.abs(colOf(c.from.tag) - colOf(c.to.tag)) > 1)
  const busY = new Map(long.map((c, i) => [c.id, devBottom + 6 + i * 12]))
  // Logical links (no cable) run in their own lane under the cable bus, dotted
  const logicalY = (i: number) => devBottom + long.length * 12 + 22 + i * 26
  const height = devBottom + long.length * 12 + 60 + s.logical.length * 26
  const edge = (col: number, dir: 1 | -1) => X0 + col * (COL_W + GAP) + (dir === 1 ? COL_W : 0)
  const width = X0 * 2 + ZONES.length * COL_W + (ZONES.length - 1) * GAP

  const portXY = (tag: string, port: string) => {
    const p = placed.get(tag)!
    const onLeft = p.left.includes(port)
    const i = onLeft ? p.left.indexOf(port) : p.right.indexOf(port)
    return { x: onLeft ? p.x : p.x + COL_W, y: p.y + 16 + i * ROW, onLeft }
  }

  return (
    <svg className="sld" viewBox={`0 0 ${width} ${height}`}>
      {ZONES.map((z, i) => {
        const used = s.devices.some((d) => d.zone === z)
        if (!used) return null
        const x = X0 + i * (COL_W + GAP) - 24
        return (
          <g key={z}>
            <rect x={x} y={40} width={COL_W + 48} height={height - 60} className="zone" />
            <text x={x + 8} y={height - 28} className="zone-label">
              {ZONE_LABEL[z].toUpperCase()}
            </text>
          </g>
        )
      })}

      {s.cables.map((c, k) => (
        <Wire
          key={c.id}
          c={c}
          k={k}
          a={portXY(c.from.tag, c.from.port)}
          b={portXY(c.to.tag, c.to.port)}
          crossZone={colOf(c.from.tag) !== colOf(c.to.tag)}
          bus={
            busY.has(c.id)
              ? (() => {
                  const ca = colOf(c.from.tag)
                  const cb = colOf(c.to.tag)
                  const dir = cb > ca ? 1 : -1
                  const lane = 48 + (k % 5) * 8
                  return { y: busY.get(c.id)!, x1: edge(ca, dir) + dir * lane, x2: edge(cb, dir === 1 ? -1 : 1) - dir * lane }
                })()
              : undefined
          }
        />
      ))}

      {s.logical.map((l, i) => {
        const a = placed.get(l.from)
        const b = placed.get(l.to)
        if (!a || !b) return null
        // Leave each device on its left side, drop into the lane, cross, and come back up: never through a device box
        const ax = a.x - 14
        const bx = b.x - 14
        const ay = a.y + a.h / 2
        const by = b.y + b.h / 2
        const y = logicalY(i)
        return (
          <g key={`${l.from}-${l.to}`} className="logical">
            <path d={`M ${a.x} ${ay} H ${ax} V ${y} H ${bx} V ${by} H ${b.x}`} />
            <text x={ax + 10} y={y - 5} className="logical-label">
              {l.label}
            </text>
          </g>
        )
      })}

      {[...placed.values()].map((p) => (
        <g key={p.d.tag}>
          <text x={p.x + COL_W / 2} y={p.y - 36} className="dev-title">
            {p.d.title.toUpperCase()}
          </text>
          <text x={p.x + COL_W / 2} y={p.y - 23} className="dev-sub">
            {p.d.maker.toUpperCase()}
          </text>
          <text x={p.x + COL_W / 2} y={p.y - 10} className="dev-sub">
            {p.d.model.toUpperCase()}
          </text>
          <rect x={p.x} y={p.y} width={COL_W} height={p.h} className={`dev ${p.d.byOthers ? 'others' : ''}`} />
          {p.left.map((l, i) => (
            <PortLabel key={l} x={p.x} y={p.y + 16 + i * ROW} label={l} conn={p.d.ports.find((x) => x.label === l)!.conn} side="left" />
          ))}
          {p.right.map((l, i) => (
            <PortLabel key={l} x={p.x + COL_W} y={p.y + 16 + i * ROW} label={l} conn={p.d.ports.find((x) => x.label === l)!.conn} side="right" />
          ))}
          <text x={p.x + COL_W / 2} y={p.y + p.h + 14} className="dev-tag">
            {p.d.tag}
          </text>
          {p.d.note && (
            <text x={p.x + COL_W / 2} y={p.y + p.h + 27} className="dev-note">
              {p.d.note}
            </text>
          )}
          {p.d.detail?.map((line, i) => (
            <text key={line} x={p.x + COL_W / 2} y={p.y + p.h + (p.d.note ? 40 : 27) + i * 13} className="dev-sub">
              {line.toUpperCase()}
            </text>
          ))}
        </g>
      ))}
    </svg>
  )
}

function PortLabel({ x, y, label, conn, side }: { x: number; y: number; label: string; conn: string; side: 'left' | 'right' }) {
  const inside = side === 'left' ? x + 6 : x - 6
  const pill = side === 'left' ? x - 40 : x + 2
  return (
    <g>
      <text x={inside} y={y + 4} className="port" textAnchor={side === 'left' ? 'start' : 'end'}>
        {label}
      </text>
      {conn !== '—' && (
        <>
          <rect x={pill} y={y - 7} width={38} height={14} rx={7} className="conn" />
          <text x={pill + 19} y={y + 3.5} className="conn-text">
            {conn}
          </text>
        </>
      )}
    </g>
  )
}

interface WireProps {
  c: Cable
  k: number
  a: { x: number; y: number; onLeft: boolean }
  b: { x: number; y: number; onLeft: boolean }
  crossZone: boolean
  bus?: { y: number; x1: number; x2: number }
}

function Wire({ c, k, a, b, crossZone, bus }: WireProps) {
  const out = (p: typeof a) => (p.onLeft ? p.x - 40 : p.x + 40)
  const ax = out(a)
  const bx = out(b)
  const lane = ((k % 7) - 3) * 9
  const mid = a.onLeft === b.onLeft ? Math.max(ax, bx) + 30 + Math.abs(lane) : (ax + bx) / 2 + lane
  const d = bus
    ? `M ${ax} ${a.y} H ${bus.x1} V ${bus.y} H ${bus.x2} V ${b.y} H ${bx}`
    : `M ${ax} ${a.y} H ${mid} V ${b.y} H ${bx}`
  const labelX = (ax + (bus ? bus.x1 : mid)) / 2
  return (
    <g>
      <path d={d} stroke={COLOR[c.signal]} className={`wire ${crossZone ? 'dashed' : ''}`} />
      <g transform={`translate(${labelX} ${a.y})`}>
        <rect x={-20} y={-7} width={40} height={14} rx={7} className="cable-id" stroke={COLOR[c.signal]} />
        <text y={3.5} className="cable-id-text">
          {c.id}
        </text>
      </g>
    </g>
  )
}

/* ---------- AV-102 table connection detail ---------- */

/** Only what goes through the cable path, with every port and where its cable goes. */
function ConnectionDetail({ s }: { s: Schematic }) {
  const part = pathConnection(s)
  const detail: Schematic = { ...s, ...part }
  const dev = (tag: string) => part.devices.find((d) => d.tag === tag)!
  const conn = (tag: string, port: string) => dev(tag).ports.find((p) => p.label === port)?.conn
  // Cables in the path first, then the rest by ID
  const rows = [...part.cables].sort((x, y) => Number(s.pathCables.includes(y.id)) - Number(s.pathCables.includes(x.id)) || x.id.localeCompare(y.id))
  return (
    <div className="conn-detail">
      <figure>
        <SingleLine s={detail} />
        <figcaption>
          <span className="callout">1</span> TABLE CONNECTION DETAIL{' '}
          <small>
            Devices on the cables through the floor box and conduit ({s.pathCables.join(', ')}), with the devices they connect to. Route on AV-202; full
            system on AV-101.
          </small>
        </figcaption>
      </figure>
      <div className="schedules">
        <h4>Connections (out → in)</h4>
        <table>
          <thead>
            <tr>
              <th>Cable</th>
              <th>From: device · port</th>
              <th>To: device · port</th>
              <th>Cable type</th>
              <th>Length</th>
              <th>Route</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <span className="swatch" style={{ background: COLOR[c.signal] }} />
                  {c.id}
                </td>
                {[c.from, c.to].map((e) => (
                  <td key={e.tag + e.port}>
                    {e.tag} · {e.port} {conn(e.tag, e.port) && conn(e.tag, e.port) !== '—' ? `(${conn(e.tag, e.port)})` : ''}
                    <small>{dev(e.tag).title}</small>
                  </td>
                ))}
                <td>{c.type}</td>
                <td>{c.lengthFt !== null ? `≈ ${c.lengthFt} ft` : '—'}</td>
                <td>{s.pathCables.includes(c.id) ? 'Floor box → conduit → wall (AV-202)' : 'Local'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ---------- AV-201 elevation and riser ---------- */

const IN = 5 // px per inch on the elevation

function ElevationAndRiser({ s, plan, bar }: { s: Schematic; plan: RoomPlan; bar: string }) {
  const e = s.elevation
  const wallIn = plan.widthFt.value * 12
  const { widthIn, heightIn } = displayDimensions(s.display.sizeIn)
  const W = wallIn * IN
  const Hh = e.ceilingAffIn * IN
  const y = (aff: number) => 30 + Hh - aff * IN
  const cx = 60 + W / 2
  const xs = s.display.count === 1 ? [cx] : [cx - (widthIn / 2 + 2) * IN, cx + (widthIn / 2 + 2) * IN]
  const dim = (x: number, from: number, to: number, label: string) => (
    <g className="dim">
      <line x1={x} y1={y(from)} x2={x} y2={y(to)} />
      <line x1={x - 5} y1={y(to)} x2={x + 5} y2={y(to)} />
      <line x1={x - 5} y1={y(from)} x2={x + 5} y2={y(from)} />
      <text x={x - 6} y={(y(from) + y(to)) / 2} transform={`rotate(-90 ${x - 6} ${(y(from) + y(to)) / 2})`}>
        {label}
      </text>
    </g>
  )
  const ftIn = (v: number) => `${Math.floor(v / 12)}'-${Math.round(v % 12)}"`

  // Riser: side section, wall on the right, table to the left
  const tableIn = plan.table.frontGapFt * 12
  const RW = 520
  const rx = (inFromWall: number) => 40 + RW - inFromWall * (RW / Math.max(tableIn + 60, 120))
  const tableCables = s.pathCables.length ? `CARRIES ${s.pathCables.join(', ')}` : undefined

  return (
    <div className="elev-grid">
      <figure>
        <svg viewBox={`0 0 ${W + 440} ${Hh + 70}`} width="100%">
          <rect x={60} y={30} width={W} height={Hh} className="wall-face" />
          <line x1={20} y1={y(0)} x2={W + 100} y2={y(0)} className="floor" />
          <text x={W + 100} y={y(0) + 14} className="note" textAnchor="end">
            FLOOR
          </text>
          {/* Junction box and conduit */}
          <line x1={cx} y1={30} x2={cx} y2={y(0)} className="conduit" />
          {xs.map((x) => (
            <rect key={x} x={x - (widthIn * IN) / 2} y={y(e.displayTopAffIn)} width={widthIn * IN} height={heightIn * IN} className="display-face" />
          ))}
          <rect x={cx - 14} y={y(e.boxAffIn) - 10} width={28} height={20} className="box hidden-line" />
          <rect x={cx - 20 * IN} y={y(e.lensAffIn) - ((e.barHeightIn ?? 4) / 2) * IN} width={40 * IN} height={(e.barHeightIn ?? 4) * IN} rx={4} className="bar-face" />
          <circle cx={cx} cy={y(e.lensAffIn)} r={3} className="lens" />
          {dim(48, 0, e.ceilingAffIn, `${ftIn(e.ceilingAffIn)} CEILING (VERIFY)`)}
          {dim(xs[0] - (widthIn * IN) / 2 - 22, 0, e.displayBottomAffIn, `${e.displayBottomAffIn}" BOTTOM OF DISPLAY`)}
          {dim(xs[0] - (widthIn * IN) / 2 - 52, 0, e.lensAffIn, `℄ ${e.lensAffIn}" TO LENS`)}
          {dim(cx + 30, 0, e.boxAffIn, `℄ ${Math.round(e.boxAffIn)}" TO BOX`)}
          <text x={cx} y={y(e.displayTopAffIn) - 8} className="note" textAnchor="middle">
            {s.display.count} × {s.display.sizeIn}" DISPLAY ({Math.round(widthIn)}" × {Math.round(heightIn)}")
          </text>
          <line x1={cx + 14} y1={y(e.boxAffIn)} x2={60 + W + 6} y2={y(e.boxAffIn) - 60} className="leader" />
          <text x={60 + W + 10} y={y(e.boxAffIn) - 64} className="note left">
            RECESSED 2-GANG BOX BEHIND DISPLAY:
          </text>
          <text x={60 + W + 10} y={y(e.boxAffIn) - 50} className="note left">
            POWER (DUPLEX) + DATA
          </text>
          <text x={60 + W + 10} y={y(e.lensAffIn)} className="note left">
            ◂ VIDEO BAR: {bar.toUpperCase()}
          </text>
          {e.barHeightIn !== null && (
            <text x={60 + W + 10} y={y(e.lensAffIn) + 14} className="note left">
              BAR {e.barHeightIn}" TALL + 1" CLEAR TO DISPLAY
            </text>
          )}
          {e.clearanceNote
            ?.split(/(?<=[.;:])\s+/)
            .map((line, i) => (
              <text key={line} x={60 + W + 10} y={y(e.lensAffIn) + (e.barHeightIn !== null ? 28 : 14) + i * 14} className="note left">
                {line.replace(/[.;]$/, '').toUpperCase()}
              </text>
            ))}
        </svg>
        <figcaption>
          <span className="callout">1</span> DISPLAY WALL ELEVATION <small>{e.source}</small>
        </figcaption>
      </figure>

      <figure>
        <svg viewBox={`0 0 ${RW + 80} 300`} width="100%">
          <line x1={20} y1={260} x2={RW + 70} y2={260} className="floor" />
          <rect x={rx(0)} y={20} width={14} height={240} className="wall-section" />
          <rect x={rx(0) - 6} y={260 - e.displayTopAffIn * 1.1} width={6} height={s.display.heightIn * 1.1} className="display-face" />
          <rect x={rx(0) - 10} y={260 - e.lensAffIn * 1.1 - 4} width={10} height={8} className="bar-face" />
          {/* table */}
          <rect x={rx(tableIn + 48)} y={260 - 30 * 1.1} width={rx(tableIn) - rx(tableIn + 48)} height={5} className="table-section" />
          <line x1={rx(tableIn + 24)} y1={260 - 30 * 1.1 + 5} x2={rx(tableIn + 24)} y2={258} className="conduit" />
          <path d={`M ${rx(tableIn + 24)} 258 H ${rx(2)} V ${260 - e.boxAffIn * 1.1}`} className="raceway" />
          <text x={(rx(tableIn + 24) + rx(2)) / 2} y={252} className="note" textAnchor="middle">
            RACEWAY / CONDUIT ≈ {s.tableRunFt} FT
          </text>
          <text x={(rx(tableIn + 24) + rx(2)) / 2} y={278} className="note" textAnchor="middle">
            {tableCables}
          </text>
          <text x={rx(tableIn + 24)} y={260 - 30 * 1.1 - 10} className="note" textAnchor="middle">
            TABLE
          </text>
          {/* Camera setback: lens to the front of the table, against Microsoft's ≈ 1.5 m (site review 2) */}
          {(() => {
            const lensIn = LENS_FROM_WALL_FT * 12
            const setbackIn = cameraToTableFt(plan) * 12
            const yy = 260 - e.lensAffIn * 1.1
            const short = setbackIn < CAMERA_TABLE_SETBACK_FT * 12 - 0.6
            return (
              <g className="dim">
                <line x1={rx(lensIn)} y1={yy} x2={rx(tableIn)} y2={yy} />
                <line x1={rx(lensIn)} y1={yy - 5} x2={rx(lensIn)} y2={yy + 5} />
                <line x1={rx(tableIn)} y1={yy - 5} x2={rx(tableIn)} y2={260 - 30 * 1.1} />
                <text x={(rx(lensIn) + rx(tableIn)) / 2} y={yy - 8} className={short ? 'dim-warn' : undefined}>
                  {short ? '! ' : ''}CAMERA TO TABLE {ftIn(setbackIn)}
                </text>
              </g>
            )
          })()}
        </svg>
        <figcaption>
          <span className="callout">2</span> CABLE RISER (SIDE SECTION){' '}
          <small>
            Table to display wall, {plan.table.frontGapFt} ft clear. Camera to table {ftIn(cameraToTableFt(plan) * 12)}
            {cameraToTableFt(plan) < CAMERA_TABLE_SETBACK_FT - 0.05 ? ', short of the' : ', meets the'} ≈ 1.5 m (5'-0") Microsoft recommends so
            everyone is in view.
          </small>
        </figcaption>
      </figure>

      <div className="sizing">
        <h4>Display sizing</h4>
        <p>
          {s.display.count} × {s.display.sizeIn}" ({Math.ceil(s.display.requiredIn)}" minimum). {s.display.rule}
        </p>
        {s.display.warnings.map((w) => (
          <p key={w} className="warn">
            ⚠ {w}
          </p>
        ))}
      </div>
    </div>
  )
}

/* ---------- AV-301 cable schedule ---------- */

function CableSchedule({ s }: { s: Schematic }) {
  const name = (tag: string) => s.devices.find((d) => d.tag === tag)!
  return (
    <div className="schedules">
      <h4>Cable schedule</h4>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Signal</th>
            <th>From</th>
            <th>To</th>
            <th>Cable type</th>
            <th>Length</th>
            <th>Basis</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {s.cables.map((c) => (
            <tr key={c.id}>
              <td>
                <span className="swatch" style={{ background: COLOR[c.signal] }} />
                {c.id}
              </td>
              <td>{SIGNAL_LABEL[c.signal]}</td>
              <td>
                {c.from.tag} · {c.from.port}
                <small>{name(c.from.tag).title}</small>
              </td>
              <td>
                {c.to.tag} · {c.to.port}
                <small>{name(c.to.tag).title}</small>
              </td>
              <td>{c.type}</td>
              <td>{c.lengthFt !== null ? `≈ ${c.lengthFt} ft` : '—'}</td>
              <td className={`basis ${c.basis.replace(' ', '-')}`}>{c.basis}</td>
              <td>{c.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- AV-302 infrastructure and notes ---------- */

/** AV-303: everything IT needs for the room on one sheet, so it can go to the network team on its own. */
function NetworkSheet({ s }: { s: Schematic }) {
  const { endpoints, firewall, brand, pairing } = s.network
  const itItems = s.requirements.filter((r) => r.trade === 'IT / network')
  return (
    <div className="schedules">
      <div className="sched-row">
        <div>
          <h4>Network endpoints (one switch port each)</h4>
          <table>
            <thead>
              <tr>
                <th>Tag</th>
                <th>Device</th>
                <th>Location</th>
                <th>Port</th>
                <th>Cable</th>
                <th>Power over Ethernet</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((e) => (
                <tr key={e.tag}>
                  <td>{e.tag}</td>
                  <td>{e.device}</td>
                  <td>{e.location}</td>
                  <td>{e.port}</td>
                  <td>
                    {e.cableId}: {e.cable}
                  </td>
                  <td>{e.poe ?? 'No (local power)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4>Data drops by IT</h4>
          <table>
            <thead>
              <tr>
                <th>Location</th>
                <th>Item</th>
                <th>Qty</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {itItems.map((r) => (
                <tr key={r.item + r.location}>
                  <td>{r.location}</td>
                  <td>{r.item}</td>
                  <td>{r.qty}</td>
                  <td>{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h4>IT checklist</h4>
          <ol className="gen-notes">
            <li>
              Switch ports: {endpoints.length}, on the AV/collaboration VLAN per IT policy. Ports supplying power must support the PoE class listed.
            </li>
            {pairing && (
              <li>
                Same subnet: {pairing.text} ({pairing.source}). Put both drops on the same VLAN.
              </li>
            )}
            <li>Addressing: DHCP, or a DHCP reservation per device. Record MAC addresses at install.</li>
            <li>
              Firewall: outbound internet access for {brand}'s cloud services and Microsoft Teams.{' '}
              {firewall ? (
                <>
                  Ports and domains: {firewall.title}, {firewall.url}
                </>
              ) : (
                `See ${brand}'s published network requirements.`
              )}
            </li>
            <li>Network access control (802.1X / NAC): confirm how these devices authenticate, or exempt their ports per IT policy.</li>
            <li>Device management: register the devices in the manufacturer's management portal and Teams admin center as applicable.</li>
          </ol>
        </div>
      </div>
    </div>
  )
}

function InfrastructureAndNotes({ s }: { s: Schematic }) {
  const signals = [...new Set(s.cables.map((c) => c.signal))]
  return (
    <div className="schedules">
      <div className="sched-row">
        <div>
          <h4>Infrastructure by others (electrical, IT, construction, furniture)</h4>
          <table>
            <thead>
              <tr>
                <th>Location</th>
                <th>Item</th>
                <th>Qty</th>
                <th>Trade</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {s.requirements.map((r) => (
                <tr key={r.item + r.location}>
                  <td>{r.location}</td>
                  <td>{r.item}</td>
                  <td>{r.qty}</td>
                  <td>{r.trade}</td>
                  <td>{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h4>Signal legend</h4>
          <SignalLegend signals={signals} logical={s.logical.length > 0} />
          <h4>General notes</h4>
          <ol className="gen-notes">
            <li>Planning drawing generated from manufacturer datasheets. Verify with a certified AV integrator before purchase or construction.</li>
            <li>Lengths marked "estimate" follow the default cable path on AV-202 (floor box), service loops included; field verify.</li>
            <li>"Not stated": the manufacturer's datasheet does not specify this connection.</li>
            <li>Provide pull string in all conduit. Display backing per mount manufacturer and local code.</li>
            <li>Use certified HDMI cables rated for the signal; field-test each run at the display's native resolution.</li>
            {s.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}
