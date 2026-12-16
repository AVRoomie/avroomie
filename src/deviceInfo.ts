// Short descriptions for the devices in the 3D room, built from catalog data and the engine's results.
import { imageFor, type DeviceImage } from './catalog/images'
import { displayBottomFor, type DisplayPlan } from './engine/display'
import type { Mode, RoomPlan } from './engine/layout'
import type { Recommendation } from './engine/recommend'

export interface DeviceInfo {
  title: string
  /** Short bullets, a few words each. */
  lines: string[]
  /** Manufacturer photo; without one the card shows the 3D model. */
  image?: DeviceImage
  /** Setup steps from the manufacturer's guide, in order. */
  steps?: string[]
  /** Manufacturer manuals and guides. */
  links?: { label: string; url: string }[]
}

const GUIDE_LABELS: Record<string, string> = {
  datasheet: 'Data sheet',
  byod_admin_guide: 'BYOD admin guide',
  design_guide: 'Room design guide',
  install_guides: 'Installation guides',
  navigator_install: 'Room Navigator installation',
}
export type DeviceKey = 'bar' | 'display' | 'pod' | 'controller' | 'tableConn' | 'laptop' | 'table'

/** Catalog notes can run long; the card shows only the first part. */
const brief = (note: string) => note.split(/:|,|;| connected to| \/ /)[0]

export function deviceInfo(r: Recommendation, plan: RoomPlan, display: DisplayPlan, mode: Mode): Record<DeviceKey, DeviceInfo> {
  const p = r.product
  const pd = p.companions.table_connectivity.options.find((o) => o.usb_pd === true)
  const ctl = p.companions.controller
  const pods = r.micPods
  const range = p.coverage.mic_pickup_range_ft
  const farthest = Math.round(r.coverage.farthestSeatFt)

  return {
    bar: {
      title: `${p.brand} ${p.model}`,
      image: imageFor(p.id),
      lines: [
        'Camera, mics and speakers in one bar',
        range !== null ? `Mics reach ${range} ft (farthest seat ≈ ${farthest} ft)` : 'Mic range not published',
        mode === 'MTR'
          ? p.modes.mtr_compute === 'appliance'
            ? 'Runs Teams Rooms, no PC needed'
            : 'Teams Rooms runs on a separate PC'
          : 'Your laptop runs the meeting',
        'Lens at 48" AFF, under the display',
      ],
      steps: mode === 'BYOD' ? p.byod_setup?.steps : undefined,
      links: Object.entries(p.sources ?? {})
        .filter(([key, url]) => GUIDE_LABELS[key] && url.startsWith('https://'))
        .map(([key, url]) => ({ label: GUIDE_LABELS[key], url })),
    },
    display: {
      title: `${display.count} × ${display.sizeIn}" display`,
      lines: [
        'Commercial 4K, any brand',
        `Sized for the farthest seat (≈ ${farthest} ft)`,
        `Bottom edge at ${displayBottomFor(p.dimensions).affIn}" AFF, clear of the bar`,
        ...(display.count === 2 && mode === 'BYOD' ? ['Extended desktop: laptop is 1, displays are 2 and 3'] : []),
      ],
    },
    pod: {
      title: pods.model ? brief(pods.model) : 'Table microphone',
      image: imageFor(pods.model),
      lines: [
        'Extra mic for seats far from the bar',
        r.coverage.podRangeFt !== null ? `Picks up voices up to ${r.coverage.podRangeFt} ft each way` : 'Pickup range not published',
        `${pods.chosen} in this room (${pods.recommended} recommended)`,
      ],
    },
    controller: {
      title: ctl.model ?? 'Touch controller',
      image: imageFor(ctl.model),
      lines: [
        'Start, join and control meetings',
        ...(ctl.connection ? [`Connection: ${brief(ctl.connection)}`] : []),
        ctl.included ? 'Included with the bar' : ctl.included_in_kit ? `Sold separately, or in kit ${ctl.included_in_kit}` : 'Sold separately',
      ],
    },
    tableConn: {
      title: pd?.model ?? 'Laptop USB-C',
      image: imageFor(pd?.model),
      lines: pd
        ? [
            'One USB-C cable for video, camera and audio',
            pd.usb_pd_watts ? `Charges the laptop up to ${pd.usb_pd_watts}W` : 'Charges the laptop (wattage not published)',
            ...(pd.laptop_requires ? [`Laptop needs ${pd.laptop_requires}`] : []),
            ...(pd.pd_requires ? [`Charging needs: ${brief(pd.pd_requires)}${pd.pd_requires.includes('not included') ? ' (not included)' : ''}`] : []),
          ]
        : ['No table USB-C accessory stated for this bar', 'Laptop connects at the bar'],
    },
    laptop: {
      title: 'Your laptop',
      lines: pd
        ? [`One USB-C cable to the ${pd.model}`, 'Uses the room camera, mics and display', pd.usb_pd_watts ? `Charges at up to ${pd.usb_pd_watts}W` : 'Charges while connected']
        : ['USB-C to the bar', 'Long runs need a USB-C extender'],
    },
    table: {
      title: 'Conference table',
      lines: [`${plan.table.lengthFt.toFixed(1)} × ${plan.table.widthFt} ft`, `Seats ${plan.seats.value}`],
    },
  }
}
