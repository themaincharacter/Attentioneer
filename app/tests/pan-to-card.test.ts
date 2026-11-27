import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expandedCenter } from "../src/canvas/GroundLayer";

const LAYER = readFileSync(
  join(import.meta.dir, "../src/canvas/GroundLayer.tsx"),
  "utf8",
);
const PLANE = readFileSync(
  join(import.meta.dir, "../src/canvas/CanvasPlane.tsx"),
  "utf8",
);
const APP = readFileSync(join(import.meta.dir, "../src/App.tsx"), "utf8");
const CSS = readFileSync(
  join(import.meta.dir, "../src/canvas/canvas.css"),
  "utf8",
);

describe("the pan to the card (story 25-10)", () => {
  test("the aim is the grown card's middle (the three families share one box)", () => {
    expect(expandedCenter(0, 0)).toEqual({ x: 260, y: 210 });
    expect(expandedCenter(100, 50)).toEqual({ x: 360, y: 260 });
  });

  test("every expansion aims the camera at the card", () => {
    expect(LAYER).toContain("onCenter?.(expandedCenter(reference.x, reference.y));");
    expect(LAYER).toContain("onCenter?.(expandedCenter(ask.x, ask.y));");
    expect(LAYER).toContain("onCenter?.(expandedCenter(session.x, session.y));");
    // The seam is the camera's own centering intent, never a transform here.
    expect(APP).toContain("intents.centerOn(");
    expect(APP).toContain("window.innerWidth / 2");
  });

  test("the wheel is direct and its step is RELATIVE (story 25-22)", () => {
    // The person: "laggy... especially zooming in from far out like 20%" —
    // the glide behind the wheel WAS the lag (gone: the map tracks every
    // tick directly), and the step is a ratio now (the same visual step at
    // every zoom; an absolute step is a 7% jump at 20% — coarse exactly where
    // it hurt most). The settle still lands on d3's exact transform.
    expect(PLANE).toContain("const ratio = 1.015;");
    expect(PLANE).not.toContain("requestAnimationFrame(tick)");
    // The step keeps the pointer's own world point under the pointer.
    expect(PLANE).toContain("const wx = (mx - t.x) / t.k;");
    expect(PLANE).toContain("target = { x: mx - k * wx, y: my - k * wy, zoom: k }");
    // The wheel paints its target the same frame (no glide in between).
    expect(PLANE).toContain("shownRef.current = target;");
    expect(PLANE).toContain("paint(target);");
  });

  test("the pills defer and snap at settle; the keys wait for 40% (story 25-24)", () => {
    // The person took the measured trade-off: the shared scale lands ONCE at
    // the settle (mid-gesture the pills scale with the map on their own
    // composited layers), and below 40% the card's buttons step aside.
    expect(PLANE).toContain("const paintSharedScale = (): void => {");
    expect(PLANE).toContain("paintSharedScale();");
    expect(PLANE).toContain('el.classList.toggle("keys-hidden", cam.zoom < 0.4)');
    // The frame's per-tick writes are transform + chip only.
    expect(CSS).toContain(".plane.keys-hidden .ground-actions");
    expect(CSS).toContain(".plane.keys-hidden .ground-link-handle");
  });

  test("a programmatic move glides, and reduced motion takes the instant seat", () => {
    // The glide is the inner layer's one class — the wheel's per-frame paints
    // never wear it, so zooming is untouched.
    expect(PLANE).toContain('inner.classList.add("camera-gliding")');
    expect(PLANE).toContain("prefers-reduced-motion: reduce");
    // A real gesture's settle never re-enters the move (the guard stays).
    expect(PLANE).toContain("current.x !== camera.x");
  });
});
