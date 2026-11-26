import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { mountPagedText } from "./paged-harness";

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
