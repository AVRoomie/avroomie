// Loads every product file in data/products/ at build time (Vite's import.meta.glob).
// Adding a product = adding a JSON file; no code change.
import type { Product } from './types'

const files = import.meta.glob<Product>('../../data/products/*.json', { eager: true, import: 'default' })

export const PRODUCTS: Product[] = Object.values(files)
  .filter((p) => p.status === 'active')
  .sort((a, b) => a.id.localeCompare(b.id))
