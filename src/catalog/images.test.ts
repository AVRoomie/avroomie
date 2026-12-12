import { describe, expect, it } from 'vitest'
import { PRODUCTS } from './index'
import { IMAGE_KEYS, imageFor } from './images'

describe('device photos', () => {
  it('has a photo for every video bar', () => {
    for (const p of PRODUCTS) expect(imageFor(p.id), p.id).toBeDefined()
  })

  it('only uses keys that exist in the catalog', () => {
    const known = new Set(
      PRODUCTS.flatMap((p) => [
        p.id,
        p.companions.mic_pods.model,
        p.companions.controller.model,
        ...p.companions.table_connectivity.options.map((o) => o.model),
      ]),
    )
    for (const key of IMAGE_KEYS) expect(known.has(key), key).toBe(true)
  })

  it('links every photo and its source page over https, with a credit', () => {
    for (const key of IMAGE_KEYS) {
      const img = imageFor(key)!
      expect(img.src).toMatch(/^https:\/\//)
      expect(img.page).toMatch(/^https:\/\//)
      expect(img.credit).not.toBe('')
    }
  })
})
