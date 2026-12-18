# Shredder

Shred an image or a web page the way a cross-cut office shredder would, at any security level from P-3 to P-7, and get the shreds back as an image. The cutting happens in your browser.

**Try it at [shnik.dev/shredder](https://shnik.dev/shredder).**

| In order | Jumbled, not overlapping | Jumbled, in a pile |
| --- | --- | --- |
| ![The sheet cut into staggered strips, still in place](docs/in-order.jpg) | ![Every piece scattered at a random angle, none touching](docs/jumbled-apart.jpg) | ![The pieces dropped in a pile, the way they land in the bin](docs/jumbled-pile.jpg) |

## What it does

- **Input:** upload, drop or paste an image, or give it a web page URL.
- **Security level:** P-3, P-4, P-5, P-6 or P-7. An A4 sheet comes out as about 370 pieces at P-3 and about 15,700 at P-7.
- **Output:** one PNG. The shreds come out in order, or jumbled. Jumbled shreds can lie in a pile or spread out so that none overlap. The background can be dark, light or transparent.
- **Again:** "Shake the bin" or "Shuffle" re-scatters the same shreds. "Shred again" cuts the sheet a new way.

## How the cutting works

DIN 66399 sets the security levels for shredding paper. Each level caps the size of a particle:

| Level | Largest particle | Widest particle | Cut used here | Pieces from A4 |
| --- | --- | --- | --- | --- |
| P-3 | 320 mm² | no limit | 4 × 50 mm | about 370 |
| P-4 | 160 mm² | 6 mm | 4 × 40 mm | about 450 |
| P-5 | 30 mm² | 2 mm | 2 × 15 mm | about 2,200 |
| P-6 | 10 mm² | 1 mm | 0.8 × 12 mm | about 6,700 |
| P-7 | 5 mm² | 1 mm | 0.8 × 5 mm | about 15,700 |

A cross-cut shredder pulls the sheet between two shafts stacked with cutting discs. The disc spacing slices it into strips, and teeth on the discs break each strip across. The discs are turned slightly against their neighbours, so the teeth form a helix along the shaft. That's why the cross cuts in neighbouring strips are staggered rather than lined up. The long edges are clean cuts, and the ends are torn.

The shredder copies that:

1. The image is treated as an A4 sheet, 210 mm on its short side, and fed in short edge first, so the strips run along its long side.
2. The sheet lands at a random offset against the discs, so the outer strips usually come out narrower.
3. Each strip's cross cuts are shifted along from the last one's by a seventh of a particle's length, give or take a little.
4. Each cross cut is a torn line: a random walk with points every 0.5 mm. The two pieces on either side share the same line, so they would fit back together.

All the randomness comes from a seeded generator, so a seed always gives the same shred.

The code is in [`components/shred.ts`](components/shred.ts):

| Function | What it does |
| --- | --- |
| `cutSheet` | Cuts the sheet into particles, each a polygon in the sheet's pixels. |
| `layoutInOrder` | Leaves every particle where it was, with small gaps between them. |
| `layoutJumbled` | Shuffles the particles and drops them in a pile, at random angles. |
| `layoutScattered` | Scatters them at random angles with none touching. It tries random spots for each piece and checks the pieces nearby for overlap. If the area fills up, it makes the area bigger and starts again. |
| `render` | Draws a layout onto a canvas. Each particle is filled with the sheet as a pattern, so the print lines up without any clipping. That keeps P-7's 15,000-odd pieces to a fraction of a second. |

## Where your data goes

Images you upload or paste are cut up in your browser and never sent anywhere.

A web page is the one exception, because a browser can't screenshot another site. For that, the server's [`/capture`](app/capture/route.ts) route loads the page in headless Chromium, takes an A4-shaped screenshot and sends it straight back. Nothing is stored. The route refuses private and internal addresses, checks where each hostname resolves, and checks every request the page makes too.

## Run it locally

You need Node.js 20 or later.

```sh
npm install
npm run dev
```

Then open http://localhost:3000.

The web page option drives a local Chrome, Chromium or Edge. It looks in the usual install folders on Windows, macOS and Linux. If yours is somewhere else, set `CHROME_PATH` to the browser's path.

## Deploy

It deploys to Vercel as it is. On Vercel, the capture route uses [`@sparticuz/chromium`](https://github.com/Sparticuz/chromium) instead of a local browser.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/itsShnik/shredder)

## How it was made

I made this while waiting for my agents to finish their work on [Slidely AI](https://slidely.ai).

It's built with [Next.js](https://nextjs.org) 16, React 19, TypeScript and Canvas 2D, and was written in one session with [Claude Code](https://claude.com/claude-code). Hover the "Made with Claude" pill on the page to see what that took: messages, steps and tokens. The numbers live in [`components/build-stats.json`](components/build-stats.json).

## License

[MIT](LICENSE)
