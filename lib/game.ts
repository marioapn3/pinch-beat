import { DIFFICULTIES, type Difficulty, type Note } from "./chart.ts";

export type Judge = "PERFECT" | "GREAT" | "GOOD" | "MISS";
export type Rank = "S+" | "S" | "A" | "B" | "C" | "D" | "F";
export const RANKS: Rank[] = ["F", "D", "C", "B", "A", "S", "S+"];

type Live = Note & { state: "wait" | "hold" | "done" };

export function newRun(chart: Note[], difficulty: Difficulty, noFail = false) {
  return {
    notes: chart.map((n): Live => ({ ...n, state: "wait" })),
    difficulty, noFail,
    score: 0, errors: [] as number[], combo: 0, maxCombo: 0, health: 100, failed: false,
    counts: { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 },
  };
}
export type Run = ReturnType<typeof newRun>;

export const multiplier = (combo: number) => 1 + Math.min(3, Math.floor(combo / 10));

export function accuracy(r: Run) {
  const { PERFECT, GREAT, GOOD, MISS } = r.counts;
  const total = PERFECT + GREAT + GOOD + MISS;
  return total ? (PERFECT + GREAT * 0.75 + GOOD * 0.45) / total : 1;
}

export function rank(r: Run): Rank {
  const a = accuracy(r);
  if (r.failed || a < 0.5) return "F";
  if (a >= 0.97 && !r.counts.MISS) return "S+";
  return a >= 0.93 ? "S" : a >= 0.85 ? "A" : a >= 0.75 ? "B" : a >= 0.65 ? "C" : "D";
}

function judge(r: Run, j: Judge) {
  r.counts[j]++;
  if (j === "MISS") {
    r.combo = 0;
    r.health = Math.max(0, r.health - DIFFICULTIES[r.difficulty].damage);
    if (!r.health && !r.noFail) r.failed = true;
    return;
  }
  r.maxCombo = Math.max(r.maxCombo, ++r.combo);
  r.health = Math.min(100, r.health + { PERFECT: 2, GREAT: 1.2, GOOD: 0.4 }[j]);
  r.score += { PERFECT: 300, GREAT: 200, GOOD: 100 }[j] * multiplier(r.combo);
}

/** A pinch on `lane` at song time `t`. A stray pinch costs nothing. */
export function press(r: Run, lane: number, t: number): Judge | null {
  const [perfect, great, good] = DIFFICULTIES[r.difficulty].windows;
  // Wide windows can overlap in fast charts: award the closest pending note.
  let note: Live | undefined;
  let closest = Infinity;
  for (const n of r.notes) {
    const offset = Math.abs(n.time - t);
    if (n.state === "wait" && n.lane === lane && offset <= good && offset < closest) {
      note = n;
      closest = offset;
    }
  }
  if (!note) return null;
  const off = Math.abs(note.time - t);
  const j = off <= perfect ? "PERFECT" : off <= great ? "GREAT" : "GOOD";
  note.state = note.dur ? "hold" : "done";
  r.errors.push(t - note.time); // negative = early
  judge(r, j);
  return j;
}

/** Letting go of a hold early breaks the combo; the last 0.2s is forgiven. */
export function release(r: Run, lane: number, t: number) {
  const note = r.notes.find((n) => n.state === "hold" && n.lane === lane);
  if (!note) return;
  note.state = "done";
  if (t < note.time + note.dur - 0.2) r.combo = 0;
  else r.score += 150 * multiplier(r.combo);
}

/** Expires passed notes and pays finished holds. Returns lanes missed this call. */
export function update(r: Run, t: number): number[] {
  const good = DIFFICULTIES[r.difficulty].windows[2];
  const missed: number[] = [];
  for (const n of r.notes) {
    if (n.state === "hold" && t >= n.time + n.dur) {
      n.state = "done";
      r.score += 150 * multiplier(r.combo);
    } else if (n.state === "wait" && t - n.time > good) {
      n.state = "done";
      judge(r, "MISS");
      missed.push(n.lane);
    }
  }
  return missed;
}
