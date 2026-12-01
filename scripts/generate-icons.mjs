// Renders the app icon (a TV on the accent color) to public/.
//
//   node scripts/generate-icons.mjs
//
// Needs Playwright with Chromium, which is not a project dependency: it is
// preinstalled in Claude Code cloud sessions, elsewhere use
// `npx -p playwright node scripts/generate-icons.mjs`. The generated files are
// committed, so this only has to run when the design changes.
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

// `require` also finds a globally installed Playwright (NODE_PATH); `import` does not.
const { chromium } = createRequire(import.meta.url)('playwright')

const ACCENT = '#5b5bd6'
const SCREEN = '#2b2b6e'
const FRAME = '#f4f6fb'
const GLOW = '#ffd166'

// The drawing on a 64×64 grid; its visual centre is (32, 31).
const tv = `
  <path d="M24 12l8 8 8-8" stroke="${FRAME}" stroke-width="3" stroke-linecap="round" fill="none"/>
  <rect x="10" y="20" width="44" height="32" rx="7" fill="${FRAME}"/>
  <rect x="15" y="25" width="34" height="22" rx="4" fill="${SCREEN}"/>
  <path d="M28 30.5v11l9-5.5z" fill="${GLOW}"/>`

/** `scale` is the size of the drawing; `radius` rounds the corners (0 = full bleed). */
function icon(scale, radius) {
  const x = 256 - 32 * scale
  const y = 256 - 31 * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${radius}" fill="${ACCENT}"/>
  <g transform="translate(${x} ${y}) scale(${scale})">${tv}
  </g>
</svg>
`
}

const regular = icon(6.6, 112)
// Maskable: full bleed, drawing inside the safe zone (a circle of 80% of the width).
const maskable = icon(5.6, 0)
// iOS rounds the corners itself and does not want transparency.
const apple = icon(6.6, 0)

const targets = [
  { file: 'icons/icon-192.png', svg: regular, size: 192 },
  { file: 'icons/icon-512.png', svg: regular, size: 512 },
  { file: 'icons/icon-maskable-512.png', svg: maskable, size: 512 },
  { file: 'apple-touch-icon.png', svg: apple, size: 180 },
  { file: 'favicon-48.png', svg: regular, size: 48 },
]

const out = new URL('../public/', import.meta.url)
await mkdir(new URL('icons/', out), { recursive: true })
await writeFile(new URL('favicon.svg', out), regular)

const browser = await chromium.launch()
for (const { file, svg, size } of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  )
  await writeFile(new URL(file, out), await page.screenshot({ omitBackground: true }))
  await page.close()
}
await browser.close()
