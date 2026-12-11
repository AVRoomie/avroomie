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

export function sizeDisplay(farthestViewerFt: number, count: 1 | 2, roomWidthFt: number): DisplayPlan {
  const requiredIn = (farthestViewerFt * 12) / VIEWING_RATIO / H
  const fit = STANDARD_SIZES_IN.find((s) => s >= requiredIn)
  const sizeIn = fit ?? STANDARD_SIZES_IN[STANDARD_SIZES_IN.length - 1]
  const warnings: string[] = []
  if (!fit) {
    warnings.push(
      `The farthest seat needs about ${Math.ceil(requiredIn)}" for comfortable viewing; ${sizeIn}" is the largest standard size, so consider a larger display or projection.`,
    )
  }
  const { widthIn, heightIn } = displayDimensions(sizeIn)
  const wallIn = roomWidthFt * 12
  const totalIn = count * widthIn + (count - 1) * 4
  if (totalIn > wallIn - 24) {
    warnings.push(`${count} × ${sizeIn}" displays are about ${Math.round(totalIn)}" wide, which is tight on a ${Math.round(wallIn)}" wall.`)
  }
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
