// Extra microphones: how many mic pods to add, and whether the mics then reach the whole table.
import type { Recommendation } from './engine/recommend'
import { len, type Units } from './engine/units'

export function MicPicker({ selected, onPods, units = 'ft' }: { selected: Recommendation; onPods: (n: number) => void; units?: Units }) {
  const { micPods: pods, coverage } = selected
  return (
    <div className="mic-picker">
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
        <li>
          Bar mics:{' '}
          {coverage.seatLimit
            ? `rated for up to ${coverage.seatLimit} people${coverage.barRangeFt !== null ? ` within ${len(coverage.barRangeFt, units)}` : ''}`
            : coverage.barRangeFt !== null
              ? len(coverage.barRangeFt, units)
              : 'range not published'}
        </li>
        <li>Farthest seat: ≈ {len(Math.round(coverage.farthestSeatFt), units)} from the display wall</li>
        {pods.chosen > 0 && (
          <li>
            Each pod: {coverage.podRangeFt !== null ? `${len(coverage.podRangeFt, units)} each way` : 'pickup range not published by the manufacturer'}
          </li>
        )}
        <li className={coverage.coversTable === true ? 'ok' : coverage.coversTable === false ? 'warn' : ''}>
          {coverage.coversTable === true
            ? 'Covers the whole table'
            : coverage.coversTable === false
              ? coverage.seatLimit
                ? `More than ${coverage.seatLimit} people: add an external mic`
                : 'Far end of the table is beyond the published range'
              : 'Full coverage cannot be confirmed from published specs'}
        </li>
      </ul>
    </div>
  )
}
