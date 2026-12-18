import { MadeWithClaude } from "@/components/made-with-claude"
import { Shredder } from "@/components/shredder"
import styles from "@/components/shredder.module.css"

export default function Page() {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>Shredder</h1>
        <div className={styles.badges}>
          <MadeWithClaude />
          <a className={styles.source} href="https://github.com/itsShnik/shredder" target="_blank" rel="noreferrer">
            Source on GitHub ↗
          </a>
        </div>
        <p className="muted">
          Feed it an image or a web page and get the shreds back as an image, cut the way a real P-4 office
          shredder would cut them. Your images never leave your browser.
        </p>
      </header>

      <Shredder />

      <section className="prose">
        <h2>What P-4 means</h2>
        <p>
          DIN 66399 is the standard for destroying data carriers, and for paper it has seven security levels,
          P-1 to P-7. Each level caps how big a shred can be. At P-4, no particle may be larger than 160 mm² or
          wider than 6 mm. A typical P-4 cross-cut shredder turns paper into pieces about 4 × 40 mm, so that is
          what this one does.
        </p>

        <h2>How a cross-cut shredder cuts</h2>
        <p>
          The sheet is pulled between two shafts stacked with cutting discs. The spacing of the discs slices it
          into strips, and teeth on the discs break each strip across at regular intervals. The discs are turned
          slightly against their neighbours, so the teeth form a long helix along the shaft. That is why the cross
          cuts in neighbouring strips don&apos;t line up: they are staggered. The long edges are clean cuts, but
          the ends are torn by the teeth, so they come out ragged.
        </p>
        <p>The shredder here copies all of that:</p>
        <ul>
          <li>
            Your image is treated as an A4 sheet, 210 mm on its short side, and fed in short edge first, so the
            strips run along its long side.
          </li>
          <li>
            Where the sheet meets the discs is left to chance, so the strips at the edges usually come out
            narrower than the rest.
          </li>
          <li>Each strip&apos;s cross cuts are shifted along from the last, and every cut end is torn.</li>
          <li>
            &ldquo;Jumbled&rdquo; shuffles the pieces. They either drop in a pile, the way they land in the bin, or
            spread out so that none overlap and every piece stays visible.
          </li>
        </ul>

        <h2>Where your data goes</h2>
        <p>
          Images you upload or paste are cut up by your browser and never sent anywhere. A web page is the one
          exception: a browser can&apos;t take a picture of another site, so the server loads the page, takes an
          A4-shaped screenshot and sends it straight back. Nothing is stored.
        </p>
      </section>

      <footer className="muted footer">
        <p>
          I made this while waiting for my agents to finish their work on{" "}
          <a href="https://slidely.ai" target="_blank" rel="noreferrer">
            Slidely AI
          </a>
          .
        </p>
        <p>
          By <a href="https://shnik.dev">Nikhil Shah</a>. Also running at{" "}
          <a href="https://shnik.dev/shredder">shnik.dev/shredder</a>.
        </p>
      </footer>
    </main>
  )
}
