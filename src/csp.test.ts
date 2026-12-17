import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, imageHosts } from '../csp'

describe('content security policy', () => {
  const csp = contentSecurityPolicy()
  it('allows scripts only from the site itself', () => {
    expect(csp).toContain("script-src 'self'")
    expect(csp).not.toMatch(/script-src[^;]*unsafe/)
  })
  it('allows every manufacturer photo host, and only https ones', () => {
    for (const host of imageHosts()) {
      expect(host.startsWith('https://')).toBe(true)
      expect(csp).toContain(host)
    }
  })
  it('blocks plugins and form posts', () => {
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("form-action 'none'")
  })
})
