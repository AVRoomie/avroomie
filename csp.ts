// Content Security Policy for the built site. GitHub Pages can't send response headers, so the policy goes in a
// <meta> tag. It is added at build time only: the Vite dev server needs inline scripts and a websocket.
import images from './data/device-images.json' with { type: 'json' }

/** Hosts the manufacturer photos come from, read from the photo list so the two never drift apart. */
export const imageHosts = (): string[] =>
  [...new Set(Object.values(images as Record<string, { src: string }>).map((i) => new URL(i.src).origin))].sort()

export function contentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    // React sets style attributes on SVG drawings and cards
    "style-src 'self' 'unsafe-inline'",
    // data: = the 3D model snapshot on device cards; blob: = the parts-list CSV download
    `img-src 'self' data: blob: ${imageHosts().join(' ')}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
}
