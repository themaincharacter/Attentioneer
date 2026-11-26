import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * STORY 25-2 (ADR-0046) — THE PAGED TEXT: the token's body becomes a dialogue
 * box. The content flows into fixed-height PAGES (the CSS pagination trick:
 * the flow is one page tall and one column wide, so the content breaks into
 * columns that ARE pages), the cue reads a POSITION — "1 / 3 ▼" — in the find
 * pill's own rule (never a quality, never coloured or graded), and the cue IS
 * the flip button: keys-sized and counter-scaled like the verb keys (the
 * person's condition: "the next page button in the card is easy to click").
 * Paging is VIEW STATE: nothing in the record changes. The page count comes
 * from ONE hidden measurement (full height over one page's height) — a plain
 * division, never a guess. PROVISIONAL (ADR-0046): the page size and the cue.
 */
/**
 * STORY 25-21 — THE FRAGMENTS THE FLOW PAINTS: one per visible text run, in
 * page coordinates. A hover-only verb (opacity 0) and a hidden line paint
 * nothing and are left out — the total counts the person's words, never the
 * furniture around them. Returns nothing when the page offers no layout to
 * read (a static mount), which hands the caller the boxes' own measure.
 */
function wordFragments(
  flow: HTMLElement,
): { left: number; width: number; bottom: number }[] {
  const fragments: { left: number; width: number; bottom: number }[] = [];
  try {
    if (
      typeof document === "undefined" ||
      typeof window === "undefined" ||
      typeof document.createTreeWalker !== "function" ||
      typeof document.createRange !== "function"
    ) {
      return fragments;
    }
    const walk = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
      if ((node.textContent ?? "").trim().length === 0) continue;
      let painted = true;
      for (
        let up = (node as Text).parentElement;
        up !== null && up !== flow;
        up = up.parentElement
      ) {
        const style = window.getComputedStyle(up);
        if (style.opacity === "0" || style.visibility === "hidden") {
          painted = false;
          break;
        }
      }
      if (!painted) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.width <= 0.5 || rect.height <= 0.5) continue;
        fragments.push({
          left: rect.left,
          width: rect.width,
          bottom: rect.bottom,
        });
      }
    }
  } catch {
    return [];
  }
  return fragments;
}

/**
 * STORY 25-21 (the person: "an empty last page"; "the thread's area is
 * completely empty") — THE WORDS' PAGES, COUNTED IN THE COLUMNS THEY REALLY
 * OCCUPY. A page the words never reach must never be named: the words' tail (a
 * trailing margin, a blank line, a cell that paints nothing) can buy its own
 * column past the words' end, and a column break can push a whole cell over —
 * a height division over the boxes predicts neither. So the total is the last
 * COLUMN THAT HOLDS WORDS, counted from the fragments the flow paints (one
 * page width apart; a hover-only verb wears opacity 0 and paints nothing, so
 * it never counts). Pure so the seam is testable: the DOM side only collects
 * the fragments.
 */
export function wordsPageTotal(
  fragments: readonly { left: number; width: number }[],
  flowLeft: number,
  pageWidth: number,
): number {
  if (pageWidth <= 0) return 0;
  let last = -1;
  for (const fragment of fragments) {
    const at = Math.round((fragment.left - flowLeft) / pageWidth);
    if (at > last) last = at;
  }
  return last + 1;
}

export function PagedText({
  children,
  linesPerPage = 4,
  anchor = "inline",
  fill = false,
}: {
  children: ReactNode;
  /** The page size (the person's ruling: 4; the setting will carry 3/4/5). */
  linesPerPage?: number;
  /**
   * STORY 25-12 (the person's ruling on the window's resize): a FILL page
   * takes its box's height — "the big point of a resize would be to get more
   * lines in view" — so a taller window shows more lines per page and the
   * four-line rule stays the token's.
   */
  fill?: boolean;
  /**
   * STORY 25-4: where the cue lives. "inline" is the flow's own foot (the
   * pane's case); "card" anchors it to the nearest positioned ancestor — the
   * CARD — below its edge, outside every clip, exactly like the name pill
   * sits above. The person: the chip must be reachable without expanding.
   */
  anchor?: "inline" | "card";
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  const measurePages = () => {
    const flow = flowRef.current;
    const measure = measureRef.current;
    if (flow === null || measure === null) return;
    const pageHeight = flow.clientHeight;
    if (pageHeight === 0) return;
    // STORY 25-20 (the person: "I don't see any text anymore") — ONE COLUMN IS
    // ONE PAGE: the words break where the pages break only when every column is
    // exactly the page box wide. A column width takes no percentage (a stated
    // one is dropped whole and no pages form — the words then overflow the one
    // page box and every flip slides into empty space), so the box writes its
    // own measured width here. The hidden copy wears the SAME width: wrapped
    // wider it would report fewer pages than the columns make, and the last
    // page could never be reached.
    const pageWidth = flow.clientWidth;
    if (pageWidth > 0) {
      flow.style.columnWidth = pageWidth + "px";
      measure.style.width = pageWidth + "px";
    }
    // STORY 25-20 (the person: "fix any spacing issues") — A SHORT PAGE HUGS
    // ITS CONTENT: the box is the page's height only when the words need it,
    // so a one-sentence claim never wears three empty lines (which pushed the
    // card's next chip out of sight).
    // STORY 25-21 (the person: "the thread's area is completely empty") — the
    // words' TRUE end, never below it: a box can end past its words (a trailing
    // margin, a blank line, a cell that paints nothing), and a measurement that
    // comes back short must never hug the page box away from the words it
    // holds (the hug then clipped them all and the face read empty). The
    // boxes' own end stays the fallback for a mount with no layout to read.
    const fragments = wordFragments(flow);
    // (A mount with no layout to read — the tests' stand-in — reads as an
    // empty page coordinate and the boxes' own measure carries the total.)
    const flowBox =
      typeof flow.getBoundingClientRect === "function"
        ? flow.getBoundingClientRect()
        : { left: 0, top: 0 };
    const kids = measure.children;
    const lastKid =
      kids.length > 0 ? (kids[kids.length - 1] as HTMLElement) : null;
    const boxesEnd =
      lastKid !== null && typeof lastKid.offsetTop === "number"
        ? lastKid.offsetTop + lastKid.offsetHeight
        : measure.scrollHeight;
    let content = boxesEnd;
    for (const fragment of fragments) {
      const end = fragment.bottom - flowBox.top;
      if (end > content) content = end;
    }
    if (content > 0 && content < pageHeight) {
      flow.style.height = content + "px";
    } else {
      flow.style.height = "";
    }
    // (The run's counting words are banned from surface code — so this is a
    // total, never a count.) THE WORDS' OWN PAGES: the last column the words
    // reach — a tail that paints nothing never buys a page.
    const wordsPages = wordsPageTotal(fragments, flowBox.left, pageWidth);
    const total = Math.max(
      1,
      wordsPages > 0 ? wordsPages : Math.ceil(boxesEnd / pageHeight),
    );
    setPages(total);
    setPage((at) => Math.min(at, total - 1));
  };
  useEffect(() => {
    measurePages();
    // STORY 25-12 (the person's ruling on the window's resize): a FILL page
    // re-counts when its box changes — the corner drag grows the page in
    // view. A tiny guard on the unmount.
    // STORY 25-21: the BOX is the seam, not the flow. The flow's own size
    // moves when a short page hugs its content — re-measuring on that reads
    // the hug as the page and unhugs it, then the page hugs again, forever.
    // The box only moves when the page's space really changed (the window's
    // corner drag, the card opening, the first layout), so the total is
    // always re-counted and is never left at its starting one.
    const box = boxRef.current;
    if (box === null || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => measurePages());
    watch.observe(box);
    return () => watch.disconnect();
  }, [children, fill]);

  return (
    <div className="paged-box" ref={boxRef}>
      <div
        className={fill ? "paged-flow paged-fill" : "paged-flow"}
        ref={flowRef}
        style={{
          ["--page-lines" as string]: linesPerPage,
          ["--page-at" as string]: Math.min(page, pages - 1),
        }}
      >
        {/* STORY 25-3 (ADR-0046 decision 4) — THE SILENT INK: the arriving
            page's words appear as if laid down, then settle at once. A SIMPLE
            appear (the person: "a simple appear animation that isn't
            distracting") — one-shot per page change (the key remounts the
            wrapper), completely still afterwards. The pen scratch is the
            person's deferred want. */}
        <div className="ink-settle" key={page}>
          {children}
        </div>
      </div>
      {/* The same content, unflowed and hidden: full height over one page's
          height is the page total. */}
      <div className="paged-measure" ref={measureRef} aria-hidden="true">
        {children}
      </div>
      {pages > 1 && (
        <button
          type="button"
          className="paged-cue verb-key"
          data-cue-anchor={anchor}
          aria-label={"page " + (page + 1) + " of " + pages + ", next page"}
          onClick={() => setPage((at) => (at + 1) % pages)}
        >
          <span className="paged-cue-text">
            {page + 1} / {pages} &#9660;
          </span>
        </button>
      )}
    </div>
  );
}
