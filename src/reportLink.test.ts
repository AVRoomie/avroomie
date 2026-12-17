import { describe, expect, it } from 'vitest'
import { PRODUCTS } from './catalog'
import { specErrorUrl } from './reportLink'

describe('report a spec error link', () => {
  it('opens the spec-error issue form with the product and page filled in', () => {
    const p = PRODUCTS.find((x) => x.id === 'logitech-rally-bar-mini')!
    const url = new URL(specErrorUrl(p, 'https://avroomie.github.io/avroomie/?seats=8'))
    expect(url.origin + url.pathname).toBe('https://github.com/AVRoomie/avroomie/issues/new')
    expect(url.searchParams.get('template')).toBe('spec-error.yml')
    expect(url.searchParams.get('title')).toBe('Spec error: Logitech Rally Bar Mini')
    expect(url.searchParams.get('product')).toBe('Logitech Rally Bar Mini (logitech-rally-bar-mini)')
    expect(url.searchParams.get('page')).toBe('https://avroomie.github.io/avroomie/?seats=8')
  })
})
