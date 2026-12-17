import { specsVerified, warningCount, type RecommendResult } from './engine/recommend'
import { specErrorUrl } from './reportLink'
import { Words } from './reveal'
import { setupName } from './engine/names'

const ICON = { ok: '✓', warn: '!', info: 'i' } as const

interface Props {
  result: RecommendResult
  tierLabel: string
  selectedId: string | undefined
  onSelect: (id: string) => void
}

/** Make a non-button element clickable with mouse and keyboard. */
const clickable = (onClick: () => void) => ({
  role: 'button',
  tabIndex: 0,
  onClick,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick()
    }
  },
})

export function Recommendations({ result, tierLabel, selectedId, onSelect }: Props) {
  const { recommended, excluded } = result

  return (
    <section className="recs">
      <div className="recs-head">
        <Words text="Recommended video bars" />
        <span className="hint">Click any setup to see its pros and cons, its bill of materials, and how it compares</span>
      </div>

      {recommended.length === 0 && (
        <p className="recs-empty">
          No bar in the catalog fits this {tierLabel.toLowerCase()} room yet.
          {excluded.length > 0 && ' Click one below to see why it was ruled out.'}
        </p>
      )}

      <div className="cards">
        {recommended.map((r, i) => (
          <article
            key={r.product.id}
            data-reveal=""
            style={{ '--rd': `${Math.min(i, 3) * 60}ms` } as React.CSSProperties}
            className={`card ${selectedId === r.product.id ? 'selected' : ''}`}
            aria-pressed={selectedId === r.product.id}
            {...clickable(() => onSelect(r.product.id))}
          >
            <header>
              <span className="brand-name">{r.product.brand}</span>
              <h3 className="model">{setupName(r.product)}</h3>
              <div className="card-tags">
                {i === 0 && <span className="pick best">Best fit</span>}
                {selectedId === r.product.id && <span className="pick">✓ Selected</span>}
              </div>
              <p className="rank-basis" title="Setups are ranked by the number of items to check (!), then by fit score.">
                Fit score {r.score} · {warningCount(r) === 0 ? 'nothing to check' : `${warningCount(r)} to check`}
                {specsVerified(r.product) && ` · specs verified ${specsVerified(r.product)}`}
              </p>
            </header>
            <ul className="notes">
              {r.notes.map((n) => (
                <li key={n.text} className={n.tone}>
                  <span className="icon">{ICON[n.tone]}</span>
                  {n.href ? (
                    <a href={n.href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                      {n.text}
                    </a>
                  ) : (
                    n.text
                  )}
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
            <a
              className="report-link"
              href={specErrorUrl(r.product, window.location.href)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
            >
              Report a spec error
            </a>
          </article>
        ))}
      </div>

      {excluded.length > 0 && (
        <>
          <h3 className="ruled-title">
            Ruled out for this room ({excluded.length})
          </h3>
          <div className="ruled">
            {excluded.map((e) => (
              <article
                key={e.product.id}
                className={`ruled-card ${selectedId === e.product.id ? 'selected' : ''}`}
                aria-pressed={selectedId === e.product.id}
                {...clickable(() => onSelect(e.product.id))}
              >
                <span className="brand-name">{e.product.brand}</span>
                <strong>{setupName(e.product)}</strong>
                <span className="why">{e.reasons[0]}</span>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
