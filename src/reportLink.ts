// "Report a spec error" link: opens the GitHub issue form (.github/ISSUE_TEMPLATE/spec-error.yml) with the product
// and the current AVRoomie link already filled in.
import type { Product } from './catalog/types'

const ISSUES = 'https://github.com/AVRoomie/avroomie/issues/new'

export function specErrorUrl(p: Product, pageUrl: string): string {
  const q = new URLSearchParams({
    template: 'spec-error.yml',
    title: `Spec error: ${p.brand} ${p.model}`,
    product: `${p.brand} ${p.model} (${p.id})`,
    page: pageUrl,
  })
  return `${ISSUES}?${q}`
}
