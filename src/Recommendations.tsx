import type { RecommendResult } from './engine/recommend'

const ICON = { ok: '✓', warn: '!', info: 'i' } as const

export function Recommendations({ result, tierLabel }: { result: RecommendResult; tierLabel: string }) {
  const { recommended, excluded } = result

  return (
    <section className="recs">
      <div className="recs-head">
        <h2>Recommended video bars</h2>
        <span className="hint">
          Brand-neutral · ranked by fit and fewest add-ons · every value from manufacturer data
        </span>
      </div>

      {recommended.length === 0 && (
        <p className="recs-empty">
          No bar in the catalog fits this {tierLabel.toLowerCase()} room yet.
          {excluded.length > 0 && ' Here is why each one was ruled out.'}
        </p>
      )}

      <div className="cards">
        {recommended.map((r, i) => (
          <article key={r.product.id} className={`card ${i === 0 ? 'top' : ''}`}>
            <header>
              <span className="brand-name">{r.product.brand}</span>
              <h3 className="model">{r.product.model}</h3>
              {i === 0 && <span className="pick">Best fit</span>}
            </header>
            <ul className="notes">
              {r.notes.map((n) => (
                <li key={n.text} className={n.tone}>
                  <span className="icon">{ICON[n.tone]}</span>
                  {n.text}
                </li>
              ))}
            </ul>
            {r.addOns.length > 0 && (
              <div className="addons">
                <span className="addons-title">Also needs</span>
                <ul>
                  {r.addOns.map((a) => (
                    <li key={a.item}>
                      <strong>{a.item}</strong>: {a.why}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>

      {excluded.length > 0 && (
        <details className="excluded" open={recommended.length === 0}>
          <summary>
            {excluded.length} bar{excluded.length > 1 ? 's' : ''} ruled out
          </summary>
          <ul>
            {excluded.map((e) => (
              <li key={e.product.id}>
                <strong>
                  {e.product.brand} {e.product.model}
                </strong>
                : {e.reasons.join('; ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
