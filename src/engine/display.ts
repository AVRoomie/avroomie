// Display sizing (spec §11). Pure logic.
// Rule of thumb, not a full AVIXA DISCAS calculation: the farthest viewer should sit no farther than
// 8 × the image height (the "general viewing" end of the legacy 4-6-8 rule). Brand-neutral standard sizes.

/** Standard corporate display sizes (diagonal, inches). */
export const STANDARD_SIZES_IN = [55, 65, 75, 85, 98] as const
export type DisplaySize = (typeof STANDARD_SIZES_IN)[number]

/** Farthest viewer ≤ VIEWING_RATIO × image height. */
export const VIEWING_RATIO = 8

/** 16:9 image: height and width as a fraction of the diagonal. */
const H = 9 / Math.hypot(16, 9)
const W = 16 / Math.hypot(16, 9)

export interface DisplayPlan {
  sizeIn: DisplaySize
  /** Smallest diagonal that meets the rule, before rounding up to a standard size. */
  requiredIn: number
  widthIn: number
  heightIn: number
  count: 1 | 2
  rule: string
  warnings: string[]
}

export function displayDimensions(diagonalIn: number) {
  return { widthIn: diagonalIn * W, heightIn: diagonalIn * H }
}

/** Mounting heights in inches above finished floor (AFF). Reference defaults, adjust to site. */
export const ELEVATION = {
  lensAffIn: 48, // camera lens centre
  displayBottomAffIn: 51, // bottom edge of the display, just above the bar
  ceilingAffIn: 108, // 9'-0" ceiling
  source: 'Reference defaults from a typical corporate integrator elevation; confirm on site.',
}

/** Space between the top of the bar (and its mount) and the bottom of the display. */
export const BAR_CLEARANCE_IN = 1

export interface BarSize {
  height_in: number | null
  mount_offset_in?: number | null
}

/**
 * Bottom of the display, in inches above the floor (task D4). The lens stays at its height (near seated eye
 * level, so the far end sees people straight on) and the display goes up to clear the bar:
 * lens + half the bar + mount offset + clearance, rounded up to the inch, never below the reference default.
 * Without a published bar height, the default stands and the drawing says to verify on site.
 */
export function displayBottomFor(bar?: BarSize): { affIn: number; note?: string } {
  if (bar?.height_in == null) {
    return { affIn: ELEVATION.displayBottomAffIn, note: 'Verify bar height and mount clearance on site.' }
  }
  const fromBar = Math.ceil(ELEVATION.lensAffIn + bar.height_in / 2 + (bar.mount_offset_in ?? 0) + BAR_CLEARANCE_IN)
  return {
    affIn: Math.max(fromBar, ELEVATION.displayBottomAffIn),
    note: bar.mount_offset_in == null ? 'Bar height per datasheet; mount offset not published, verify clearance on site.' : undefined,
  }
}

/** Height of the 2-gang box behind the display (its centre), in inches above the floor. */
export const wallBoxAffIn = (displayHeightIn: number, displayBottomAffIn = ELEVATION.displayBottomAffIn) => displayBottomAffIn + displayHeightIn / 2

/** Gap between two side-by-side displays, and the free wall to keep on each side of them. */
const DISPLAY_GAP_IN = 4
const WALL_MARGIN_IN = 12

/** Width of the whole display group, gap included. */
export const groupWidthIn = (sizeIn: number, count: 1 | 2) => count * displayDimensions(sizeIn).widthIn + (count - 1) * DISPLAY_GAP_IN

/** Wall width the display group needs, with a margin on each side. */
export const wallNeededFt = (sizeIn: number, count: 1 | 2) => (groupWidthIn(sizeIn, count) + 2 * WALL_MARGIN_IN) / 12

/** Smallest standard size that meets the viewing rule; undefined when even the largest is too small. */
const sizeForDistance = (farthestViewerFt: number) => STANDARD_SIZES_IN.find((s) => s >= requiredDiagonalIn(farthestViewerFt))
const requiredDiagonalIn = (farthestViewerFt: number) => (farthestViewerFt * 12) / VIEWING_RATIO / H

/** Narrowest wall (rounded up to half a foot) that holds the displays this viewing distance calls for. */
export function wallForDisplaysFt(farthestViewerFt: number, count: 1 | 2): number {
  const sizeIn = sizeForDistance(farthestViewerFt) ?? STANDARD_SIZES_IN[STANDARD_SIZES_IN.length - 1]
  return Math.ceil(wallNeededFt(sizeIn, count) * 2) / 2
}

export function sizeDisplay(farthestViewerFt: number, count: 1 | 2, roomWidthFt: number): DisplayPlan {
  const requiredIn = requiredDiagonalIn(farthestViewerFt)
  const ideal = sizeForDistance(farthestViewerFt)
  const wanted = ideal ?? STANDARD_SIZES_IN[STANDARD_SIZES_IN.length - 1]
  const warnings: string[] = []
  if (!ideal) {
    warnings.push(
      `The farthest seat needs about ${Math.ceil(requiredIn)}" for comfortable viewing; ${wanted}" is the largest standard size, so consider a larger display or projection.`,
    )
  }

  // The wall has the last word: step down to the largest size that fits on it.
  const fitting = STANDARD_SIZES_IN.filter((s) => s <= wanted && wallNeededFt(s, count) <= roomWidthFt)
  const sizeIn = fitting.at(-1) ?? STANDARD_SIZES_IN[0]
  const name = count === 2 ? 'two displays' : 'a display'
  if (fitting.length === 0) {
    warnings.push(
      `The ${roomWidthFt} ft wall is too narrow for ${name}: ${count} × ${sizeIn}" needs about ${wallNeededFt(sizeIn, count).toFixed(1)} ft.${count === 2 ? ' Use one display.' : ''}`,
    )
  } else if (sizeIn < wanted) {
    warnings.push(
      `${sizeIn}" is the largest size that fits ${name} on the ${roomWidthFt} ft wall. The farthest seat calls for ${wanted}", so content may look small from there${count === 2 ? '; one larger display is an alternative' : ''}.`,
    )
  }

  const { widthIn, heightIn } = displayDimensions(sizeIn)
  return {
    sizeIn,
    requiredIn,
    widthIn,
    heightIn,
    count,
    rule: `Farthest seat ≈ ${Math.round(farthestViewerFt)} ft; image height ≥ 1/${VIEWING_RATIO} of that distance (rule of thumb, not a full AVIXA DISCAS calculation).`,
    warnings,
  }
}
