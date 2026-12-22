// End-to-end checks in a real browser, against the built site: the room and bar draw in 3D, the drawing sheets
// open, and nothing scrolls sideways on small screens. No pixel-perfect comparisons.
import { expect, test as base, type Locator, type Page } from '@playwright/test'

const SEATS = [4, 6, 10, 18]
const SHEETS = ['AV-001', 'AV-101', 'AV-201', 'AV-202', 'AV-301', 'AV-302', 'AV-303'] // plus AV-102 with table cables

/** Every test fails on a console or page error, in any tab, and never contacts another website. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = []
      context.on('console', (m) => {
        if (m.type() === 'error') problems.push(`console: ${m.text()}`)
      })
      context.on('weberror', (e) => problems.push(`page: ${e.error().message}`))
      // Manufacturer photos: an empty answer, so the app shows its own picture of the 3D model instead.
      await context.route(
        (url) => url.protocol.startsWith('http') && url.hostname !== 'localhost',
        (route) => route.fulfill({ status: 200, contentType: 'image/png', body: '' }),
      )
      await use(problems)
      expect(problems, 'console and page errors').toEqual([])
    },
    { auto: true },
  ],
})

/** How much is drawn in a picture: the number of colours, and the share of pixels that aren't the background. */
async function measure(page: Page, src: string) {
  return page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const { data } = g.getImageData(0, 0, c.width, c.height)
    const counts = new Map<string, number>()
    for (let i = 0; i < data.length; i += 4) {
      // Transparent counts as one colour; the rest is rounded so tiny shading differences don't add up
      const k = data[i + 3] < 128 ? 'clear' : `${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    return { colours: counts.size, drawn: 1 - Math.max(...counts.values()) / (data.length / 4) }
  }, src)
}

/** A screenshot of the 3D canvas alone, without the buttons, labels and page background around it. */
async function canvasPicture(canvas: Locator) {
  const png = await canvas.screenshot({
    style: '* { visibility: hidden !important; background: none !important } canvas { visibility: visible !important }',
  })
  return `data:image/png;base64,${png.toString('base64')}`
}

/** Sweeps the 3D view for the spot whose tooltip names the bar; null if there is none. */
async function findBar(canvas: Locator, name: string) {
  return canvas.evaluate(async (el, name) => {
    const r = el.getBoundingClientRect()
    const hits: { x: number; y: number }[] = []
    for (let y = 5; y < r.height; y += 10) {
      for (let x = 5; x < r.width; x += 10) {
        el.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y }))
        if (el.style.cursor !== 'pointer') continue // nothing clickable here
        await new Promise((done) => setTimeout(done)) // let React draw the tooltip
        if (document.querySelector('.tip3d')?.firstChild?.textContent === name) hits.push({ x, y })
      }
    }
    return hits[Math.floor(hits.length / 2)] ?? null
  }, name)
}

async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra, 'pixels of sideways scroll').toBeLessThanOrEqual(0)
}

for (const seats of SEATS) {
  test(`${seats} seats: the 3D room and the bar are drawn`, async ({ page }) => {
    await page.goto('.')
    await page.getByLabel('Seats', { exact: true }).fill(String(seats))
    await expect(page.locator('.facts dd').first()).toContainText(String(seats))

    // Without WebGL the app falls back to a drawn room with no canvas, which fails here.
    const canvas = page.locator('.room3d canvas')
    await expect(canvas).toBeVisible()
    const room = await measure(page, await canvasPicture(canvas))
    expect(room.colours, 'colours in the room').toBeGreaterThan(20)
    expect(room.drawn, 'share of the canvas that is drawn').toBeGreaterThan(0.1)

    // The 3D view names the bar itself, so "Rally Bar + Tap IP" on the card is "Logitech Rally Bar" here
    const selected = page.locator('.card.selected').first()
    const setup = (await selected.locator('.model').textContent())!
    const name = `${await selected.locator('.brand-name').textContent()} ${setup.split(' + ')[0]}`
    const spot = await findBar(canvas, name)
    expect(spot, `a spot in the 3D room that shows "${name}"`).not.toBeNull()
    await canvas.click({ position: spot! })
    const card = page.getByRole('dialog', { name, exact: true })
    await expect(card).toBeVisible()
    const picture = card.getByAltText(`${name}, 3D model`)
    await expect(picture).toBeVisible()
    const bar = await measure(page, (await picture.getAttribute('src'))!)
    expect(bar.drawn, 'share of the bar picture that is drawn').toBeGreaterThan(0.02)
  })

  test(`${seats} seats: every drawing sheet opens`, async ({ page }) => {
    await page.goto(`?seats=${seats}`)
    const newTab = page.waitForEvent('popup')
    await page.getByRole('link', { name: 'Schematic ↗', exact: true }).click()
    const drawings = await newTab

    const sheets = drawings.locator('section.sheet.tappable')
    await expect(sheets.first()).toBeVisible()
    const labels = await sheets.evaluateAll((all) => all.map((s) => s.getAttribute('aria-label')!))
    const numbers = labels.map((l) => l.split(' ')[0])
    expect(numbers.filter((n) => n !== 'AV-102')).toEqual(SHEETS)

    for (const [i, no] of numbers.entries()) {
      await sheets.nth(i).click({ position: { x: 20, y: 20 } })
      const viewer = drawings.getByRole('dialog', { name: no })
      await expect(viewer.locator('.sheet-body')).not.toBeEmpty()
      await viewer.getByRole('button', { name: 'Close' }).click()
      await expect(viewer).toBeHidden()
    }
  })
}

for (const width of [375, 768]) {
  test(`${width} px wide: no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const seats of SEATS) {
      await page.goto(`?seats=${seats}`)
      await expect(page.locator('.room3d canvas')).toBeVisible()
      await expectNoSidewaysScroll(page)
      await page.goto(`?seats=${seats}&view=schematic`)
      await expect(page.locator('section.sheet').first()).toBeVisible()
      await expectNoSidewaysScroll(page)
    }
  })
}
