export type Point = { x: number; y: number; z: number };

// thumb tip is 4; these are the index, middle, ring, pinky tips
const TIPS = [8, 12, 16, 20];
// fractions of palm size; OFF > ON so a borderline pinch does not flicker
export const PINCH_ON = 0.3;
export const PINCH_OFF = 0.45;
// Give the middle fingertip more room when its estimated position misses the thumb.
const ON_BY_FINGER = [PINCH_ON, 0.4, PINCH_ON, PINCH_ON];
const OFF_BY_FINGER = [PINCH_OFF, 0.55, PINCH_OFF, PINCH_OFF];
const SWITCH_MARGIN = 0.12;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Lane (0-3) being pinched, or null. `held` is the previous result. */
export function detectPinch(hand: Point[], held: number | null, sensitivity = 1): number | null {
  const palm = dist(hand[0], hand[9]);
  if (!palm) return null;
  const gaps = TIPS.map((tip) => dist(hand[4], hand[tip]) / palm);
  let lane: number | null = null;
  for (let i = 0; i < gaps.length; i++) {
    if (gaps[i] < ON_BY_FINGER[i] * sensitivity && (lane === null || gaps[i] < gaps[lane])) lane = i;
  }
  if (held !== null && gaps[held] < OFF_BY_FINGER[held] * sensitivity) {
    // Keep a closed pinch stable, but allow a clear handover as that finger opens.
    if (gaps[held] >= ON_BY_FINGER[held] * sensitivity && lane !== null && lane !== held
      && gaps[lane] + SWITCH_MARGIN * sensitivity < gaps[held]) return lane;
    return held;
  }
  return lane;
}
