// Scroll reveal, in the spirit of a GSAP ScrollTrigger fade-up, with no library:
// elements marked data-reveal fade up when they enter the viewport; <Words> headings rise word by word.
import { useEffect, type ElementType } from 'react'

/**
 * Watch every [data-reveal] element that hasn't been revealed yet. Safe to call on every render.
 * Revealed elements get a data-shown attribute (not a class, which React would overwrite on re-render).
 */
export function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-shown])')
    if (!els.length) return
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => el.setAttribute('data-shown', ''))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // In view (or about to be), or already scrolled past after a jump: show it, never leave it blank
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
            e.target.setAttribute('data-shown', '')
            io.unobserve(e.target)
          }
        }
      },
      // Start the fade a little before the element scrolls in, so a fast scroll never lands on an empty section
      { rootMargin: '0px 0px 15% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  })
}

/** Heading whose words slide up from behind a mask, one after another. */
export function Words({ text, as: Tag = 'h2', className }: { text: string; as?: ElementType; className?: string }) {
  const words = text.trim().split(/\s+/)
  return (
    <Tag className={`words ${className ?? ''}`} aria-label={text} data-reveal="">
      {words.map((w, i) => (
        <span key={i} aria-hidden="true">
          <span className="w">
            <span style={{ transitionDelay: `${i * 70}ms` }}>{w}</span>
          </span>{' '}
        </span>
      ))}
    </Tag>
  )
}
