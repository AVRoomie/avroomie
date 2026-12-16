// Loads every product file in data/products/ at build time (Vite's import.meta.glob).
// Adding a product = adding a JSON file; no code change.
import type { Product } from './types'

const files = import.meta.glob<Product>('../../data/products/*.json', { eager: true, import: 'default' })

const byId = (a: Product, b: Product) => a.id.localeCompare(b.id)

/** Shipping products: what the planner recommends by default. */
export const PRODUCTS: Product[] = Object.values(files)
  .filter((p) => p.status === 'active')
  .sort(byId)

/** Announced, not yet shipping: shown only when the user turns on "Show announced products". */
export const ANNOUNCED: Product[] = Object.values(files)
  .filter((p) => p.status === 'announced')
  .sort(byId)
