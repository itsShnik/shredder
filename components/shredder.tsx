"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  LEVELS,
  cutSheet,
  layoutInOrder,
  layoutJumbled,
  layoutScattered,
  makeSheet,
  randomSeed,
  render,
  sheetSizeMm,
  type Background,
  type LevelId,
} from "./shred"
import styles from "./shredder.module.css"

type Mode = "upload" | "url"
type Arrangement = "order" | "jumbled"
type Phase = "empty" | "ready" | "feeding" | "done"

type Source = {
  sheet: HTMLCanvasElement
  previewUrl: string
  name: string
}

// How long the sheet takes to disappear into the slot.
const FEED_MS = 1100

/**
 * @param captureEndpoint Where the page-capture route lives, for the web page option.
 */
export function Shredder({ captureEndpoint = "/capture" }: { captureEndpoint?: string }) {
  const [mode, setMode] = useState<Mode>("upload")
  const [source, setSource] = useState<Source | null>(null)
  const [phase, setPhase] = useState<Phase>("empty")
  const [levelId, setLevelId] = useState<LevelId>("P-4")
  const [arrangement, setArrangement] = useState<Arrangement>("order")
  const [overlap, setOverlap] = useState(true)
  const [background, setBackground] = useState<Background>("dark")
  const [cutSeed, setCutSeed] = useState(randomSeed)
  const [layoutSeed, setLayoutSeed] = useState(randomSeed)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState("")
  const [dragging, setDragging] = useState(false)

  const output = useRef<HTMLCanvasElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0]

  // The cut depends only on the sheet, the level and the seed, so switching the
  // arrangement or background keeps the same pieces.
  const cut = useMemo(
    () => (source ? cutSheet(source.sheet.width, source.sheet.height, level, cutSeed) : null),
    [source, level, cutSeed],
  )

  // Draw the shreds whenever something that changes them changes.
  useEffect(() => {
    if (!source || !cut || !output.current || (phase !== "feeding" && phase !== "done")) return
    const layout =
      arrangement === "order"
        ? layoutInOrder(cut, layoutSeed)
        : overlap
          ? layoutJumbled(cut, layoutSeed)
          : layoutScattered(cut, layoutSeed)
    render(output.current, source.sheet, cut, layout, background)
  }, [source, cut, arrangement, overlap, background, layoutSeed, phase])

  // Free the old preview when the source changes.
  useEffect(() => {
    return () => {
      if (source) URL.revokeObjectURL(source.previewUrl)
    }
  }, [source])

  const loadBlob = useCallback(async (blob: Blob, name: string) => {
    setError(null)
    try {
      const bitmap = await createImageBitmap(blob)
      const sheet = makeSheet(bitmap)
      bitmap.close()
      setSource({ sheet, previewUrl: URL.createObjectURL(blob), name })
      setCutSeed(randomSeed())
      setLayoutSeed(randomSeed())
      setPhase("ready")
    } catch {
      setError("Couldn't read that image. Try a PNG, JPEG, WebP or GIF.")
    }
  }, [])

  const onFiles = useCallback(
    (files: FileList | null) => {
      const file = files && Array.from(files).find((f) => f.type.startsWith("image/"))
      if (file) void loadBlob(file, file.name.replace(/\.[^.]+$/, ""))
      else if (files?.length) setError("That isn't an image.")
    },
    [loadBlob],
  )

  // Pasting an image anywhere on the page loads it.
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const item = Array.from(event.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"))
      const file = item?.getAsFile()
      if (file) {
        setMode("upload")
        void loadBlob(file, "pasted-image")
      }
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [loadBlob])

  const capture = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!url.trim()) return
    setError(null)
    setBusy("Capturing the page. This can take a few seconds…")
    try {
      const response = await fetch(captureEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        throw new Error(body?.error ?? "Couldn't capture that page.")
      }
      let name = "web-page"
      try {
        name = new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "")
      } catch {}
      await loadBlob(await response.blob(), name)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't capture that page.")
    } finally {
      setBusy(null)
    }
  }

  const shred = () => {
    setPhase("feeding")
    window.setTimeout(() => setPhase("done"), FEED_MS)
  }

  const reset = () => {
    setSource(null)
    setPhase("empty")
    setError(null)
    if (fileInput.current) fileInput.current.value = ""
  }

  const download = () => {
    output.current?.toBlob((blob) => {
      if (!blob || !source) return
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = `${source.name}-shredded-${level.id.toLowerCase()}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }, "image/png")
  }

  const size = source ? sheetSizeMm(source.sheet.width, source.sheet.height) : null

  return (
    <div className={styles.tool}>
      {/* 1. What goes in */}
      {phase === "empty" && (
        <>
          <div className={styles.segmented} role="group" aria-label="Source">
            <button type="button" aria-pressed={mode === "upload"} onClick={() => setMode("upload")}>
              Upload an image
            </button>
            <button type="button" aria-pressed={mode === "url"} onClick={() => setMode("url")}>
              Web page URL
            </button>
          </div>

          {mode === "upload" ? (
            <button
              type="button"
              className={`${styles.drop} ${dragging ? styles.dragging : ""}`}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                onFiles(e.dataTransfer.files)
              }}
            >
              <span className={styles.dropTitle}>Drop an image here, or click to choose one</span>
              <span className={styles.dropHint}>You can also paste one. It stays on your device.</span>
            </button>
          ) : (
            <form className={styles.urlForm} onSubmit={capture}>
              <input
                type="text"
                inputMode="url"
                placeholder="example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-label="Web page address"
                disabled={!!busy}
              />
              <button type="submit" className={styles.secondary} disabled={!!busy || !url.trim()}>
                {busy ? "Capturing…" : "Capture"}
              </button>
            </form>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => onFiles(e.target.files)}
          />
        </>
      )}

      {busy && <p className={styles.note}>{busy}</p>}
      {error && <p className={styles.error}>{error}</p>}

      {/* 2. The sheet, waiting at the slot */}
      {source && phase !== "done" && (
        <div className={styles.feeder}>
          <div className={styles.paperWindow}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={source.previewUrl}
              alt="The sheet about to be shredded"
              className={`${styles.paper} ${phase === "feeding" ? styles.feeding : ""}`}
              style={{ transitionDuration: `${FEED_MS}ms` }}
            />
          </div>
          <div className={styles.slot} aria-hidden />
          {size && (
            <p className={styles.stats}>
              Treated as a sheet of {size.width} × {size.height} mm (A4 is 210 × 297)
            </p>
          )}
        </div>
      )}

      {/* 3. Settings */}
      {source && (
        <div className={styles.settings}>
          <div className={styles.setting}>
            <span className={styles.label}>Shredder</span>
            <div className={styles.segmented} role="group" aria-label="Security level">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={l.id === levelId}
                  disabled={!l.available}
                  title={l.available ? `${l.widthMm} × ${l.lengthMm} mm particles` : "Coming soon"}
                  onClick={() => setLevelId(l.id)}
                >
                  {l.id}
                </button>
              ))}
            </div>
            <span className={styles.hint}>
              {level.widthMm} × {level.lengthMm} mm pieces
            </span>
          </div>

          <div className={styles.setting}>
            <span className={styles.label}>Shreds</span>
            <div className={styles.segmented} role="group" aria-label="Arrangement">
              <button type="button" aria-pressed={arrangement === "order"} onClick={() => setArrangement("order")}>
                In order
              </button>
              <button
                type="button"
                aria-pressed={arrangement === "jumbled"}
                onClick={() => setArrangement("jumbled")}
              >
                Jumbled
              </button>
            </div>
          </div>

          {arrangement === "jumbled" && (
            <div className={styles.setting}>
              <span className={styles.label}>Overlap</span>
              <div className={styles.segmented} role="group" aria-label="Overlap">
                <button type="button" aria-pressed={overlap} onClick={() => setOverlap(true)}>
                  Overlapping
                </button>
                <button type="button" aria-pressed={!overlap} onClick={() => setOverlap(false)}>
                  Not overlapping
                </button>
              </div>
              <span className={styles.hint}>{overlap ? "a pile, like the bin" : "every piece visible"}</span>
            </div>
          )}

          <div className={styles.setting}>
            <span className={styles.label}>Background</span>
            <div className={styles.segmented} role="group" aria-label="Background">
              {(["dark", "light", "transparent"] as const).map((b) => (
                <button key={b} type="button" aria-pressed={background === b} onClick={() => setBackground(b)}>
                  {b[0].toUpperCase() + b.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. Go */}
      {(phase === "ready" || phase === "feeding") && (
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={shred} disabled={phase === "feeding"}>
            {phase === "feeding" ? "Shredding…" : "Shred it"}
          </button>
          <button type="button" className={styles.secondary} onClick={reset} disabled={phase === "feeding"}>
            Choose another
          </button>
        </div>
      )}

      {/* 5. What comes out */}
      <div className={styles.output} hidden={phase !== "done"}>
        <canvas ref={output} className={background === "transparent" ? styles.checker : undefined} />
        {cut && (
          <p className={styles.stats}>
            {cut.particles.length} pieces · {cut.strips} strips · {level.id}, {level.widthMm} × {level.lengthMm} mm
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={download}>
            Download PNG
          </button>
          {arrangement === "jumbled" && (
            <button type="button" className={styles.secondary} onClick={() => setLayoutSeed(randomSeed())}>
              {overlap ? "Shake the bin" : "Shuffle"}
            </button>
          )}
          <button
            type="button"
            className={styles.secondary}
            onClick={() => {
              setCutSeed(randomSeed())
              setLayoutSeed(randomSeed())
            }}
          >
            Shred again
          </button>
          <button type="button" className={styles.secondary} onClick={reset}>
            New sheet
          </button>
        </div>
      </div>
    </div>
  )
}
