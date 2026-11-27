import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { mountPagedText } from "./paged-harness";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PAGED = readFileSync(
  join(import.meta.dir, "../src/reading/PagedText.tsx"),
  "utf8",
);
const CSS = readFileSync(
  join(import.meta.dir, "../src/canvas/canvas.css"),
  "utf8",
);

const LONG =
  "line 1\nline 2\nline 3\nline 4\nline 5\nline 6\nline 7\nline 8\nline 9\nline 10";

describe("the paging is a viewport (story 25-21)", () => {
  test("the flow slides one page-height per flip — a scroll that shows its position", () => {
    const mount = mountPagedText(
      createElement("div", { className: "ground-reading" }, LONG),
      3,
    );
    expect(mount.cue).toContain("1 / 4");
    mount.flip();
    expect(mount.html).toContain("translateY(-100%)");
    mount.flip();
    expect(mount.html).toContain("translateY(-200%)");
    // The words themselves are never rewritten or re-laid-out.
    expect(mount.html).toContain("line 10");
  });

  test("the page total counts the WORDS' true end — an empty tail buys no page", () => {
    // The words' painted end is the total's numerator (a trailing margin or an
    // unpainted cell must not buy a whole empty page — the person's gif).
    expect(PAGED).toContain("paintedWordsEnd");
    expect(PAGED).toContain("wordsEnd > 0 ? wordsEnd : flow.scrollHeight");
    // The hug floors at the words: it can never clip its own text away.
    expect(PAGED).toContain('view.style.height = hugged ? content + "px" : ""');
    // And the hidden copy is GONE: the flow's own words are the measure
    // (the old copy re-laid-out the content and swallowed sections).
    expect(PAGED).not.toContain("paged-measure");
    expect(CSS).not.toContain(".paged-measure");
  });

  test("the content keeps its own shape: no columns, no re-layout", () => {
    // The person: "What it was meant to be was an alternative to scroll" — the
    // words flow in their own shape and the window only decides how much is
    // visible. (The earlier column boxes re-laid-out the content and could
    // swallow whole sections: the distilled card's unknowns went that way.)
    expect(CSS).not.toContain("column-width");
    expect(CSS).not.toContain("column-fill");
    expect(PAGED).not.toContain("columnWidth");
    expect(CSS).toContain(".paged-view {");
    expect(CSS).toContain("overflow: hidden;");
  });

  test("the box's own size is the observed seam (the resize always recovers)", () => {
    expect(PAGED).toContain("watch.observe(box)");
    expect(PAGED).toContain("box instanceof Element");
  });
});
