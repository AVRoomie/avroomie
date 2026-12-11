// Compact room-size chips shown inside the stage. Clicking one sets a typical seat count for that size.
import { TIERS } from './engine/layout'

/** Typical seat count used for each room size. */
const TYPICAL: Record<string, number> = { huddle: 4, small: 6, medium: 10, large: 16 }

export function TierPicker({ current, onPick }: { current: string | undefined; onPick: (seats: number) => void }) {
  return (
    <div className="size-chips" role="group" aria-label="Room size">
      {TIERS.map((tier) => (
        <button
          key={tier.id}
          className={current === tier.id ? 'on' : ''}
          onClick={() => onPick(TYPICAL[tier.id] ?? tier.maxSeats)}
          title={`${tier.label} room, up to ${tier.maxSeats} seats`}
        >
          {tier.label}
          <small>≤{tier.maxSeats}</small>
        </button>
      ))}
    </div>
  )
}
