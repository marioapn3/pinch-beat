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
test("a closed pinch does not jump to a neighbouring finger", () =>
  assert.equal(detectPinch(hand([0.25, 0.1, 1, 1]), 0), 0));

test("middle finger accepts a slightly wider pinch at any hand scale", () => {
  for (const scale of [0.05, 1, 3]) {
    assert.equal(detectPinch(hand([1, 0.37, 1, 1], scale), null), 1);
    assert.equal(detectPinch(hand([1, 0.5, 1, 1], scale), 1), 1);
    assert.equal(detectPinch(hand([1, 0.6, 1, 1], scale), 1), null);
  }
});

test("other fingers keep their original activation and release thresholds", () => {
  for (const finger of [0, 2, 3]) {
    const gaps = [1, 1, 1, 1];
    gaps[finger] = 0.37;
    assert.equal(detectPinch(hand(gaps), null), null);
    assert.equal(detectPinch(hand(gaps), finger), finger);
    gaps[finger] = 0.5;
    assert.equal(detectPinch(hand(gaps), finger), null);
  }
});

test("an ineligible neighbour does not hide a valid middle pinch", () => {
  assert.equal(detectPinch(hand([0.34, 0.37, 1, 1]), null), 1);
});

test("middle pinch still follows the sensitivity setting", () => {
  assert.equal(detectPinch(hand([1, 0.37, 1, 1]), null, 0.8), null);
  assert.equal(detectPinch(hand([1, 0.46, 1, 1]), null, 1.2), 1);
});

test("an opening finger can hand over directly to a clear middle pinch", () => {
  for (const held of [0, 2, 3]) {
    const gaps = [1, 0.1, 1, 1];
    gaps[held] = 0.4;
    assert.equal(detectPinch(hand(gaps), held), 1);
    gaps[held] = 0.6;
    assert.equal(detectPinch(hand(gaps), held), 1);
  }
});

test("similar finger distances do not cause a handover", () => {
  assert.equal(detectPinch(hand([0.36, 0.3, 1, 1]), 0), 0);
  assert.equal(detectPinch(hand([0.27, 0.38, 1, 1]), 1), 1);
});

test("middle pinch hands back to another finger after opening", () => {
  assert.equal(detectPinch(hand([0.1, 0.5, 1, 1]), 1), 0);
});
