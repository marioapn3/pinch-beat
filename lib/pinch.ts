export type Point = { x: number; y: number; z: number };

// thumb tip is 4; these are the index, middle, ring, pinky tips
const TIPS = [8, 12, 16, 20];
// fractions of palm size; OFF > ON so a borderline pinch does not flicker
export const PINCH_ON = 0.3;
export const PINCH_OFF = 0.45;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Lane (0-3) being pinched, or null. `held` is the previous result. */
export function detectPinch(hand: Point[], held: number | null, sensitivity = 1): number | null {
  const palm = dist(hand[0], hand[9]);
  if (!palm) return null;
  const gaps = TIPS.map((tip) => dist(hand[4], hand[tip]) / palm);
  if (held !== null) return gaps[held] < PINCH_OFF * sensitivity ? held : null;
  const lane = gaps.indexOf(Math.min(...gaps));
  return gaps[lane] < PINCH_ON * sensitivity ? lane : null;
}
