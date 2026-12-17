import { lazy, Suspense, useEffect, useState } from 'react'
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
import { TierPicker } from './TierPicker'
import { useReveal, Words } from './reveal'
import { deviceInfo } from './deviceInfo'
import { PartsListDialog } from './PartsList'
import { buildBom, tableRunFt } from './engine/bom'

// three.js is a separate download, so the rest of the page shows up before the 3D room is ready.
const Room3D = lazy(() => import('./Room3D'))
import './App.css'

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
  const [surfaces, setSurfaces] = useState<Surface[]>(() =>
    (initial.get('surfaces') ?? '').split(',').filter((x): x is Surface => x in SURFACE_LABEL),
  )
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
  if (surfaces.length) params.set('surfaces', surfaces.join(','))
  const query = params.toString()
  if (view) params.set('view', view)
  const fullQuery = params.toString()
  useEffect(() => {
    window.history.replaceState(null, '', `?${fullQuery}`)
  }, [fullQuery])

  const plan = planRoom({
    seats: toNumber(seats),
    lengthFt: toNumber(length),
    widthFt: toNumber(width),
    displays,
    mode,
  })
  const input = plan ? { plan, mode, displays, surfaces } : null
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
        setupName={`${selected.product.brand} ${selected.product.model}`}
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
        <div className="brand">
          AV<span>Roomie</span>
        </div>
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
          <h2>Room</h2>
          <p className="hint">Enter seats, room size, or both.</p>

          <label>
            Seats
            <input type="number" min={2} max={20} value={seats} onChange={(e) => setSeats(e.target.value)} />
          </label>
          <div className="row">
            <label>
              Length (ft)
              <input type="number" min={6} placeholder="auto" value={length} onChange={(e) => setLength(e.target.value)} />
            </label>
            <label>
              Width (ft)
              <input type="number" min={6} placeholder="auto" value={width} onChange={(e) => setWidth(e.target.value)} />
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
          </div>

          {selected && <MicPicker selected={selected} onPods={setPods} />}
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
                <Fact label="Room" value={`${plan.lengthFt.value.toFixed(1)} × ${plan.widthFt.value.toFixed(1)} ft`} source={plan.lengthFt.source} />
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
                Room sizes are calibrated to manufacturer room classes; tier ranges are starting defaults. Catalog: {PRODUCTS.length} video bars, every value sourced from manufacturer datasheets.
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
          title={`${selected.product.brand} ${selected.product.model}`}
          subtitle={`${plan.seats.value} seats · ${plan.lengthFt.value} × ${plan.widthFt.value} ft · ${mode} · ${displays} display${displays > 1 ? 's' : ''}`}
          fileName={`avroomie-${selected.product.id}-${plan.seats.value}-seats.csv`}
        />
      )}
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
