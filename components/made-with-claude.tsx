"use client"

import { useEffect, useState } from "react"
import styles from "./made-with-claude.module.css"

// The glyphs of Claude's "working" spinner. It steps out through them and back again.
const FRAMES = ["·", "✢", "✳", "✶", "✻", "✽"]
const CYCLE = [...FRAMES, ...FRAMES.slice(1, -1).reverse()]

export function MadeWithClaude() {
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFrame(FRAMES.indexOf("✻"))
      return
    }
    const timer = window.setInterval(() => setFrame((f) => (f + 1) % CYCLE.length), 120)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <a className={styles.pill} href="https://claude.com/claude-code" target="_blank" rel="noreferrer">
      <span className={styles.glyph} aria-hidden>
        {CYCLE[frame]}
      </span>
      <span className={styles.text}>Made with Claude</span>
    </a>
  )
}
