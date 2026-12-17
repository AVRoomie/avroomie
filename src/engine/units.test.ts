import { describe, expect, it } from 'vitest'
import { dims, len } from './units'

describe('display units', () => {
  it('formats feet as given and metres to 0.1 m', () => {
    expect(len(15)).toBe('15 ft')
    expect(len(15, 'm')).toBe('4.6 m')
    expect(len(23, 'm')).toBe('7 m')
  })
  it('formats room dimensions', () => {
    expect(dims(18, 10.5)).toBe('18.0 × 10.5 ft')
    expect(dims(18, 10.5, 'm')).toBe('5.5 × 3.2 m')
  })
})
