// Compare a chosen setup with the best fit, aspect by aspect, in plain language.
import { ASPECT_LABEL, type Aspect, type Note, type Recommendation, type Tone } from './recommend'

export interface Difference {
  aspect: string
  best: string
  selected: string
  /** Which side is better on this aspect. */
  favors: 'best' | 'selected' | 'neither'
}

export interface Comparison {
  /** One-line summary of why the best fit ranks where it does relative to the selection. */
  headline: string
  differences: Difference[]
}

const RANK: Record<Tone, number> = { ok: 2, info: 1, warn: 0 }

/** Score impact of everything a setup says about one aspect. */
const impactOf = (notes: Note[], aspect: Aspect) =>
  notes.filter((n) => n.aspect === aspect).reduce((sum, n) => sum + (n.impact ?? 0), 0)

/** The most telling note per aspect (worst tone first, since one warning outweighs a pro). */
function byAspect(notes: Note[]): Map<Aspect, Note> {
  const map = new Map<Aspect, Note>()
  for (const n of notes) {
    const current = map.get(n.aspect)
    if (!current || RANK[n.tone] < RANK[current.tone]) map.set(n.aspect, n)
  }
  return map
}

export function compare(best: Recommendation, selected: Recommendation, ruledOut: string[] = []): Comparison {
  const name = `${selected.product.brand} ${selected.product.model}`
  const bestName = `${best.product.brand} ${best.product.model}`

  if (ruledOut.length) {
    return {
      headline: `${name} was ruled out for this room: ${ruledOut.join('; ')}.`,
      differences: ruledOut.map((r) => ({ aspect: 'Hard requirement', best: 'Meets it', selected: r, favors: 'best' })),
    }
  }
  if (best.product.id === selected.product.id) {
    return { headline: `${name} is the best fit for this room.`, differences: [] }
  }

  const a = byAspect(best.notes)
  const b = byAspect(selected.notes)
  const differences: Difference[] = []
  for (const aspect of Object.keys(ASPECT_LABEL) as Aspect[]) {
    const x = a.get(aspect)
    const y = b.get(aspect)
    if (!x && !y) continue
    if (x?.text === y?.text) continue
    // Judge the capability (the note's tone) first; score impact only breaks ties. Add-on cost has its own row.
    // An aspect only one side mentions (e.g. a laptop requirement) is not a win for either.
    let favors: Difference['favors'] = 'neither'
    if (x && y) {
      const rx = RANK[x.tone]
      const ry = RANK[y.tone]
      const ix = impactOf(best.notes, aspect)
      const iy = impactOf(selected.notes, aspect)
      if (rx !== ry) favors = rx > ry ? 'best' : 'selected'
      else if (ix !== iy) favors = ix > iy ? 'best' : 'selected'
    }
    differences.push({
      aspect: ASPECT_LABEL[aspect],
      best: x?.text ?? 'Not applicable',
      selected: y?.text ?? 'Not applicable',
      favors,
    })
  }

  const extra = selected.addOns.length - best.addOns.length
  if (extra !== 0) {
    differences.push({
      aspect: 'Add-ons to buy',
      best: `${best.addOns.length}`,
      selected: `${selected.addOns.length}`,
      favors: extra > 0 ? 'best' : 'selected',
    })
  }

  const wins = differences.filter((d) => d.favors === 'best').map((d) => d.aspect.toLowerCase())
  const headline = wins.length
    ? `${bestName} ranks higher on ${wins.slice(0, 3).join(', ')}.`
    : `${bestName} and ${name} are close; the ranking comes down to fewer add-ons and published specs.`
  return { headline, differences }
}

/** Split a setup's notes into pros, cons and good-to-know. */
export function prosAndCons(r: Recommendation) {
  return {
    pros: r.notes.filter((n) => n.tone === 'ok').map((n) => n.text),
    cons: r.notes.filter((n) => n.tone === 'warn').map((n) => n.text),
    info: r.notes.filter((n) => n.tone === 'info').map((n) => n.text),
  }
}
