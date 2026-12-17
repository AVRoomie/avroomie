// Product names (site review 2). A bundle (bar + controller under one part number) has two names: the bundle,
// for cards and the parts list, and the bar itself (\`model\`), for drawings and network tables.
import type { Product } from '../catalog/types'

/** Name a setup is sold and chosen under: the bundle name when there is one, else the bar's model. */
export const setupName = (p: Product) => p.bundle?.name ?? p.model

/** Brand + setup name, e.g. "Logitech Rally Bar + Tap IP". */
export const fullName = (p: Product) => `${p.brand} ${setupName(p)}`

/**
 * A device name without its brand, for drawing boxes that print the brand on its own line:
 * "Logitech Tap IP" by Logitech → "Tap IP"; "Poly TC10" by HP Poly → "TC10".
 */
export function withoutBrand(model: string, brand: string): string {
  for (const prefix of [brand, brand.split(' ').at(-1)!]) {
    if (model.toLowerCase().startsWith(`${prefix.toLowerCase()} `)) return model.slice(prefix.length + 1)
  }
  return model
}
