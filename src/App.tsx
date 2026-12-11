import { useEffect, useState } from 'react'
import { planRoom, type Mode } from './engine/layout'
import { RoomPlanView } from './RoomPlanView'
import { Recommendations } from './Recommendations'
import { recommend } from './engine/recommend'
import { PRODUCTS } from './catalog'
import './App.css'

/** Empty text box → undefined; otherwise a number. */
const toNumber = (s: string) => (s.trim() === '' ? undefined : Number(s))

// The room settings live in the URL (?seats=8&displays=2&mode=MTR) so a plan can be shared as a link.
const initial = new URLSearchParams(window.location.search)

function App() {
  const [seats, setSeats] = useState(initial.get('seats') ?? (initial.has('length') ? '' : '8'))
  const [length, setLength] = useState(initial.get('length') ?? '')
  const [width, setWidth] = useState(initial.get('width') ?? '')
  const [displays, setDisplays] = useState<1 | 2>(initial.get('displays') === '2' ? 2 : 1)
  const [mode, setMode] = useState<Mode>(initial.get('mode') === 'MTR' ? 'MTR' : 'BYOD')

  useEffect(() => {
    const params = new URLSearchParams()
    if (seats) params.set('seats', seats)
    if (length) params.set('length', length)
    if (width) params.set('width', width)
    params.set('displays', String(displays))
    params.set('mode', mode)
    window.history.replaceState(null, '', `?${params}`)
  }, [seats, length, width, displays, mode])

  const plan = planRoom({
    seats: toNumber(seats),
    lengthFt: toNumber(length),
    widthFt: toNumber(width),
    displays,
    mode,
  })
  const recs = plan ? recommend(PRODUCTS, { plan, mode, displays }) : null

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          AV<span>Roomie</span>
        </div>
        <p className="tagline">Brand-neutral conference room planner</p>
      </header>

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
        </section>

        <section className="drawing">
          {plan ? (
            <RoomPlanView plan={plan} displays={displays} mode={mode} />
          ) : (
            <p className="empty">Enter seats or a room size to draw the plan.</p>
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
                <Fact label="Mic pods" value={plan.micPods} source="estimated" />
              </dl>

              {plan.warnings.map((w) => (
                <p key={w} className="warning">
                  ⚠️ {w}
                </p>
              ))}

              <h3>Why</h3>
              <ul className="reasons">
                {plan.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>

              <p className="note">
                Layout rules and tier ranges are starting defaults, not yet validated. Catalog: {PRODUCTS.length} video bars, every value sourced from manufacturer datasheets.
              </p>
            </>
          )}
        </section>
      </main>

      {plan && recs && <Recommendations result={recs} tierLabel={plan.tier.label} />}
    </div>
  )
}

function Fact({ label, value, source }: { label: string; value: string | number; source: 'entered' | 'estimated' }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {value} <span className={`badge ${source}`}>{source}</span>
      </dd>
    </>
  )
}

export default App
