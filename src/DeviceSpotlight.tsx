// The card that opens over the blurred 3D room when a device is clicked: photo on the left, short facts on the right.
import { useEffect, useRef, useState } from 'react'
import type { DeviceInfo } from './deviceInfo'

export interface Spotlight {
  info: DeviceInfo
  /** Picture of the device's 3D model, used when there is no manufacturer photo or it fails to load. */
  model: string
}

export function DeviceSpotlight({ info, model, onClose }: Spotlight & { onClose: () => void }) {
  const [failed, setFailed] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => card.current?.focus({ preventScroll: true }), [])
  const photo = failed ? undefined : info.image

  return (
    <div className="spotlight" onClick={onClose}>
      <div ref={card} tabIndex={-1} className="spotlight-card" role="dialog" aria-label={info.title} onClick={(e) => e.stopPropagation()}>
        <button className="spotlight-close" onClick={onClose} aria-label="Close and return to the room">
          ×
        </button>
        <div className="spotlight-photo">
          {photo ? (
            // no-referrer: the manufacturer's server isn't told which plan the photo was opened from
            <img
              src={photo.src}
              alt={info.title}
              className={photo.look && `look-${photo.look}`}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
            />
          ) : (
            <img src={model} alt={`${info.title}, 3D model`} />
          )}
        </div>
        <div className="spotlight-info">
          <h4>{info.title}</h4>
          <ul>
            {info.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {info.steps && (
            <>
              <h5>Setup (laptop-only room)</h5>
              <ol className="spotlight-steps">
                {info.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </>
          )}
          {info.links && info.links.length > 0 && (
            <p className="spotlight-links">
              {info.links.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
                  {l.label}
                </a>
              ))}
            </p>
          )}
          {photo && (
            <p className="spotlight-credit">
              Photo:{' '}
              <a href={photo.page} target="_blank" rel="noopener noreferrer">
                {photo.credit}
              </a>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
