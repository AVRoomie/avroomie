> **For Claude Code:** follow `CLAUDE.md` teaching mode. Work the unchecked `- [ ]` items top to bottom, one commit per item (Conventional Commits). Every spec needs a manufacturer source URL; if a value is not published, keep it empty and show "not stated". Do not add new devices or the "Held for later" items. Tick each box when done and add a learning-log entry at the end of the session. Previous review: `docs/SITE-REVIEW-2026-12-17.md`.

# AVRoomie Site Review 2: Mics, Cameras and Bar Names

Dec 17, 2026 · @Jonathan Romero

Fixes for the devices already in the catalog: mic coverage margins, camera placement checks, and correct bar names and labels. Found on the live site with a 14-seat, two-display Teams Rooms room and the Rally Bar + Tap IP drawing set.

## Mic pods and coverage

A bar whose rated mic range only just reaches the farthest seat currently passes with a check mark. In the 14-seat room the Rally Bar card shows “Bar mics reach 23 ft; farthest seat ≈ 23 ft” with “nothing to check”.

- [x] **Design margin rule.** Show “!” and recommend 1 mic pod when the farthest seat is above about 85–90% of the bar’s rated mic range. Label it as AVRoomie’s design rule, not a manufacturer figure; manufacturer ranges are best-case. *85% of the rated range (75% with reflective surfaces).*
- [x] **Room surfaces lower the threshold.** When Glass walls, Hard floor or High ceiling is selected, apply a tighter margin and say why in the card’s “i” note.
- [x] **Show the margin.** Mirror the camera check: “Bar mics reach 23 ft; farthest seat ≈ 23 ft (0 ft margin)”.
- [x] **Pod placement uses the same rule.** Where pods are recommended, check each seat against the nearest pod’s range with the same margin.
- [x] **Test:** a room whose farthest seat equals the bar’s rated range must produce “!” and 1 pod. *Rally Bar (the bar itself) needs 2 Rally Mic Pods in the 14-seat room once every seat is checked against the nearest pod.*

## Cameras

The field-of-view check works and shows its margin (for example 82.1° available, about 62° needed). Two placement checks from Microsoft’s Teams Rooms guidance are still missing.

- [x] **Table setback.** Microsoft’s guidance puts the camera about 1.5 m (≈ 5 ft) from the front of the table so every participant is in view. Show “!” when the generated or entered layout puts the table closer, and show the distance on AV-201. *Generated rooms now follow it (table 5.25 ft from the wall, lens about 0.3 ft off it); an entered room too short pulls the table forward and gets the “!”.*
- [x] **Backlight.** Microsoft says the camera and display should not point into the light, or participants look dark and washed out. Add a room option “Windows behind the seating (facing the camera)” that shows “!” with “add shades or move the display wall”.
- [x] **Field-of-view source.** Every bar’s FOV value is the widest published horizontal FOV, with its source URL and verified date, since the camera check depends on it.

Sources: [Microsoft: Understand and plan Teams Room accessories](https://learn.microsoft.com/en-us/training/modules/plan-microsoft-teams-rooms-surface-hub/5-understand-teams-accessories-components-peripherals) · [Microsoft: Design a new meeting space](https://learn.microsoft.com/en-us/microsoftteams/hybrid-meetings-room-design)

## Bars: proper names and labels

On AV-101 the video bar box VB-01 is labelled “RALLY BAR + TAP IP”, which is the bundle name. The bar and the controller are two devices with two tags (VB-01, TP-01), so each box should carry its own product name.

| Where | Shows today | Should show |
| --- | --- | --- |
| AV-101 box VB-01 | LOGITECH / RALLY BAR + TAP IP | LOGITECH / RALLY BAR |
| AV-101 box TP-01 | LOGITECH / LOGITECH TAP IP | LOGITECH / TAP IP (brand once) |
| AV-302 network table, VB-01 | Logitech Rally Bar + Tap IP | Logitech Rally Bar |
| Recommendation card title | Rally Bar + Tap IP | Rally Bar + Tap IP (bundle name is correct here) |
| Parts list | One bundle line | Bundle line with its part number, plus the two devices it contains and their tags |

- [x] **Catalog fields:** split `model` (the device, e.g. “Rally Bar”) from `bundle_name` (e.g. “Rally Bar + Tap IP”) and `bundle_part`. Drawings and network tables use `model`; cards and the parts list use the bundle where one is sold.
- [x] **Brand printed once per box.** Avoid “LOGITECH / LOGITECH TAP IP”.
- [x] **Same check for every bar and kit** (Rally Bar Mini + Tap IP, Rally Bar Huddle + Tap IP, Yealink A40-031 / A50-031 kits, Cisco Room Bar with Room Navigator).
- [x] **Test:** no drawing box or network-table row may contain a “+” bundle name.

## Drawing set and large-room audio

- [x] **Units note on AV-001.** Add “All dimensions in feet and inches” to the general notes and the title block, so someone who switched the planner to metres is not surprised by the drawings.
- [x] **Large-room speakers.** In the Large tier the only loudspeakers are in the bar at the front (about 23 ft to the farthest seat in the 14-seat room), and bars do not publish speaker coverage distances. Add an “i” note on Large-tier cards: “Far-end voice level at the back of the room: verify during commissioning; consider ceiling speakers for rooms beyond this tier.”

## Held for later

Not in this round, by decision: building AV standards into AVRoomie (DISCAS display sizing, cable labeling, performance verification, ADA protrusion check), new devices (Neat, Jabra, Cisco Room Bar Pro), and the company-standards, commissioning-checklist and lifecycle features.
