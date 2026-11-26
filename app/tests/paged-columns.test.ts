import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { mountPagedText } from "./paged-harness";
import { wordsPageTotal } from "../src/reading/PagedText";

const CSS = readFileSync(
  join(import.meta.dir, "../src/canvas/canvas.css"),
  "utf8",
);
const PAGED = readFileSync(
  join(import.meta.dir, "../src/reading/PagedText.tsx"),
  "utf8",
);

const WORDS = [
  "the first line of the stored words",
  "the second line of the stored words",
  "the third line of the stored words",
  "the fourth line of the stored words",
  "the fifth line of the stored words",
  "the sixth line of the stored words",
].join("\n");

/**
 * STORY 25-20 (the person: "I don't see any text anymore") — THE PAGE COLUMN.
 * The flow's pages ARE its columns, so a column must be exactly one page wide:
 * the words then break where the pages break, and the flip reaches them.
 */
describe("the page column is the page box's own width", () => {
  test("the flow writes its measured width as the column width", () => {
    // A column width takes no percentage. Written from the box's own measure,
    // every column is one page wide and the thread fragments at page edges.
    const paged = mountPagedText(
      createElement("div", { className: "ground-reading" }, WORDS),
      2,
    );
    expect(paged.flowStyle.columnWidth).toBe("240px");
  });

  test("the hidden copy wraps where the pages wrap", () => {
    // The total is ONE division — the hidden copy's height over one page. A
    // copy wrapped at any other width counts other words than the columns
    // hold, and the division would name pages that cannot be reached.
    const paged = mountPagedText(
      createElement("div", { className: "ask-card-thread" }, WORDS),
      2,
    );
    expect(paged.measureStyle.width).toBe("240px");
    // Six lines at two to a page: the division still reads three.
    expect(paged.cue).toContain("1 / 3 ▼");
  });

  test("no rule states a percentage column width", () => {
    // A stated percentage is dropped whole: no columns form, the words
    // overflow the one page box and are clipped at a page's height, and    // every flip slides the single column into empty space.
    expect(CSS).not.toContain("column-width: 100%");
    expect(PAGED).toContain("flow.style.columnWidth = pageWidth + \"px\"");
    expect(PAGED).toContain("measure.style.width = pageWidth + \"px\"");
  });
});


/**
 * STORY 25-21 (the person: "an empty last page") — THE TOTAL NAMES ONLY PAGES
 * THE WORDS REACH. The words' tail (a trailing margin, a blank line, a cell
 * that paints nothing) may buy its own column past the words' end; a division
 * over the boxes names that column and the flip lands on a page with nothing
 * on it.
 */
describe("the total counts the pages the words reach", () => {
  test("a tail that paints nothing never buys a page", () => {
    // The words fill two page columns; the third column holds only the tail.
    const fragments = [
      { left: 0, width: 100, bottom: 10 },
      { left: 240, width: 100, bottom: 10 },
    ];
    expect(wordsPageTotal(fragments, 0, 240)).toBe(2);
  });

  test("a cell pushed over a page edge still counts its page", () => {
    // A column break can push a whole cell over: the words really occupy
    // three columns even though a packed height division would say two.
    const fragments = [
      { left: 0, width: 100, bottom: 10 },
      { left: 240, width: 100, bottom: 10 },
      { left: 480, width: 100, bottom: 10 },
    ];
    expect(wordsPageTotal(fragments, 0, 240)).toBe(3);
  });

  test("no words is one empty page, never a missing one", () => {
    expect(wordsPageTotal([], 0, 240)).toBe(0);
  });

  test("the measurement watches the page box, not the hugging flow", () => {
    // A short page hugs its content: the flow's own size then changes without
    // the page's space changing, and re-measuring on that would hug and unhug
    // forever. The box only moves when the page's space really changed.
    expect(PAGED).toContain("watch.observe(box)");
  });
});
