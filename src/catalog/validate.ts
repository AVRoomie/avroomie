// Catalog sanity checks: data slips a person would catch on review, reported as warnings (not failures).
// Run by validate.test.ts, so a slip shows up in the test output.
import tierData from '../../data/room-tiers.json'
import { micPodCompatible } from '../engine/recommend'
import type { Product } from './types'

const TIER_ORDER: string[] = tierData.tiers.map((t) => t.id)

/** The largest room tier a bar is made for (index into the tier order). */
const largestTier = (p: Product) => Math.max(...p.coverage.room_types.map((t) => TIER_ORDER.indexOf(t)))

export function catalogWarnings(products: Product[]): string[] {
  const warnings: string[] = []

  // A2: a bar's mic accessory must be on its own compatibility list
  for (const p of products) {
    if (!micPodCompatible(p)) {
      warnings.push(`${p.id}: mic accessory "${p.companions.mic_pods.model}" is not on the bar's compatible_accessories list`)
    }
  }

  // A3: within a brand, a bar made for bigger rooms should not have a shorter mic range than one for smaller rooms
  for (const big of products) {
    for (const small of products) {
      const a = big.coverage.mic_pickup_range_ft
      const b = small.coverage.mic_pickup_range_ft
      if (big.brand !== small.brand || a === null || b === null) continue
      if (largestTier(big) > largestTier(small) && a < b) {
        warnings.push(`${big.id} (${a} ft) is made for bigger rooms than ${small.id} (${b} ft) but has a shorter mic range: re-check both datasheets`)
      }
    }
  }
  return warnings
}
