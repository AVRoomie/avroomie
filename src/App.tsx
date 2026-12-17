import { lazy, Suspense, useEffect, useState } from 'react'
import { AUTHOR } from './author'
import { planRoom, type Mode } from './engine/layout'
import { RoomPlanView } from './RoomPlanView'
import { Recommendations } from './Recommendations'
import { explain, hardFailures, recommend, SURFACE_LABEL, type Surface } from './engine/recommend'
import { ANNOUNCED, PRODUCTS } from './catalog'
import { MicPicker } from './MicPicker'
import { SetupDetail } from './SetupDetail'
import { SchematicView } from './Schematic'
import { buildSchematic } from './engine/schematic'
import { displayBottomFor, sizeDisplay, wallBoxAffIn } from './engine/display'
import { farthestSeatFt } from './engine/recommend'
import { RoomScene } from './RoomScene'
import { About } from './About'
import { dims, FT_PER_M, type Units } from './engine/units'
import { TierPicker } from './TierPicker'
import { useReveal, Words } from './reveal'
import { deviceInfo } from './deviceInfo'
import { PartsListDialog } from './PartsList'
import { buildBom, tableRunFt } from './engine/bom'

// three.js is a separate download, so the rest of the page shows up before the 3D room is ready.
const Room3D = lazy(() => import('./Room3D'))
import './App.css'
import { fullName } from './engine/names'

/** Empty text box → undefined; otherwise a number. */
const toNumber = (s: string) => (s.trim() === '' ? undefined : Number(s))

// The room settings live in the URL (?seats=8&displays=2&mode=MTR) so a plan can be shared as a link.
const initial = new URLSearchParams(window.location.search)
const view = initial.get('view')

type StageView = '3d' | 'room' | 'plan'
// 3D is the default view; browsers without WebGL start on the drawn room instead.
const defaultStage: StageView = document.createElement('canvas').getContext('webgl2') ? '3d' : 'room'

function App() {
  const [seats, setSeats] = useState(initial.get('seats') ?? (initial.has('length') ? '' : '8'))
  const [length, setLength] = useState(initial.get('length') ?? '')
  const [width, setWidth] = useState(initial.get('width') ?? '')
  const [displays, setDisplays] = useState<1 | 2>(initial.get('displays') === '2' ? 2 : 1)
  const [mode, setMode] = useState<Mode>(initial.get('mode') === 'MTR' ? 'MTR' : 'BYOD')
  // Chosen setup and mic pod count; undefined = follow the recommendation.
  const [barId, setBarId] = useState<string | undefined>(initial.get('bar') ?? undefined)
  const [pods, setPods] = useState<number | undefined>(initial.has('pods') ? Number(initial.get('pods')) : undefined)
  const [partsOpen, setPartsOpen] = useState(false)
  const [stageView, setStageView] = useState<StageView>(() => {
    const v = initial.get('stage')
    return v === '3d' || v === 'room' || v === 'plan' ? v : defaultStage
  })
  const [showCoverage, setShowCoverage] = useState(true)
  const [showCablePath, setShowCablePath] = useState(false)
  const [showAnnounced, setShowAnnounced] = useState(initial.get('announced') === '1')
  // Feet or metres for what the planner shows and the room size you type (the engine works in feet)
  const [units, setUnits] = useState<Units>(initial.get('units') === 'm' ? 'm' : 'ft')
  const switchUnits = (u: Units) => {
    if (u === units) return
    const convert = (v: string) => (v.trim() === '' ? v : String(Math.round((u === 'm' ? Number(v) / FT_PER_M : Number(v) * FT_PER_M) * 10) / 10))
    setLength(convert(length))
    setWidth(convert(width))
    setUnits(u)
  }
  const [surfaces, setSurfaces] = useState<Surface[]>(() =>
    (initial.get('surfaces') ?? '').split(',').filter((x): x is Surface => x in SURFACE_LABEL),
  )
  const [windows, setWindows] = useState(initial.get('windows') === '1')
  const toggleSurface = (x: Surface) => setSurfaces((cur) => (cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]))
  useReveal()

  const params = new URLSearchParams()
  if (seats) params.set('seats', seats)
  if (length) params.set('length', length)
  if (width) params.set('width', width)
  params.set('displays', String(displays))
  params.set('mode', mode)
  if (barId) params.set('bar', barId)
  if (pods !== undefined) params.set('pods', String(pods))
  if (stageView !== defaultStage) params.set('stage', stageView)
  if (showAnnounced) params.set('announced', '1')
  if (units === 'm') params.set('units', 'm')
  if (surfaces.length) params.set('surfaces', surfaces.join(','))
  if (windows) params.set('windows', '1')
  const query = params.toString()
  if (view) params.set('view', view)
  const fullQuery = params.toString()
  useEffect(() => {
    window.history.replaceState(null, '', `?${fullQuery}`)
  }, [fullQuery])

  const toFt = (s: string) => {
    const v = toNumber(s)
    return v === undefined || units === 'ft' ? v : v * FT_PER_M
  }
  const plan = planRoom({
    seats: toNumber(seats),
    lengthFt: toFt(length),
    widthFt: toFt(width),
    displays,
    mode,
    units,
  })
  const input = plan ? { plan, mode, displays, surfaces, windowsFacingCamera: windows, units } : null
  // Announced (not yet shipping) products join only when the user asks for them
  const catalog = showAnnounced ? [...PRODUCTS, ...ANNOUNCED] : PRODUCTS
  const recs = input ? recommend(catalog, input) : null
  const best = recs?.recommended[0]

  // The selected setup: the user's pick (even a ruled-out bar), otherwise the best fit.
  const chosenProduct = catalog.find((p) => p.id === barId) ?? best?.product
  const selected = input && chosenProduct ? explain(chosenProduct, input, { micPods: pods }) : undefined
  const ruledOut = input && chosenProduct ? hardFailures(chosenProduct, input) : []
  const display = plan ? sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value) : null

  if (view === 'about') return <About />
  if (view === 'schematic') {
    if (!plan || !selected) return <p className="empty">Nothing to draw: open the schematic from a planned room.</p>
    return (
      <SchematicView
        s={buildSchematic(selected, plan, mode, displays)}
        plan={plan}
        setupName={fullName(selected.product)}
      />
    )
  }

  const selectBar = (id: string) => {
    setBarId(id === best?.product.id ? undefined : id)
    setPods(undefined)
  }

  // Drawing set for the selected setup, opened in a new tab.
  const schematicHref = selected
    ? `?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(query)), bar: selected.product.id, view: 'schematic' })}`
    : undefined

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href={import.meta.env.BASE_URL} title="Start over" aria-label="AVRoomie home: start a new plan">
          AV<span>Roomie</span>
        </a>
        <p className="tagline">Brand-neutral conference room planner</p>
        <a className="about-link" href="?view=about">
          How it works
        </a>
      </header>

      <section className="hero">
        <Words as="h1" text="Plan your conference room in 3D" />
        <p className="hero-sub" data-reveal="">
          Enter your seats or room size. Get the right video bar, a parts list and a wiring schematic.
        </p>
      </section>

      <main className="layout">
        <section className="panel">
          <div className="room-head">
            <h2>Room</h2>
            <div className="toggle units" role="group" aria-label="Units">
              {(['ft', 'm'] as const).map((u) => (
                <button key={u} className={units === u ? 'on' : ''} onClick={() => switchUnits(u)}>
                  {u}
                </button>
              ))}
            </div>
          </div>
          <p className="hint">Enter seats, room size, or both.</p>

          <label>
            Seats
            <input type="number" min={2} max={20} value={seats} onChange={(e) => setSeats(e.target.value)} />
          </label>
          <div className="row">
            <label>
              Length ({units})
              <input type="number" min={units === 'm' ? 2 : 6} step={units === 'm' ? 0.1 : 1} placeholder="auto" value={length} onChange={(e) => setLength(e.target.value)} />
            </label>
            <label>
              Width ({units})
              <input type="number" min={units === 'm' ? 2 : 6} step={units === 'm' ? 0.1 : 1} placeholder="auto" value={width} onChange={(e) => setWidth(e.target.value)} />
            </label>
          </div>

          <span className="field-label">Displays</span>
          <div className="toggle">
            {([1, 2] as const).map((n) => (
              <button key={n} className={displays === n ? 'on' : ''} onClick={() => setDisplays(n)}>
                {n}
              </button>
            ))}
          </div>

          <span className="field-label">Mode</span>
          <div className="toggle">
            {(['BYOD', 'MTR'] as const).map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                {m}
              </button>
            ))}
          </div>
          <p className="hint">
            {mode === 'BYOD' ? 'Bring your own device: laptop drives the meeting.' : 'Microsoft Teams Room: built-in meeting computer.'}
          </p>

          <span className="field-label">Room surfaces</span>
          <div className="surfaces">
            {(Object.keys(SURFACE_LABEL) as Surface[]).map((x) => (
              <label key={x}>
                <input type="checkbox" checked={surfaces.includes(x)} onChange={() => toggleSurface(x)} /> {SURFACE_LABEL[x]}
              </label>
            ))}
            <label>
              <input type="checkbox" checked={windows} onChange={(e) => setWindows(e.target.checked)} /> Windows behind the seating (facing the
              camera)
            </label>
          </div>
          <p className="hint">
            {surfaces.length || windows
              ? 'Added to every recommended video bar card below: look for the "i" and "!" notes on mic range and camera.'
              : 'Tick what applies: each one adds a note to every recommended video bar card below (mic range, camera).'}
          </p>

          {selected && <MicPicker selected={selected} onPods={setPods} units={units} />}
        </section>

        <section className={`drawing ${stageView}`}>
          <div className="stage-tabs">
            {(['3d', 'room', 'plan'] as const).map((v) => (
              <button key={v} className={stageView === v ? 'on' : ''} onClick={() => setStageView(v)}>
                {v === 'room' ? 'Room' : v === '3d' ? '3D' : 'Plan'}
              </button>
            ))}
            {schematicHref && (
              <a className="tab-link" href={schematicHref} target="_blank" rel="noopener">
                Schematic ↗
              </a>
            )}
            {selected && (
              <button className="tab-link" onClick={() => setPartsOpen(true)}>
                Parts list
              </button>
            )}
            <TierPicker
              current={plan?.tier.id}
              onPick={(n) => {
                setSeats(String(n))
                setLength('')
                setWidth('')
                setBarId(undefined)
                setPods(undefined)
              }}
            />
            <label className="cov-toggle">
              <input type="checkbox" checked={showCoverage} onChange={(e) => setShowCoverage(e.target.checked)} /> Mic coverage
            </label>
            {stageView === '3d' && (
              <label className="cov-toggle">
                <input type="checkbox" checked={showCablePath} onChange={(e) => setShowCablePath(e.target.checked)} /> Cable path
              </label>
            )}
          </div>
          {!plan ? (
            <p className="empty">Enter seats or a room size to draw the plan.</p>
          ) : stageView === 'room' && display ? (
            <RoomScene
              key={`${plan.lengthFt.value}-${plan.widthFt.value}-${plan.seats.value}-${displays}-${mode}-${selected?.product.id}-${selected?.micPods.chosen}`}
              plan={plan}
              mode={mode}
              displays={displays}
              displayWidthFt={display.widthIn / 12}
              displayHeightFt={display.heightIn / 12}
              micPodPositionsFt={selected?.coverage.podPositionsFt}
              barRangeFt={selected?.coverage.barRangeFt}
              cameraHfovDeg={selected?.coverage.cameraHfovDeg}
              podRangeFt={selected?.coverage.podRangeFt}
              showCoverage={showCoverage}
              laptop={mode === 'BYOD' || !!selected?.product.companions.table_connectivity.options.some((o) => o.usb_pd === true)}
              className="main-scene"
            />
          ) : stageView === '3d' && display && selected ? (
            <Suspense fallback={<p className="empty">Loading 3D…</p>}>
              <Room3D
                units={units}
                plan={plan}
                mode={mode}
                displays={displays}
                displayWidthFt={display.widthIn / 12}
                displayHeightFt={display.heightIn / 12}
                displayBottomFt={displayBottomFor(selected.product.dimensions).affIn / 12}
                info={deviceInfo(selected, plan, display, mode)}
                hasController={selected.product.companions.controller.model !== null}
                laptop={mode === 'BYOD' || selected.product.companions.table_connectivity.options.some((o) => o.usb_pd === true)}
                micPodPositionsFt={selected.coverage.podPositionsFt}
                barRangeFt={selected.coverage.barRangeFt}
                cameraHfovDeg={selected.coverage.cameraHfovDeg}
                podRangeFt={selected.coverage.podRangeFt}
                showCoverage={showCoverage}
                cablePath={{
                  lengthFt: tableRunFt(plan, displays, selected.product.dimensions),
                  wallBoxFt: wallBoxAffIn(display.heightIn, displayBottomFor(selected.product.dimensions).affIn) / 12,
                }}
                showCablePath={showCablePath}
              />
            </Suspense>
          ) : (
            <RoomPlanView
              units={units}
              plan={plan}
              displays={displays}
              mode={mode}
              coverage={showCoverage ? selected?.coverage : undefined}
              displayWidthFt={display ? display.widthIn / 12 : undefined}
            />
          )}
        </section>

        <section className="panel summary">
          {plan && (
            <>
              <div className="tier">
                <span className="tier-name">{plan.tier.label}</span>
                <span className="tier-range">
                  {plan.tier.minSeats}–{plan.tier.maxSeats} seats
                </span>
              </div>

              <dl className="facts">
                <Fact label="Seats" value={plan.seats.value} source={plan.seats.source} />
                <Fact label="Room" value={dims(plan.lengthFt.value, plan.widthFt.value, units)} source={plan.lengthFt.source} />
                {display && <Fact label="Display" value={`${displays} × ${display.sizeIn}"`} source="estimated" />}
                {selected && (
                  <Fact
                    label="Mic pods"
                    value={selected.micPods.chosen}
                    source={pods !== undefined && pods !== selected.micPods.recommended ? 'your choice' : 'recommended'}
                  />
                )}
              </dl>

              {[...plan.warnings, ...(display?.warnings ?? [])].map((w) => (
                <p key={w} className="warning">
                  ⚠️ {w}
                </p>
              ))}

              <h3>Why</h3>
              <ul className="reasons">
                {plan.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
                {selected && (
                  <li>
                    {selected.micPods.chosen > 0
                      ? `${selected.micPods.chosen} extra mic${selected.micPods.chosen > 1 ? 's' : ''} with the ${selected.product.model}`
                      : `The ${selected.product.model}'s built-in mics, no extra mics`}
                    {selected.micPods.chosen === selected.micPods.recommended ? ' (recommended).' : ' (your choice).'}
                  </li>
                )}
              </ul>

              <p className="note">
                Room sizes marked "estimated" come from AVRoomie's layout rules (seat spacing, clearances, the table about 1.5 m from the camera), not exact manufacturer calibration: enter your real room size. Tier ranges are starting defaults. Catalog: {PRODUCTS.length} video bars, every value sourced from manufacturer datasheets.
              </p>
            </>
          )}
        </section>
      </main>

      {plan && recs && (
        <>
          {ANNOUNCED.length > 0 && (
            <label className="announced-toggle">
              <input type="checkbox" checked={showAnnounced} onChange={(e) => setShowAnnounced(e.target.checked)} /> Show announced products ({ANNOUNCED.length}, not yet
              shipping)
            </label>
          )}
          <Recommendations result={recs} tierLabel={plan.tier.label} selectedId={selected?.product.id} onSelect={selectBar} />
        </>
      )}
      {plan && selected && (
        <SetupDetail
          selected={selected}
          best={best}
          ruledOut={ruledOut}
          plan={plan}
          mode={mode}
          displays={displays}
          schematicHref={schematicHref!}
        />
      )}
      {selected && plan && (
        <PartsListDialog
          open={partsOpen}
          onClose={() => setPartsOpen(false)}
          bom={buildBom(selected, plan, mode, displays)}
          title={fullName(selected.product)}
          subtitle={`${plan.seats.value} seats · ${dims(plan.lengthFt.value, plan.widthFt.value, units)} · ${mode} · ${displays} display${displays > 1 ? 's' : ''}`}
          fileName={`avroomie-${selected.product.id}-${plan.seats.value}-seats.csv`}
        />
      )}

      <footer className="site-footer">
        Built by {AUTHOR.name}, {AUTHOR.title} ·{' '}
        <a href={AUTHOR.linkedin} target="_blank" rel="noopener noreferrer">
          LinkedIn
        </a>{' '}
        ·{' '}
        <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>{' '}
        · <a href="?view=about#author">About</a>
        <p className="site-footer-legal">
          Not affiliated with or endorsed by any manufacturer. Product names, trademarks and photos belong to their owners;
          photos are removed on request (<a href="?view=about#trademarks">details</a>).
        </p>
      </footer>
    </div>
  )
}

function Fact({ label, value, source }: { label: string; value: string | number; source: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {value} <span className={`badge ${source.replace(' ', '-')}`}>{source}</span>
      </dd>
    </>
  )
}

export default App
