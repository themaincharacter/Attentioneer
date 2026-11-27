import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * STORY 25-21 (the person's ruling) — THE PAGED TEXT IS A VIEWPORT, NOT A
 * LAYOUT. The words flow in their OWN natural shape below a fixed window, and
 * a page is one window-height of that flow: the flip moves the flow up and
 * down like a scroll that shows its position. The earlier column trick
 * re-laid-out the content (a column per page), which OVERWROTE the card's
 * own display — sections could be swallowed (the person: "we've lost the
 * portion in the distilled cards that mentioned unknowns") and any future
 * section would be invisible too. Nothing here touches how the content lays
 * itself out; it only decides how much of it is visible at once.
 *
 * The chip reads a POSITION — "1 / 3 ▼" — in the find pill's rule (never a
 * quality). A short page hugs its content; the page total counts the columns'
 * worth of WORDS (the painted words' true end), so a trailing margin never
 * buys an empty page. PROVISIONAL: the page size's default and the flip's
 * wording.
 */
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
   * STORY 25-12: where the cue lives. "inline" is the flow's own foot (the
   * pane's case); "card" anchors it to the nearest positioned ancestor.
   */
  anchor?: "inline" | "card";
  /**
   * STORY 25-12 (the person's ruling on the window's resize): a FILL page
   * takes its box's height — a taller window shows more lines per page.
   */
  fill?: boolean;
}) {
  const viewRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const view = viewRef.current;
    const flow = flowRef.current;
    if (view === null || flow === null) return;

    const measurePages = () => {
      const pageHeight = view.clientHeight;
      if (pageHeight === 0) return;
      // The words' true end (the painted words), never the boxes': a trailing
      // margin or an unpainted cell must not buy a whole empty page.
      const wordsEnd = paintedWordsEnd(flow);
      const content = wordsEnd > 0 ? wordsEnd : flow.scrollHeight;
      // A SHORT PAGE HUGS ITS CONTENT (story 25-20) — and never below the
      // words, so the window can never clip its own text away.
      const hugged = content > 0 && content < pageHeight;
      view.style.height = hugged ? content + "px" : "";
      const effective = hugged ? content : pageHeight;
      // (The run's counting words are banned from surface code — so this is a
      // total, never a count.)
      const total = Math.max(1, Math.ceil(content / Math.max(1, effective)));
      setPages(total);
      setPage((at) => Math.min(at, total - 1));
    };

    measurePages();
    // STORY 25-20: the box's own size is the seam (it changes only when the
    // page's space really changed), which also keeps the measurement honest
    // across a window's resize.
    const box = viewRef.current?.parentElement ?? viewRef.current;
    let watch: ResizeObserver | null = null;
    if (
      box !== null &&
      typeof ResizeObserver !== "undefined" &&
      typeof Element !== "undefined" &&
      box instanceof Element
    ) {
      watch = new ResizeObserver(() => measurePages());
      watch.observe(box);
    }
    return () => watch?.disconnect();
  }, [children, fill]);

  // The flip is a scroll position: the flow slides up one page per press.
  const shift = -page * 100;

  return (
    <div className="paged-box">
      <div
        className={fill ? "paged-view paged-fill" : "paged-view"}
        ref={viewRef}
        style={{ ["--page-lines" as string]: linesPerPage }}
      >
        <div
          className="paged-flow"
          ref={flowRef}
          style={{ transform: `translateY(${shift}%)` }}
        >
          <div className="ink-settle" key={page}>
            {children}
          </div>
        </div>
      </div>
      {/* The hidden copy is GONE: the flow's own words are the measure
          (story 25-21 — the old copy re-laid-out the content). */}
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

/**
 * The painted words' lowest edge — the words' true end. Text inside an
 * opacity-0 or hidden subtree paints nothing and never counts. Returns 0 when
 * there is no layout to read (a static render's stand-in).
 */
function paintedWordsEnd(flow: HTMLElement): number {
  try {
    if (
      typeof document === "undefined" ||
      typeof window === "undefined" ||
      typeof document.createTreeWalker !== "function" ||
      typeof document.createRange !== "function"
    ) {
      return 0;
    }
    const walk = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let end = 0;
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
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      const flowBox = flow.getBoundingClientRect();
      const bottom = box.bottom - flowBox.top + flow.scrollTop;
      if (bottom > end) end = bottom;
    }
    return end;
  } catch {
    return 0;
  }
}
