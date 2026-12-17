// Display units for lengths. The engine computes in feet (US datasheets and drawings); this only formats.
export type Units = 'ft' | 'm'
export const FT_PER_M = 3.28084

/** A length for display: '15 ft', or '4.6 m'. Feet are shown as given (callers round them); metres to 0.1 m. */
export function len(ft: number, units: Units = 'ft'): string {
  return units === 'm' ? `${(Math.round((ft / FT_PER_M) * 10) / 10).toString()} m` : `${ft} ft`
}

/** Two lengths as 'L × W ft' / 'L × W m'. */
export function dims(aFt: number, bFt: number, units: Units = 'ft', digits = 1): string {
  return units === 'm'
    ? `${(aFt / FT_PER_M).toFixed(1)} × ${(bFt / FT_PER_M).toFixed(1)} m`
    : `${aFt.toFixed(digits)} × ${bFt.toFixed(digits)} ft`
}
