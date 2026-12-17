// About / methodology page (?view=about): how AVRoomie decides, in plain words, plus the changelog.
// Numbers come from the engine's own constants so the page can't drift from what the planner does.
import { useEffect } from 'react'
import { CHANGELOG } from './changelog'
import { HEAD_FROM_TABLE_FT } from './engine/camera'
import { STANDARD_SIZES_IN, VIEWING_RATIO } from './engine/display'
import { ASSUMPTIONS, TIERS } from './engine/layout'
import { MIC_DESIGN_MARGIN, MIC_DESIGN_MARGIN_REFLECTIVE, STALE_AFTER_DAYS } from './engine/recommend'

import { AUTHOR } from './author'

const REPO = 'https://github.com/AVRoomie/avroomie'

export function About() {
  const home = `${import.meta.env.BASE_URL}`
  // The page renders after load, so jump to a #section link (e.g. the footer's #author) ourselves
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])
  return (
    <div className="about">
      <header className="top">
        <a className="brand" href={home}>
          AV<span>Roomie</span>
        </a>
        <a className="about-back" href={home}>
          ← Back to the planner
        </a>
      </header>
      <main className="about-body">
        <h1>How AVRoomie works</h1>
        <p className="lead">
          AVRoomie is a planning tool, not a design service. It turns a seat count or room size into a starting point:
          which video bars fit, what else the room needs, and drawings to hand to the trades. Verify every plan with a
          certified AV integrator before you buy or build.
        </p>

        <h2>Sources</h2>
        <p>
          Every product value comes from the manufacturer: datasheets, spec pages, support articles and Microsoft's
          certified-devices list. Each value keeps its source link and the date it was checked. A value we couldn't find
          stays blank and the planner says "not published" rather than guessing. Each card shows the oldest checked date in
          that product's entry and warns once it is over {Math.round(STALE_AFTER_DAYS / 30)} months old.
        </p>

        <h2>Room tiers</h2>
        <p>The seat count sets the tier, and the tier sets the starting layout:</p>
        <table className="about-table">
          <thead>
            <tr>
              <th>Tier</th>
              <th>Seats</th>
              <th>Displays</th>
            </tr>
          </thead>
          <tbody>
            {TIERS.map((t) => (
              <tr key={t.id}>
                <td>{t.label}</td>
                <td>
                  {t.minSeats}–{t.maxSeats}
                </td>
                <td>{t.displays.join(' or ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          The table allows {ASSUMPTIONS.seatWidthFt} ft of edge per person and sits {ASSUMPTIONS.frontGapFt} ft from the display
          wall (camera about 1.5 m from the table), with {ASSUMPTIONS.sideClearanceFt} ft beside it for chairs. Room sizes
          AVRoomie works out are estimates from these rules, checked against HP Poly's published room classes but not an exact
          manufacturer calibration. They are marked "estimated"; enter your real room size for a firm plan.
        </p>

        <h2>Mic coverage</h2>
        <p>
          Manufacturer mic ranges are best-case, so AVRoomie applies its own design rule: a seat counts as covered only within{' '}
          {Math.round(MIC_DESIGN_MARGIN * 100)}% of the rated range ({Math.round(MIC_DESIGN_MARGIN_REFLECTIVE * 100)}% when you tick
          glass walls, a hard floor or a high ceiling). When the far end of the table is beyond that, the planner adds the fewest
          extra mics, placed along the table within the manufacturer's spacing rules, that bring every seat within the same share
          of the bar's or the nearest mic's range. Each card shows the margin. Some bars are rated by headcount instead of distance (Cisco Room Bar: 5 people); for those the
          headcount is the limit. Glass, hard floors and high ceilings reduce effective pickup, but no manufacturer publishes
          by how much, so the planner only notes it.
        </p>

        <h2>Camera framing</h2>
        <p>
          Each bar's widest horizontal field of view (one frame, not pan/tilt) is compared with the angle to the seats nearest
          the display, taking each person's head as {HEAD_FROM_TABLE_FT} ft out from the table edge. Those seats are the hardest
          to frame. Following Microsoft's Teams Rooms guidance, the table starts about 1.5 m (5 ft) from the camera; a room too
          short for that gets a "!", and windows behind the seating (facing the camera) get one too.
        </p>

        <h2>Display sizing</h2>
        <p>
          A rule of thumb, not a full AVIXA DISCAS calculation: the farthest viewer should sit no farther than {VIEWING_RATIO}×
          the image height. The result is rounded up to a standard size ({STANDARD_SIZES_IN.join(', ')}"), and stepped down if
          the displays wouldn't fit the wall you entered.
        </p>

        <h2>Ranking</h2>
        <p>
          A bar is ruled out when it can't work in the room (wrong room size, too few displays, no Teams Rooms support). The
          rest are ranked by the number of items to check (!) first, then by fit score, then by brand name so no brand is
          favoured on a tie. The fit score starts at 100 and loses points for things you'd have to add or work around, such as a
          controller sold separately or no table USB-C kit. Each card shows its score.
        </p>

        <h2>Found a wrong value?</h2>
        <p>
          Use "Report a spec error" on the card, or <a href={`${REPO}/issues`}>open an issue</a> with the manufacturer link. The
          code is source-available under the PolyForm Noncommercial license (not open source).
        </p>

        <h2 id="trademarks">Product photos and trademarks</h2>
        <p>
          AVRoomie is not affiliated with or endorsed by any manufacturer. Product names, trademarks and product photos belong
          to their owners. Photos are shown from the manufacturer's own website, only to identify the product, and each one
          links back to its source page. If you represent a manufacturer and would like a photo or name removed,{' '}
          <a href={`${REPO}/issues`}>open an issue</a> and it will be taken down promptly.
        </p>

        <h2 id="author">Who's behind AVRoomie</h2>
        <p>
          Built by <strong>{AUTHOR.name}</strong>, an {AUTHOR.title}. AVRoomie turns the checks that go into planning a meeting
          room (mic reach, camera framing, display size, cabling and the network) into a free planning tool, with every
          product value traced to the manufacturer.
        </p>
        <p className="author-links">
          <a href={AUTHOR.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn: experience and certifications
          </a>
          <a href={AUTHOR.github} target="_blank" rel="noopener noreferrer">
            Source code on GitHub
          </a>
        </p>

        <h2 id="changelog">What's new</h2>
        {CHANGELOG.map((r) => (
          <section key={r.date} className="release">
            <h3>{r.date}</h3>
            <ul>
              {r.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
