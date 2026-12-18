import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // The page capture runs a headless Chromium. Keep it out of the bundle, and make sure
  // its compressed browser files ship with the function.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],
  outputFileTracingIncludes: {
    "/capture": ["./node_modules/@sparticuz/chromium/bin/**/*"],
  },
}

export default nextConfig
