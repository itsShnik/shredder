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
          Feed it an image or a web page and get the shreds back as an image, cut the way a real office
          shredder would, at any security level from P-3 to P-7. Your images never leave your browser.
        </p>
      </header>

      <Shredder />

      <section className="prose">
        <h2>What the levels mean</h2>
        <p>
          DIN 66399 is the standard for destroying data carriers, and for paper it has seven security levels,
          P-1 to P-7. Each level caps how big a shred can be: the higher the level, the smaller the pieces and the
          harder they are to put back together. P-4 is the usual level for office paper, and P-7 is meant for
          top-secret material. This shredder does P-3 to P-7, each at a size real machines at that level cut:
        </p>
        <ul>
          <li>
            <strong>P-3</strong>: at most 320 mm² a piece. Cuts 4&nbsp;×&nbsp;50&nbsp;mm, about 370 pieces from an A4 sheet.
          </li>
          <li>
            <strong>P-4</strong>: at most 160 mm² and 6 mm wide. Cuts 4&nbsp;×&nbsp;40&nbsp;mm, about 450 pieces.
          </li>
          <li>
            <strong>P-5</strong>: at most 30 mm² and 2 mm wide. Cuts 2&nbsp;×&nbsp;15&nbsp;mm, about 2,200 pieces.
          </li>
          <li>
            <strong>P-6</strong>: at most 10 mm² and 1 mm wide. Cuts 0.8&nbsp;×&nbsp;12&nbsp;mm, about 6,700 pieces.
          </li>
          <li>
            <strong>P-7</strong>: at most 5 mm² and 1 mm wide. Cuts 0.8&nbsp;×&nbsp;5&nbsp;mm, about 15,700 pieces.
          </li>
        </ul>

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

      <footer className={styles.footer}>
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
