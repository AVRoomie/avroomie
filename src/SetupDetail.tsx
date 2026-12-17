// The selected setup: pros/cons, comparison with the best fit, and the BOM.
import { buildBom, BOM_DISCLAIMER } from './engine/bom'
import { BomTable, downloadBomCsv } from './PartsList'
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
  schematicHref: string
}

export function SetupDetail({ selected, best, ruledOut, plan, mode, displays, schematicHref }: Props) {
  const name = `${selected.product.brand} ${selected.product.model}`
  const { pros, cons, info } = prosAndCons(selected)
  const comparison = best ? compare(best, selected, ruledOut) : null
  const bom = buildBom(selected, plan, mode, displays)

  const downloadCsv = () =>
    downloadBomCsv(
      bom,
      `AVRoomie: ${name}, ${plan.seats.value} seats, ${mode}, ${displays} display${displays > 1 ? 's' : ''}`,
      `avroomie-${selected.product.id}-${plan.seats.value}-seats.csv`,
    )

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

      {/* Pros and cons */}
      <div className="box" data-reveal="">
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

      {/* Compared with the best fit */}
      {comparison && best && best.product.id !== selected.product.id && (
        <div className="box" data-reveal="">
          <h3>Compared with the best fit</h3>
          <p className="headline">{comparison.headline}</p>
          {comparison.differences.length > 0 && (
            <div className="table-scroll">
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
            </div>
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
        <BomTable bom={bom} />
        <p className="note">{BOM_DISCLAIMER}</p>
      </div>
    </section>
  )
}
