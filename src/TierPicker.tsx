// Room-size cards with a small rendered room each. Clicking one sets a typical seat count for that size.
import { displayDimensions, sizeDisplay } from './engine/display'
import { planRoom, TIERS, type Mode } from './engine/layout'
import { farthestSeatFt } from './engine/recommend'
import { RoomScene } from './RoomScene'

/** Typical seat count shown for each room size. */
const TYPICAL: Record<string, number> = { huddle: 4, small: 6, medium: 10, large: 16 }

export function TierPicker({ current, mode, onPick }: { current: string | undefined; mode: Mode; onPick: (seats: number) => void }) {
  return (
    <div className="tier-cards">
      {TIERS.map((tier, i) => {
        const seats = TYPICAL[tier.id] ?? tier.maxSeats
        const displays = (tier.displays.includes(2) && tier.id === 'large' ? 2 : 1) as 1 | 2
        const plan = planRoom({ seats, displays, mode })!
        const d = sizeDisplay(farthestSeatFt(plan), displays, plan.widthFt.value)
        const dim = displayDimensions(d.sizeIn)
        return (
          <button
            key={tier.id}
            className={`tier-card ${current === tier.id ? 'on' : ''}`}
            onClick={() => onPick(seats)}
            data-reveal=""
            style={{ '--rd': `${i * 90}ms` } as React.CSSProperties}
          >
            <RoomScene
              plan={plan}
              mode={mode}
              displays={displays}
              displayWidthFt={dim.widthIn / 12}
              displayHeightFt={dim.heightIn / 12}
              showCoverage={false}
              animate={false}
              className="mini"
            />
            <strong>Up to {tier.maxSeats}</strong>
            <span>{tier.label} room</span>
          </button>
        )
      })}
    </div>
  )
}
