// "Report a spec error" link: opens the GitHub issue form (.github/ISSUE_TEMPLATE/spec-error.yml) with the product
// and the current AVRoomie link already filled in.
import type { Product } from './catalog/types'
import { fullName } from './engine/names'

const ISSUES = 'https://github.com/AVRoomie/avroomie/issues/new'

export function specErrorUrl(p: Product, pageUrl: string): string {
  const q = new URLSearchParams({
    template: 'spec-error.yml',
    title: `Spec error: ${fullName(p)}`,
    product: `${fullName(p)} (${p.id})`,
    page: pageUrl,
  })
  return `${ISSUES}?${q}`
}
