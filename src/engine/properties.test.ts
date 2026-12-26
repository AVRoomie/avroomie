// Property-based tests: instead of hand-picked rooms, fast-check generates hundreds of random ones and checks that a
// rule holds for all of them. On failure it prints the simplest room that breaks the rule, plus a seed to replay it.
import * as fc from 'fast-check'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANNOUNCED, PRODUCTS } from '../catalog'
import type { Product } from '../catalog/types'
import { planRoom, TIERS, tierForSeats, type Mode } from './layout'
import { explain, micPodsNeeded, MIC_DESIGN_MARGIN, MIC_DESIGN_MARGIN_REFLECTIVE, recommend, type RecommendInput, type Surface } from './recommend'

/** Freezes a value all the way down, so any attempt by the engine to change it throws. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}

const CATALOG = deepFreeze([...PRODUCTS, ...ANNOUNCED])
const LENGTH_LIMITS = [...new Set(CATALOG.flatMap((p) => p.coverage.max_room_length_ft ?? []))]

// fast-check 5 runs every property asynchronously: always `await` fc.assert, or a failure is not tied to its test
const RUNS = { numRuns: 500 }

const seatsArb = fc.integer({ min: 2, max: 20 })

/** Any length from a tight huddle room to well past every rating, with extra weight on and just around the ratings. */
const lengthArb = fc.oneof(
  fc.double({ min: 8, max: 45, noNaN: true }),
  fc.constantFrom(...LENGTH_LIMITS.flatMap((ft) => [ft - 0.01, ft, ft + 0.01])),
)
const sizeArb = fc.record({ lengthFt: lengthArb, widthFt: fc.double({ min: 6, max: 25, noNaN: true }) })

/** The three ways to describe a room: seats only (size estimated), size only (seats estimated), or both entered. */
const roomArb = fc.oneof(
  fc.record({ seats: seatsArb }),
  sizeArb,
  fc.tuple(seatsArb, sizeArb).map(([seats, size]) => ({ seats, ...size })),
)

const inputArb: fc.Arbitrary<RecommendInput> = fc
  .record({
    room: roomArb,
    mode: fc.constantFrom<Mode>('BYOD', 'MTR'),
    displays: fc.constantFrom<1 | 2>(1, 2),
    surfaces: fc.subarray<Surface>(['glass', 'hard-floor', 'high-ceiling']),
    windowsFacingCamera: fc.boolean(),
  })
  .map(({ room, ...rest }) =>
    deepFreeze({ ...rest, plan: planRoom({ ...room, mode: rest.mode, displays: rest.displays })! }),
  )

describe('property: room tiers', () => {
  it('any seat count from 2 to 20 is in exactly one tier, and tierForSeats returns it', async () => {
    await fc.assert(
      fc.property(seatsArb, (seats) => {
        // Checked against the tier table itself: tierForSeats alone would hide a gap or an overlap
        const matches = TIERS.filter((t) => t.minSeats <= seats && seats <= t.maxSeats)
        expect(matches).toHaveLength(1)
        expect(tierForSeats(seats)).toBe(matches[0])
      }),
      RUNS,
    )
  })
})

describe('property: mic pods are never negative', () => {
  // Every catalog bar today publishes a mic range; the copies without one also cover the tier-default fallback
  const noRange = (p: Product): Product => ({ ...p, id: `${p.id}-no-range`, coverage: { ...p.coverage, mic_pickup_range_ft: null } })
  const bars = deepFreeze([...CATALOG, ...CATALOG.map(noRange)])

  it('micPodsNeeded', async () => {
    await fc.assert(
      fc.property(inputArb, fc.constantFrom(MIC_DESIGN_MARGIN, MIC_DESIGN_MARGIN_REFLECTIVE, 1), ({ plan }, margin) => {
        for (const p of bars) expect(micPodsNeeded(p, plan, margin), p.id).toBeGreaterThanOrEqual(0)
      }),
      RUNS,
    )
  })

  it('explain, with any pod count picked by the user (or none), and recommend', async () => {
    const pickedArb = fc.option(fc.oneof(fc.integer({ min: -10, max: 10 }), fc.integer()), { nil: undefined })
    await fc.assert(
      fc.property(inputArb, pickedArb, (input, picked) => {
        const setups = [...bars.map((p) => explain(p, input, { micPods: picked })), ...recommend(bars, input).recommended]
        for (const { product, micPods, coverage } of setups) {
          expect(micPods.recommended, product.id).toBeGreaterThanOrEqual(0)
          expect(micPods.pickerMax, product.id).toBeGreaterThanOrEqual(0)
          expect(micPods.chosen, product.id).toBeGreaterThanOrEqual(0)
          expect(micPods.chosen, product.id).toBeLessThanOrEqual(micPods.pickerMax)
          expect(coverage.podPositionsFt, product.id).toHaveLength(micPods.chosen)
        }
      }),
      RUNS,
    )
  })
})

describe('property: recommend is deterministic', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  // The cards depend on today's date (certification end, stale specs), so each run holds the clock at one generated
  // moment. That also rules out a failure when a real run crosses midnight.
  it('the same room on the same day gives the same result, and nothing passed in is changed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const nowArb = fc.date({ min: new Date('2026-12-01T00:00:00Z'), max: new Date('2030-12-31T23:59:59Z'), noInvalidDate: true })
    await fc.assert(
      fc.property(inputArb, inputArb, nowArb, (input, otherRoom, now) => {
        vi.setSystemTime(now)
        // The catalog and both inputs are frozen (see deepFreeze), so changing either would throw here
        const first = structuredClone(recommend(CATALOG, input))
        recommend(CATALOG, otherRoom) // a different room in between must leave nothing behind
        expect(recommend(CATALOG, structuredClone(input))).toStrictEqual(first)
      }),
      RUNS,
    )
  })
})

describe('property: recommended bars respect the published limits', () => {
  /** True when this one published limit is all that keeps the bar out: without it, the bar is recommended. */
  const onlyBlockedBy = (limit: 'max_seats' | 'max_room_length_ft', p: Product, input: RecommendInput) =>
    recommend([p], input).recommended.length === 0 &&
    recommend([{ ...p, coverage: { ...p.coverage, [limit]: null } }], input).recommended.length === 1

  it('never more seats than max_seats', async () => {
    const seen = { withinLimit: 0, blockedByLimit: 0 }
    await fc.assert(
      fc.property(inputArb, (input) => {
        for (const { product } of recommend(CATALOG, input).recommended) {
          const max = product.coverage.max_seats
          if (max === null) continue // the manufacturer publishes no limit
          expect(input.plan.seats.value, product.id).toBeLessThanOrEqual(max)
          seen.withinLimit++
        }
        if (CATALOG.some((p) => onlyBlockedBy('max_seats', p, input))) seen.blockedByLimit++
      }),
      RUNS,
    )
    // Guard against a test that passes because it never met a limit
    expect(seen.withinLimit).toBeGreaterThan(0)
    expect(seen.blockedByLimit).toBeGreaterThan(0)
  })

  it('never an entered room longer than max_room_length_ft (an estimated length only warns, by design)', async () => {
    const seen = { withinLimit: 0, blockedByLimit: 0 }
    await fc.assert(
      fc.property(
        inputArb.filter(({ plan }) => plan.lengthFt.source === 'entered'),
        (input) => {
          for (const { product } of recommend(CATALOG, input).recommended) {
            const max = product.coverage.max_room_length_ft
            if (max == null) continue // the manufacturer publishes no limit
            expect(input.plan.lengthFt.value, product.id).toBeLessThanOrEqual(max)
            seen.withinLimit++
          }
          if (CATALOG.some((p) => onlyBlockedBy('max_room_length_ft', p, input))) seen.blockedByLimit++
        },
      ),
      RUNS,
    )
    expect(seen.withinLimit).toBeGreaterThan(0)
    expect(seen.blockedByLimit).toBeGreaterThan(0)
  })
})
