// The selected setup: mic pod choice, coverage, pros/cons, comparison with the best fit, and the BOM.
import { buildBom, bomToCsv, BOM_DISCLAIMER } from './engine/bom'
import { compare, prosAndCons } from './engine/compare'
import type { Mode, RoomPlan } from './engine/layout'
import type { Recommendation } from './engine/recommend'

interface Props {
  selected: Recommendation
  best: Recommendation | undefined
  ruledOut: string[]
  plan: RoomPlan
  mode: Mode
  displays: 1 | 2
  onPods: (n: number) => void
  schematicHref: string
}

export function SetupDetail({ selected, best, ruledOut, plan, mode, displays, onPods, schematicHref }: Props) {
  const name = `${selected.product.brand} ${selected.product.model}`
  const { pros, cons, info } = prosAndCons(selected)
  const comparison = best ? compare(best, selected, ruledOut) : null
  const bom = buildBom(selected, plan, mode, displays)
  const { micPods: pods, coverage } = selected

  const downloadCsv = () => {
    const title = `AVRoomie: ${name}, ${plan.seats.value} seats, ${mode}, ${displays} display${displays > 1 ? 's' : ''}`
    const blob = new Blob([bomToCsv(bom, title)], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `avroomie-${selected.product.id}-${plan.seats.value}-seats.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <section className="detail">
      <div className="detail-head">
        <span className="brand-name">Selected setup</span>
        <h2>{name}</h2>
        {ruledOut.length > 0 ? (
          <span className="tag bad">Ruled out</span>
        ) : best?.product.id === selected.product.id ? (
          <span className="tag good">Best fit</span>
        ) : (
          <span className="tag">Alternative</span>
        )}
        <a className="csv schematic-link" href={schematicHref} target="_blank" rel="noopener">
          Open schematic ↗
        </a>
      </div>

      <div className="detail-grid" data-reveal="">
        {/* Mic pods */}
        <div className="box">
          <h3>Extra microphones</h3>
          {pods.supported ? (
            <>
              <div className="stepper" role="group" aria-label="Number of extra mic pods">
                {Array.from({ length: pods.pickerMax + 1 }, (_, n) => (
                  <button key={n} className={pods.chosen === n ? 'on' : ''} onClick={() => onPods(n)}>
                    {n}
                    {n === pods.recommended && <span className="rec-dot" title="Recommended" />}
                  </button>
                ))}
              </div>
              <p className="hint">
                Recommended: {pods.recommended}. {pods.model}
                {pods.maxUnknown && '. Maximum not published, so only 1 is offered'}
              </p>
            </>
          ) : (
            <p className="hint">No extra microphone expansion listed for this bar.</p>
          )}
          <ul className="coverage">
            <li>Bar mics: {coverage.barRangeFt !== null ? `${coverage.barRangeFt} ft` : 'range not published'}</li>
            <li>Farthest seat: ≈ {Math.round(coverage.farthestSeatFt)} ft from the display wall</li>
            {pods.chosen > 0 && (
              <li>
                Each pod: {coverage.podRangeFt !== null ? `${coverage.podRangeFt} ft` : 'pickup range not published by the manufacturer'}
              </li>
            )}
            <li className={coverage.coversTable === true ? 'ok' : coverage.coversTable === false ? 'warn' : ''}>
              {coverage.coversTable === true
                ? 'Covers the whole table'
                : coverage.coversTable === false
                  ? 'Far end of the table is beyond the published range'
                  : 'Full coverage cannot be confirmed from published specs'}
            </li>
          </ul>
        </div>

        {/* Pros and cons */}
        <div className="box">
          <h3>Pros and cons</h3>
          <ul className="pc">
            {ruledOut.map((t) => (
              <li key={t} className="warn">
                <span className="icon">✕</span>
                {t}
              </li>
            ))}
            {pros.map((t) => (
              <li key={t} className="ok">
                <span className="icon">+</span>
                {t}
              </li>
            ))}
            {cons.map((t) => (
              <li key={t} className="warn">
                <span className="icon">−</span>
                {t}
              </li>
            ))}
            {info.map((t) => (
              <li key={t} className="info">
                <span className="icon">i</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Compared with the best fit */}
      {comparison && best && best.product.id !== selected.product.id && (
        <div className="box" data-reveal="">
          <h3>Compared with the best fit</h3>
          <p className="headline">{comparison.headline}</p>
          {comparison.differences.length > 0 && (
            <table className="cmp">
              <thead>
                <tr>
                  <th />
                  <th>
                    {best.product.brand} {best.product.model} <span className="tag good">Best fit</span>
                  </th>
                  <th>{name}</th>
                </tr>
              </thead>
              <tbody>
                {comparison.differences.map((d) => (
                  <tr key={d.aspect}>
                    <th>{d.aspect}</th>
                    <td className={d.favors === 'best' ? 'win' : ''}>{d.best}</td>
                    <td className={d.favors === 'selected' ? 'win' : ''}>{d.selected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Bill of materials */}
      <div className="box" data-reveal="">
        <div className="bom-head">
          <h3>Bill of materials</h3>
          <button className="csv" onClick={downloadCsv}>
            Download CSV
          </button>
        </div>
        <table className="bom">
          <thead>
            <tr>
              <th>Category</th>
              <th>Item</th>
              <th>Qty</th>
              <th>Purpose</th>
            </tr>
          </thead>
          <tbody>
            {bom.map((l) => (
              <tr key={l.item}>
                <td>{l.category}</td>
                <td>
                  {l.item}
                  {l.basis !== 'catalog' && <span className={`badge ${l.basis === 'estimate' ? 'estimated' : 'note'}`}>{l.basis}</span>}
                </td>
                <td>{l.qty || '—'}</td>
                <td>{l.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">{BOM_DISCLAIMER}</p>
      </div>
    </section>
  )
}
