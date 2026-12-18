// A physical model of a cross-cut paper shredder, used to cut an image into particles.
//
// How a cross-cut shredder works: the sheet is pulled between two counter-rotating
// shafts stacked with cutting discs. The spacing of the discs slices the sheet into
// strips; teeth on the discs then break each strip across at regular intervals.
// The discs are indexed (rotated a little relative to their neighbours) so the teeth
// form a long helix along the shaft. That is why the cross cuts in neighbouring strips
// don't line up: they are staggered. The long edges are clean cuts, while the short
// ends are torn by the teeth and come out ragged.
//
// Everything here runs in the browser. Nothing is uploaded.

export type LevelId = "P-3" | "P-4" | "P-5" | "P-6" | "P-7"

export type Level = {
  id: LevelId
  /** Strip width: the spacing of the cutting discs. */
  widthMm: number
  /** Particle length: the distance between cross cuts along a strip. */
  lengthMm: number
  /** DIN 66399 limits for this level. P-3 caps only the area of a cross-cut particle. */
  maxAreaMm2: number
  maxWidthMm?: number
  available: boolean
}

// DIN 66399 sets an upper limit on particle size for each level. Each level here cuts
// particles inside that limit, at sizes real machines rated at that level use.
export const LEVELS: Level[] = [
  { id: "P-3", widthMm: 4, lengthMm: 50, maxAreaMm2: 320, available: true },
  { id: "P-4", widthMm: 4, lengthMm: 40, maxAreaMm2: 160, maxWidthMm: 6, available: true },
  { id: "P-5", widthMm: 2, lengthMm: 15, maxAreaMm2: 30, maxWidthMm: 2, available: true },
  { id: "P-6", widthMm: 0.8, lengthMm: 12, maxAreaMm2: 10, maxWidthMm: 1, available: true },
  { id: "P-7", widthMm: 0.8, lengthMm: 5, maxAreaMm2: 5, maxWidthMm: 1, available: true },
]

/** The image is treated as an A4 sheet: its short side is 210 mm. */
export const SHEET_SHORT_MM = 210

type Pt = { x: number; y: number }

export type Particle = {
  /** Outline in sheet pixels. */
  poly: Pt[]
  /** Which strip it came from, and its position along that strip. */
  strip: number
  index: number
  /** Bounding box in sheet pixels. */
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export type Cut = {
  particles: Particle[]
  pxPerMm: number
  /** True when the strips run top to bottom (portrait sheet). */
  vertical: boolean
  strips: number
  sheetWidth: number
  sheetHeight: number
  level: Level
}

/** Small, fast, seedable random number generator, so a cut can be reproduced. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomSeed() {
  return Math.floor(Math.random() * 2 ** 32)
}

/**
 * Cut a sheet of the given pixel size into particles.
 *
 * The sheet goes in short edge first, as an A4 page would, so the strips always run
 * along the long side: top to bottom for portrait images, left to right for landscape.
 */
export function cutSheet(sheetWidth: number, sheetHeight: number, level: Level, seed: number): Cut {
  const rand = mulberry32(seed)
  const vertical = sheetHeight >= sheetWidth

  // Work in "feed space": u runs across the shredder's throat, v along the feed.
  const U = vertical ? sheetWidth : sheetHeight
  const V = vertical ? sheetHeight : sheetWidth
  const toSheet = (u: number, v: number): Pt => (vertical ? { x: u, y: v } : { x: v, y: u })

  const pxPerMm = U / SHEET_SHORT_MM
  const stripWidth = level.widthMm * pxPerMm
  const length = level.lengthMm * pxPerMm
  const tear = Math.min(0.45 * pxPerMm, stripWidth * 0.2)

  // Where the sheet lands against the discs is chance, so the outermost strips are
  // usually narrower than the rest.
  const edges = [0]
  for (let e = rand() * stripWidth; e < U - 0.5; e += stripWidth) {
    if (e > 0.5) edges.push(e)
  }
  edges.push(U)

  // The helix: each strip's cross cuts are shifted along the feed relative to the last.
  const helixStep = length / 7
  const phase0 = rand() * length

  const particles: Particle[] = []

  for (let s = 0; s < edges.length - 1; s++) {
    const u0 = edges[s]
    const u1 = edges[s + 1]
    const width = u1 - u0

    // A torn line across this strip at feed position v. Neighbouring particles share
    // it, so they still fit together like the pieces they were.
    const points = Math.max(3, Math.round(width / (0.5 * pxPerMm)) + 1)
    const slant = (rand() - 0.5) * 0.12
    const tornLine = (v: number) => {
      const line: { u: number; v: number }[] = []
      // A wandering line with fine roughness on top, more like torn fibres than a zigzag.
      let drift = (rand() - 0.5) * tear
      for (let k = 0; k < points; k++) {
        const u = u0 + (width * k) / (points - 1)
        drift = Math.max(-tear, Math.min(tear, drift + (rand() - 0.5) * tear))
        const rough = (rand() - 0.5) * tear * 0.5
        line.push({ u, v: Math.min(V, Math.max(0, v + slant * (u - u0) + drift + rough)) })
      }
      return line
    }
    const straightLine = (v: number) => [
      { u: u0, v },
      { u: u1, v },
    ]

    // Cross cut positions along this strip. Skip cuts too close to the ends of the
    // sheet: they would only make slivers.
    const phase = (phase0 + s * helixStep) % length
    const lines: { u: number; v: number }[][] = [straightLine(0)]
    for (let v = phase; v < V; v += length) {
      const cut = v + (rand() - 0.5) * 0.6 * pxPerMm
      if (cut < 1.5 * pxPerMm || cut > V - 1.5 * pxPerMm) continue
      lines.push(tornLine(cut))
    }
    lines.push(straightLine(V))

    for (let i = 0; i < lines.length - 1; i++) {
      const top = lines[i]
      const bottom = lines[i + 1]
      const poly = [...top, ...[...bottom].reverse()].map((p) => toSheet(p.u, p.v))
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const p of poly) {
        minX = Math.min(minX, p.x)
        minY = Math.min(minY, p.y)
        maxX = Math.max(maxX, p.x)
        maxY = Math.max(maxY, p.y)
      }
      particles.push({ poly, strip: s, index: i, minX, minY, maxX, maxY })
    }
  }

  return {
    particles,
    pxPerMm,
    vertical,
    strips: edges.length - 1,
    sheetWidth,
    sheetHeight,
    level,
  }
}

export type Placement = {
  particle: Particle
  /** Where the particle's centre goes on the output, and how far it is turned. */
  x: number
  y: number
  angle: number
}

export type Layout = {
  width: number
  height: number
  placements: Placement[]
}

const centre = (p: Particle) => ({ x: (p.minX + p.maxX) / 2, y: (p.minY + p.maxY) / 2 })

/**
 * Particles in their original order, pulled apart a little: the strips are spread
 * out and every cross cut is opened up, so you can see exactly how the page was cut.
 */
export function layoutInOrder(cut: Cut, seed: number): Layout {
  const rand = mulberry32(seed)
  const { pxPerMm, level } = cut
  // The gaps follow the size of the pieces, so fine shreds aren't lost in empty space,
  // but stay wide enough to see.
  const stripGap = Math.max(0.5, 0.4 * level.widthMm) * pxPerMm
  const cutGap = Math.max(0.6, level.lengthMm / 16) * pxPerMm
  const wobble = 0.3 * Math.min(stripGap, cutGap)
  const margin = 8 * pxPerMm
  const maxIndex = Math.max(...cut.particles.map((p) => p.index))

  // Across the strips, and along them.
  const acrossExtra = (cut.strips - 1) * stripGap
  const alongExtra = maxIndex * cutGap
  const width = cut.sheetWidth + 2 * margin + (cut.vertical ? acrossExtra : alongExtra)
  const height = cut.sheetHeight + 2 * margin + (cut.vertical ? alongExtra : acrossExtra)

  const placements = cut.particles.map((particle) => {
    const c = centre(particle)
    const across = particle.strip * stripGap
    const along = particle.index * cutGap
    // Real particles never land perfectly straight.
    const jitter = () => (rand() - 0.5) * wobble
    return {
      particle,
      x: margin + c.x + (cut.vertical ? across : along) + jitter(),
      y: margin + c.y + (cut.vertical ? along : across) + jitter(),
      angle: ((rand() - 0.5) * 1.2 * Math.PI) / 180,
    }
  })

  return { width: Math.round(width), height: Math.round(height), placements }
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

/** Particles shuffled and dropped in a pile, the way they land in the bin. */
export function layoutJumbled(cut: Cut, seed: number): Layout {
  const rand = mulberry32(seed)
  const { pxPerMm } = cut

  // Size the pile so the particles cover about half of it: crowded, with some overlap.
  const area = cut.particles.reduce((sum, p) => sum + (p.maxX - p.minX) * (p.maxY - p.minY), 0)
  const aspect = cut.sheetWidth / cut.sheetHeight
  const pileArea = area / 0.5
  const width = Math.sqrt(pileArea * aspect)
  const height = pileArea / width
  const margin = (cut.level.lengthMm / 2 + 4) * pxPerMm

  const shuffled = shuffle(cut.particles, rand)

  const placements = shuffled.map((particle) => ({
    particle,
    x: margin + rand() * width,
    y: margin + rand() * height,
    angle: rand() * Math.PI * 2,
  }))

  return {
    width: Math.round(width + 2 * margin),
    height: Math.round(height + 2 * margin),
    placements,
  }
}

// A particle's footprint on the output: a rectangle turned by some angle.
type Footprint = {
  x: number
  y: number
  halfW: number
  halfH: number
  cos: number
  sin: number
}

// Separating axis test for two turned rectangles: they overlap unless some edge
// direction of either one separates them.
function overlaps(a: Footprint, b: Footprint) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const axes = [
    [a.cos, a.sin],
    [-a.sin, a.cos],
    [b.cos, b.sin],
    [-b.sin, b.cos],
  ]
  for (const [ax, ay] of axes) {
    const ra = a.halfW * Math.abs(a.cos * ax + a.sin * ay) + a.halfH * Math.abs(-a.sin * ax + a.cos * ay)
    const rb = b.halfW * Math.abs(b.cos * ax + b.sin * ay) + b.halfH * Math.abs(-b.sin * ax + b.cos * ay)
    if (Math.abs(dx * ax + dy * ay) > ra + rb) return false
  }
  return true
}

/**
 * Particles shuffled and scattered at random angles with none of them touching, so
 * every piece stays fully visible.
 *
 * Each piece gets random spots until it lands somewhere free. A grid of buckets keeps
 * the checks to nearby pieces. If the area fills up before every piece fits, the area
 * grows and the scatter starts again.
 */
export function layoutScattered(cut: Cut, seed: number): Layout {
  const rand = mulberry32(seed)
  const { pxPerMm, level } = cut
  // Space between pieces, in step with their size: 1.5 mm for P-3 and P-4, less below.
  const gap = Math.min(1.5, Math.max(0.4, 0.375 * level.widthMm)) * pxPerMm
  const pad = 6 * pxPerMm

  const pieces = shuffle(cut.particles, rand).map((particle) => ({
    particle,
    halfW: (particle.maxX - particle.minX + gap) / 2,
    halfH: (particle.maxY - particle.minY + gap) / 2,
  }))
  const area = pieces.reduce((sum, p) => sum + 4 * p.halfW * p.halfH, 0)
  const longest = Math.max(...pieces.map((p) => 2 * Math.hypot(p.halfW, p.halfH)))
  const aspect = cut.sheetWidth / cut.sheetHeight

  // Start fairly tight and loosen until everything fits. Long thin pieces at random
  // angles block a lot of space, so this usually settles at about a third coverage.
  // With thousands of pieces each restart is costly, so the fine levels start looser.
  let scatterArea = area / (pieces.length > 1500 ? 0.3 : 0.38)

  for (let attempt = 0; attempt < 25; attempt++, scatterArea *= 1.08) {
    const width = Math.sqrt(scatterArea * aspect)
    const height = scatterArea / width
    const cell = longest
    const columns = Math.ceil(width / cell) + 1
    const buckets = new Map<number, Footprint[]>()
    const placements: Placement[] = []

    // The grid cells a footprint touches, as numbers: P-7 places thousands of pieces.
    const cellsFor = (f: Footprint, ex: number, ey: number) => {
      const keys: number[] = []
      for (let cx = Math.floor((f.x - ex) / cell); cx <= Math.floor((f.x + ex) / cell); cx++) {
        for (let cy = Math.floor((f.y - ey) / cell); cy <= Math.floor((f.y + ey) / cell); cy++) {
          keys.push(cy * columns + cx)
        }
      }
      return keys
    }

    let failed = false
    for (const piece of pieces) {
      let placed = false
      for (let tries = 0; tries < 2000 && !placed; tries++) {
        const angle = rand() * Math.PI * 2
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        // How far the turned piece reaches from its centre, sideways and down.
        const ex = piece.halfW * Math.abs(cos) + piece.halfH * Math.abs(sin)
        const ey = piece.halfW * Math.abs(sin) + piece.halfH * Math.abs(cos)
        if (2 * ex > width || 2 * ey > height) continue
        const f: Footprint = {
          x: ex + rand() * (width - 2 * ex),
          y: ey + rand() * (height - 2 * ey),
          halfW: piece.halfW,
          halfH: piece.halfH,
          cos,
          sin,
        }
        const keys = cellsFor(f, ex, ey)
        if (keys.some((key) => buckets.get(key)?.some((other) => overlaps(f, other)))) continue
        for (const key of keys) {
          const bucket = buckets.get(key)
          if (bucket) bucket.push(f)
          else buckets.set(key, [f])
        }
        placements.push({ particle: piece.particle, x: pad + f.x, y: pad + f.y, angle })
        placed = true
      }
      if (!placed) {
        failed = true
        break
      }
    }

    if (!failed) {
      return { width: Math.round(width + 2 * pad), height: Math.round(height + 2 * pad), placements }
    }
  }

  // Practically unreachable, but the pieces in order never overlap either.
  return layoutInOrder(cut, seed)
}

export type Background = "dark" | "light" | "transparent"

const BACKGROUNDS: Record<Background, string | null> = {
  dark: "#232321",
  light: "#e9e7e2",
  transparent: null,
}

// Big canvases fail on phones and in Safari, so larger layouts are drawn scaled down.
const MAX_OUTPUT_PIXELS = 12_000_000

/** Draw a layout of particles cut from `sheet` onto `canvas`. */
export function render(canvas: HTMLCanvasElement, sheet: CanvasImageSource, cut: Cut, layout: Layout, background: Background) {
  const scale = Math.min(1, Math.sqrt(MAX_OUTPUT_PIXELS / (layout.width * layout.height)))
  canvas.width = Math.round(layout.width * scale)
  canvas.height = Math.round(layout.height * scale)
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas is not available in this browser.")

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const fill = BACKGROUNDS[background]
  if (fill) {
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.scale(scale, scale)

  const { pxPerMm } = cut
  // Thousands of soft shadows get slow, so the finer levels go without.
  const shadows = layout.placements.length < 3000
  const shadowColor = background === "dark" ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.28)"

  // Each particle is filled with the sheet itself as a pattern. A pattern follows the
  // transform in force when it's used, so once the context is moved and turned to where
  // the particle goes, the print lines up with the particle's outline in sheet
  // coordinates. That's one fill per particle, with no clipping, which keeps P-7's
  // fifteen thousand pieces quick. The sheet is opaque (white behind any transparency),
  // so the fill is the paper and the print at once.
  const paper = ctx.createPattern(sheet, "no-repeat") ?? "#ffffff"

  // Cut paper shows a thin pale edge where the fibres are exposed. Keep it thin on
  // narrow pieces, or it whitens them.
  ctx.lineWidth = Math.min(0.3, 0.15 * cut.level.widthMm) * pxPerMm
  ctx.strokeStyle = "rgba(255,255,255,0.55)"
  ctx.fillStyle = paper

  for (const { particle, x, y, angle } of layout.placements) {
    const c = centre(particle)
    const path = new Path2D()
    particle.poly.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)))
    path.closePath()

    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.translate(-c.x, -c.y)

    // The paper, casting a little shadow.
    if (shadows) {
      ctx.shadowColor = shadowColor
      ctx.shadowBlur = 1.2 * pxPerMm * scale
      ctx.shadowOffsetY = 0.4 * pxPerMm * scale
    }
    ctx.fill(path)
    if (shadows) ctx.shadowColor = "transparent"
    ctx.stroke(path)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/**
 * Prepare an image as a sheet of paper: white behind any transparency, and scaled to a
 * working size that keeps particles crisp without making huge canvases.
 */
export function makeSheet(source: CanvasImageSource & { width: number; height: number }) {
  const short = Math.min(source.width, source.height)
  const target = Math.min(1600, Math.max(900, short))
  let scale = target / short
  // Keep very long images within a sensible number of pixels.
  const maxPixels = 9_000_000
  if (source.width * scale * source.height * scale > maxPixels) {
    scale = Math.sqrt(maxPixels / (source.width * source.height))
  }

  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(source.width * scale))
  canvas.height = Math.max(1, Math.round(source.height * scale))
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas is not available in this browser.")
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Physical size of the sheet in millimetres, for display. */
export function sheetSizeMm(width: number, height: number) {
  const short = Math.min(width, height)
  const mmPerPx = SHEET_SHORT_MM / short
  return { width: Math.round(width * mmPerPx), height: Math.round(height * mmPerPx) }
}
