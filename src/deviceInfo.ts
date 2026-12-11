// Short descriptions for the devices in the 3D room, built from catalog data and the engine's results.
import type { DisplayPlan } from './engine/display'
import type { Mode, RoomPlan } from './engine/layout'
import type { Recommendation } from './engine/recommend'

export interface DeviceInfo {
  title: string
  lines: string[]
}
export type DeviceKey = 'bar' | 'display' | 'pod' | 'controller' | 'tableConn' | 'laptop' | 'table'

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
      lines: [
        'Video bar: camera, microphones and speakers in one unit.',
        range !== null ? `Built-in mics reach ${range} ft; the farthest seat is about ${farthest} ft away.` : 'Mic pickup range not published.',
        mode === 'MTR'
          ? p.modes.mtr_compute === 'appliance'
            ? 'Runs Microsoft Teams Rooms on the bar, no PC needed.'
            : 'Teams Rooms runs on a separate PC.'
          : 'In BYOD, the laptop uses the bar as its camera, mics and speakers.',
        'Mounted under the display, camera lens at 48" AFF.',
      ],
    },
    display: {
      title: `${display.count} × ${display.sizeIn}" display`,
      lines: [
        'Commercial 4K display, any brand.',
        `Sized for the farthest seat (≈ ${farthest} ft): picture height at least 1/8 of that distance.`,
        'Bottom edge at 51" AFF, just above the video bar.',
        ...(display.count === 2 && mode === 'BYOD' ? ['BYOD extended desktop: laptop is display 1, room displays are 2 and 3.'] : []),
      ],
    },
    pod: {
      title: pods.model ?? 'Table microphone',
      lines: [
        'Extra table microphone for people far from the bar.',
        r.coverage.podRangeFt !== null ? `Pickup range ${r.coverage.podRangeFt} ft.` : 'Pickup range not published by the manufacturer.',
        ...(p.companions.mic_pods.topology ? [`${p.companions.mic_pods.topology}.`] : []),
        `In this setup: ${pods.chosen} (recommended ${pods.recommended}).`,
      ],
    },
    controller: {
      title: ctl.model ?? 'Touch controller',
      lines: [
        'Touch controller on the table to start, join and control meetings.',
        ...(ctl.connection ? [`Connection: ${ctl.connection}.`] : []),
        ctl.included ? 'Included with the bar.' : ctl.included_in_kit ? `Sold separately, or in kit ${ctl.included_in_kit}.` : 'Sold separately.',
      ],
    },
    tableConn: {
      title: pd?.model ?? 'Laptop USB-C',
      lines: pd
        ? [
            'Table connection: one USB-C cable for video, camera, mics and speakers.',
            pd.usb_pd_watts ? `Charges the laptop up to ${pd.usb_pd_watts}W.` : 'Charges the laptop; wattage not published.',
            ...(pd.laptop_requires ? [`Laptop needs ${pd.laptop_requires}.`] : []),
            ...(pd.pd_requires ? [`Charging needs: ${pd.pd_requires}.`] : []),
          ]
        : ['No table USB-C accessory is stated for this bar; the laptop connects at the bar.'],
    },
    laptop: {
      title: 'Your laptop',
      lines: pd
        ? [
            `Plug one USB-C cable into ${pd.model} at the table.`,
            pd.usb_pd_watts ? `It carries video, the room camera and mics, and up to ${pd.usb_pd_watts}W of charging.` : 'It carries video, the room camera and mics, and charging.',
          ]
        : ['Connects with USB-C to the bar; long runs need a USB-C extender.'],
    },
    table: {
      title: 'Conference table',
      lines: [
        `${plan.table.lengthFt.toFixed(1)} × ${plan.table.widthFt} ft, ${plan.seats.value} seats.`,
        'Size from layout rules calibrated to manufacturer room classes.',
      ],
    },
  }
}
