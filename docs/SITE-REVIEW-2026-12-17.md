> **For Claude Code:** follow `CLAUDE.md` teaching mode. Work the unchecked `- [ ]` items top to bottom, one commit per item (Conventional Commits). Every spec needs a manufacturer source URL; if a value is not published, keep it empty and show "not stated". Tick each box when done and add a learning-log entry at the end of the session. Earlier task list: `docs/CATALOG-UPDATE-TASKS.md` (Rev B, sections A–D done).

# AVRoomie: Site Review and Recommendations

Dec 17, 2026 · @Jonathan Romero

The phone layout is fixed; AVRoomie’s next priorities are a consistent ranking, a readable drawing set on phones, and Tap IP network and power details in the drawing set. Review of the live site at [avroomie.github.io/avroomie](https://avroomie.github.io/avroomie/?seats=8&displays=1&mode=MTR) (8-seat Teams Rooms room) at phone (375 px), tablet (768 px) and desktop widths, updated December 17, 2026.

## Already in place

- Meta description and Open Graph link-preview tags
- Table-to-wall raceway carries only the low-voltage cable
- HDMI grade follows the output: High Speed for the MeetingBar A50’s 4K30
- Parts list split by who supplies each item (AV contractor, included, by others)
- Phone and tablet layout: page width matches the screen at 375 px and 768 px, with no sideways scrolling
- Parts list turns into stacked cards on phones; 3D hint changes to “Swipe sideways to orbit”
- Pinch-to-zoom allowed (viewport `width=device-width, initial-scale=1.0`) and a reduced-motion rule for the fade-in animations

## Fix first

- [x] **Mobile layout.**

  Fixed December 17, 2026: page width now matches the screen at 375 px (phone) and 768 px (tablet), with no sideways scrolling.
- [x] **Ranking consistency.** Still open: in the 8-seat Teams Rooms room, MeetingBar A40 ranks 3rd with a “!” (mics don’t reach the far end), above Rally Bar Mini at 4th with all checks. Rank setups with fewer “!” items higher, or show the score behind each rank.
- [x] **Drawing sheets on phones.** Sheets fit the screen but a 17×11 sheet at about 300 px wide is unreadable. Add a tap-to-open full-screen sheet view with pan and zoom, or a hint: “Rotate your phone or pinch to zoom.”
- [x] **Fade-in on scroll.** Cards stay invisible until they enter the view, so a quick jump (for example back from the drawing set) can show a blank section for a moment. Start the fade earlier or shorten it.
- [x] **Yealink adapter assumption.**

  Confirmed by the [Yealink CTP25 datasheet](https://support.yealink.com/docs/ctp25/yealink-ctp25-datasheet/8e1c7daa8f2b48bb9fa2f972ff22f148): the standalone CTP25 box includes the 65 W PD power adapter, a 7.5 m Ethernet cable and a 1.8 m USB-C cable, so “included” in the parts list is correct with or without the A50-031 kit.
- [x] **Use the rest of the CTP25 datasheet.** C101 (laptop to CTP25): USB-C, 1.8 m, included, basis catalog. N102 (CTP25 to bar): the included 7.5 m Ethernet cable covers runs up to about 24 ft; longer runs need a purchased Cat5e+ cable. CTP25 power: PoE 802.3af, peak 15.2 W. Laptop charging: up to 45 W with the included adapter, up to 60 W with a 100 W adapter.
- [x] **Teams Rooms certification on every card.** In MTR mode, show a positive line such as “Teams Rooms certified (Android, through {date})”, not only an expiry warning.

## Add next: AV features

- [x] **Camera coverage in 3D.** Draw each bar’s horizontal field of view (Cisco Room Bar: 120°) on the 3D room and plan view, and flag near seats that fall outside the frame. Mic coverage is shown today; camera coverage is not.
- [x] **Room surfaces.** Options for glass walls, hard floor or high ceiling, with an “i” note that reflective surfaces reduce effective mic pickup. Advice only: manufacturers publish no reduction factors.
- [x] **Verified date on each card.** For example “Specs verified 2026-12-16”, with a stale warning after about 6 months.
- [x] **“Report a spec error” link** on each card, opening a pre-filled GitHub issue with product, field and source URL.
- [x] **Methodology / About page** explaining tiers, mic coverage, display sizing and ranking, plus a changelog.
- [x] **Feet/meters toggle.** Cisco and Logitech publish in meters first, and many integrators work in metric. *Planner only (inputs, summary, plan, cards, 3D labels); the drawing set stays in feet and inches.*

## Security and IT

These items cost little and show the AV-plus-security skill set in a public repo.

- [x] **Content Security Policy** in a `<meta>` tag (GitHub Pages cannot set response headers).
- [x] **Dependabot and CodeQL** scanning in GitHub Actions.
- [x] **SECURITY.md** with a contact address for vulnerability reports. *Done with GitHub private vulnerability reporting instead of an address (turn it on in the repo settings at push).*
- [x] **OpenSSF Scorecard** badge in the README.
- [x] **Network/IT summary sheet** (AV-303, or a section of AV-302): per device, network ports, PoE needs, a link to the manufacturer’s network requirements document, and a recommended VLAN note.

## Tap IP: network, power and licensing

Tap IP needs no switch in the room: it plugs into the company network on the same subnet as the bar and runs on standard 802.3af PoE. It pairs with the bar over the LAN, not by cable.

| Table port | What to install |
| --- | --- |
| Same VLAN as the bar, with PoE | Patch cord only |
| Same VLAN, no PoE | 802.3af PoE injector at the table + AC outlet |
| No data port at the table | Tap IP on Wi-Fi + PoE injector for power only |
| Different VLAN/subnet from the bar | IT moves both ports to the same VLAN first |

| Part | What it is | Use with |
| --- | --- | --- |
| Logitech PoE Injector with Plug Set, 952-000074 | PoE injector, IEEE 802.3af/at | Tap IP, Tap IP 2, Tap Scheduler |
| Logitech Cat5e Kit, 952-000019 | USB extender over Cat5e | Tap (USB) only; does not power Tap IP |

- [x] **AV-101:** add the Tap IP network cable (table jack to switch) and a dashed “pairs over LAN, same subnet required” line between bar and Tap IP. *Drawn as a dotted logical link (dashes already mean “runs between zones”), labelled “PAIRS OVER LAN · SAME IP SUBNET REQUIRED”, with a legend entry; the rule is also on N103 and AV-303.*
- [x] **AV-302 IT section:** two data drops on the same VLAN; Tap IP is PoE 802.3af Type 1 Class 3, budget 15.4 W at the switch port; DHCP or reservations; firewall per Logitech’s CollabOS guide (section 2.4); note 802.1X/NAC enrollment if the ports use it.
- [x] **Parts list:** conditional line “PoE injector (Logitech 952-000074 or any IEEE 802.3af/at injector), only if the table port has no PoE”, plus an AC outlet at the table when it is used.
- [x] **Catalog guard and test:** never offer the Cat5e Kit (952-000019) in a Tap IP or Tap IP 2 room.
- [x] **Cable spec:** Cat6, AWG 23–24 for the Tap IP run (Logitech support pages give Cat5e AWG 26 and AWG 24 as the minimum). *Drawn as “Cat6, AWG 23-24 (Logitech Tap IP minimum: Cat5e UTP AWG24 or better)”, quoting Logitech's PoE FAQ.*
- [x] **Tap IP 2:** same PoE class as Tap IP (802.3af, Class 3); fill its catalog entry from that.
- [x] **MTR card note:** “i The room needs one Teams Rooms license (bar + touch console count as one system). Basic is free for up to 25 rooms; Pro is required for dual-screen.”
- [x] **Part number check:** 952-000074 is listed by B&H, CDW and other resellers but was not found on logitech.com; confirm with a Logitech reseller before adding it to the catalog. *Found on logitech.com's spare parts store (2026-12-17): “PoE Injector with Plug Set”, 952-000074, listed for Tap IP.*

Sources: [Logitech Tap IP PoE FAQ](https://hub.sync.logitech.com/tapip/post/common-questions-about-tap-ip-and-tap-scheduler-poe-setup-6HOljSBmhbrlPyf) · [Logitech Relay & Pairing Tap IP (same subnet)](https://hub.sync.logitech.com/collabosguides/post/3-1-relay-pairing-tap-ip-MktXeWF27YLy3IP) · [Logitech Cat5e Kit FAQ](https://hub.sync.logitech.com/tapcat5e/post/common-questions-about-tap-with-cat5e-and-poe-setup-nCh5knG9nVOVy3I) · [Logitech wiring diagrams](https://www.logitech.com/content/dam/prosupport/vc-general/wiring-diagrams-2.pdf) · [B&H: Logitech PoE Injector 952-000074](https://www.bhphotovideo.com/c/product/1922714-REG/logitech_952_000074_poe_injector_with_plug.html) · [Microsoft Teams Rooms licensing](https://learn.microsoft.com/microsoftteams/rooms/rooms-licensing)

## Housekeeping

- [x] **License wording.** The project is under PolyForm Noncommercial 1.0.0, so it is source-available, not open source. Update the GitHub repo description and PROJECT-SPEC.md. *PROJECT-SPEC.md and README done; GitHub repo description at push.*

## Later

- Display sizing from the AVIXA DISCAS standard instead of the 1/8 rule of thumb
- Zoom Rooms and Google Meet modes
- Other table shapes: boat, U-shape
