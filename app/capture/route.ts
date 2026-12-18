// Takes a screenshot of a web page, sized like an A4 sheet, for the shredder to cut up.
//
// This is the one part of the shredder that can't run in the visitor's browser: a page
// can't screenshot another site. So a headless Chromium on the server loads the page,
// takes the picture and sends it straight back. Nothing is stored.

import { existsSync } from "node:fs"
import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import chromium from "@sparticuz/chromium"
import puppeteer, { type Browser } from "puppeteer-core"

export const maxDuration = 60

// A4 at 150 dpi, so the page comes out with the proportions of a printed sheet.
const VIEWPORT = { width: 1240, height: 1754, deviceScaleFactor: 1 }

// For running the site locally, where the serverless Chromium (Linux only) won't work.
const LOCAL_BROWSERS: Record<string, string[]> = {
  win32: [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ],
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ],
  linux: ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"],
}

async function launch(): Promise<Browser> {
  const local = process.env.CHROME_PATH ?? (LOCAL_BROWSERS[process.platform] ?? []).find((p) => existsSync(p))
  if (process.env.VERCEL || !local) {
    chromium.setGraphicsMode = false
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
      defaultViewport: VIEWPORT,
    })
  }
  return puppeteer.launch({ executablePath: local, headless: true, defaultViewport: VIEWPORT })
}

// Keep the server from being used to reach private or internal addresses.
function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip)
  if (version === 4) {
    const [a, b] = ip.split(".").map(Number)
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    )
  }
  if (version === 6) {
    const v = ip.toLowerCase()
    if (v === "::" || v === "::1") return true
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7))
    return /^f[cd]/.test(v) || /^fe[89ab]/.test(v)
  }
  return false
}

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true
  }
  return isPrivateAddress(host)
}

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status })
}

export async function POST(request: Request) {
  let target: URL
  try {
    const body = await request.json()
    let raw = String(body?.url ?? "").trim()
    if (!/^[a-z]+:\/\//i.test(raw)) raw = `https://${raw}`
    target = new URL(raw)
  } catch {
    return fail(400, "That doesn't look like a web address.")
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return fail(400, "Only http and https addresses work.")
  }
  if (isPrivateHostname(target.hostname)) {
    return fail(400, "That address isn't on the public internet.")
  }
  try {
    const addresses = await lookup(target.hostname, { all: true })
    if (addresses.some((a) => isPrivateAddress(a.address))) {
      return fail(400, "That address isn't on the public internet.")
    }
  } catch {
    return fail(400, `Couldn't find ${target.hostname}.`)
  }

  let browser: Browser | undefined
  try {
    browser = await launch()
    const page = await browser.newPage()

    // Check everything the page loads too, including redirects.
    await page.setRequestInterception(true)
    page.on("request", (req) => {
      try {
        const { protocol, hostname } = new URL(req.url())
        if (protocol === "data:" || protocol === "blob:") return void req.continue()
        if ((protocol !== "http:" && protocol !== "https:") || isPrivateHostname(hostname)) return void req.abort()
        void req.continue()
      } catch {
        void req.abort()
      }
    })

    const response = await page.goto(target.href, { waitUntil: "load", timeout: 25_000 })
    if (!response) return fail(502, "The page didn't load.")
    if (response.status() >= 400) return fail(502, `The page answered with an error (${response.status()}).`)

    // A link straight to an image: send the image itself.
    const type = response.headers()["content-type"] ?? ""
    if (type.startsWith("image/")) {
      const image = await response.buffer()
      return new Response(new Uint8Array(image), {
        headers: { "Content-Type": type, "Cache-Control": "no-store" },
      })
    }

    // Give late images and fonts a moment, without waiting forever on busy pages.
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 5_000 }).catch(() => {})
    const png = await page.screenshot({ type: "png" })
    return new Response(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
    })
  } catch (error) {
    const message = error instanceof Error && /timeout/i.test(error.message)
      ? "The page took too long to load."
      : "Couldn't capture that page."
    return fail(502, message)
  } finally {
    await browser?.close().catch(() => {})
  }
}
