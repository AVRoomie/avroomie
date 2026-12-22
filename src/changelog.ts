// What changed on the site, newest first, in plain words for users. Add an entry with each release.
export interface Release {
  date: string
  items: string[]
}

export const CHANGELOG: Release[] = [
  {
    date: '2026-12-22',
    items: [
      'Seat limits added: Cisco Room Bar and Room Bar BYOD up to 7 people, Yealink A40 up to 12 and A50 up to 15; bars over their limit are no longer recommended',
    ],
  },
  {
    date: '2026-12-17 (review 2)',
    items: [
      "Mic design margin: seats count as covered within 85% of a bar's rated range (75% in reflective rooms); each card shows the margin, and pods cover every seat",
      'Table set about 1.5 m from the camera per Microsoft, with a "!" when a room is too short, and a backlight option for windows facing the camera',
      'Drawings name each device (Rally Bar, Tap IP); cards and the parts list keep the bundle name and part number',
      'Large rooms note far-end voice level; the drawing set states feet and inches',
    ],
  },
  {
    date: '2026-12-17',
    items: [
      'Setups with fewer items to check (!) rank first; each card shows its fit score',
      'Camera field of view for every bar, drawn in the 3D, Room and Plan views, with a check that the nearest seats are in frame',
      'Room surfaces (glass walls, hard floor, high ceiling) add a note on mic pickup',
      'Teams Rooms certification and licence lines on every Teams Rooms card',
      'Specs verified date on each card, a warning when it is over 6 months old, and a "Report a spec error" link',
      'Yealink CTP25 included cables and PoE; Logitech Tap IP and Tap IP 2 PoE class, cable and same-subnet pairing',
      'New sheet AV-303: a network and IT summary for the IT team',
      'Drawing sheets open full size on phones; faster scroll animations',
      'Content Security Policy, CodeQL, Dependabot, OpenSSF Scorecard and a security policy',
    ],
  },
  {
    date: '2026-12-16',
    items: [
      'Cisco Room Bar, Room Bar BYOD and Logitech Rally Bar 2 added (11 bars)',
      'Cable path from the table to the display wall, infrastructure by trade, and a detailed parts list',
      'Drawing set with a cover sheet, revisions and network notes; display raised to clear the bar',
      'Teams Rooms certification end dates, field notices and announced products',
      'Site fits phone screens',
    ],
  },
  {
    date: '2026-12-12',
    items: ['Device spotlight with manufacturer photos, mic coverage circles and a mic picker', 'Two displays fitted to the wall'],
  },
  {
    date: '2026-12-11',
    items: [
      'First release: room input, video bar recommendations from manufacturer datasheets, 3D room, parts list and drawing set',
    ],
  },
]
