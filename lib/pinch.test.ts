import { test } from "node:test";
import assert from "node:assert/strict";
import { detectPinch, type Point } from "./pinch.ts";

// palm size 1; each fingertip sits `gaps[i]` away from the thumb tip
function hand(gaps: number[], scale = 1): Point[] {
  const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  p[9] = { x: 0, y: scale, z: 0 };
  [8, 12, 16, 20].forEach((tip, i) => (p[tip] = { x: gaps[i] * scale, y: 0, z: 0 }));
  return p;
}

test("open hand is nothing", () => assert.equal(detectPinch(hand([1, 1, 1, 1]), null), null));
test("closest finger wins", () => assert.equal(detectPinch(hand([0.25, 0.1, 1, 1]), null), 1));
test("same result at any distance from camera", () =>
  assert.equal(detectPinch(hand([1, 1, 1, 0.1], 0.05), null), 3));
test("hysteresis holds, then releases", () => {
  assert.equal(detectPinch(hand([0.4, 1, 1, 1]), null), null);
  assert.equal(detectPinch(hand([0.4, 1, 1, 1]), 0), 0);
  assert.equal(detectPinch(hand([0.5, 1, 1, 1]), 0), null);
});
test("held lane does not jump to another finger", () =>
  assert.equal(detectPinch(hand([0.4, 0.1, 1, 1]), 0), 0));
