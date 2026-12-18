"use client"

import { useEffect, useRef, useState } from "react"
import stats from "./build-stats.json"
import styles from "./made-with-claude.module.css"

// The glyphs of Claude's "working" spinner. It steps out through them and back again.
const FRAMES = ["·", "✢", "✳", "✶", "✻", "✽"]
const CYCLE = [...FRAMES, ...FRAMES.slice(1, -1).reverse()]

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumSignificantDigits: 3 })

/**
 * A pill that says this was made with Claude. Hovering it, or tapping it on a phone,
 * shows what it took: messages sent to Claude Code and the tokens used.
 */
export function MadeWithClaude() {
  const [frame, setFrame] = useState(0)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFrame(FRAMES.indexOf("✻"))
      return
    }
    const timer = window.setInterval(() => setFrame((f) => (f + 1) % CYCLE.length), 120)
    return () => window.clearInterval(timer)
  }, [])

  // A tap opens the card on touch screens; a tap anywhere else closes it.
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false)
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  const tokensIn = stats.inputTokens + stats.cacheWriteTokens + stats.cacheReadTokens
  const fromCache = Math.round((stats.cacheReadTokens / tokensIn) * 100)

  return (
    <span className={styles.wrap} ref={root} data-open={open || undefined}>
      <button
        type="button"
        className={styles.pill}
        aria-expanded={open}
        aria-controls="made-with-claude-card"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.glyph} aria-hidden>
          {CYCLE[frame]}
        </span>
        <span className={styles.text}>Made with Claude</span>
      </button>

      <span className={styles.card} id="made-with-claude-card" role="note">
        <span className={styles.cardTitle}>
          Built in one session with{" "}
          <a href="https://claude.com/claude-code" target="_blank" rel="noreferrer">
            Claude Code
          </a>
        </span>
        <span className={styles.rows}>
          <span className={styles.figure}>{stats.messages}</span>
          <span>messages from me</span>
          <span className={styles.figure}>{stats.modelCalls}</span>
          <span>steps by {stats.model}</span>
          <span className={styles.figure}>{compact.format(stats.outputTokens)}</span>
          <span>tokens written</span>
          <span className={styles.figure}>{compact.format(tokensIn)}</span>
          <span>tokens read</span>
        </span>
        <span className={styles.footnote}>
          {fromCache}% of the reading is the conversation so far, read again from cache at every step.
        </span>
      </span>
    </span>
  )
}
