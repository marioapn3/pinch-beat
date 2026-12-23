import { test } from "node:test";
import assert from "node:assert/strict";
import { record, loadProgress, type Outcome } from "./store.ts";

const memory = new Map<string, string>();
globalThis.localStorage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) } as Storage;

const run: Outcome = { song: "a", title: "A", difficulty: "Hard", score: 1000, rank: "A", accuracy: 0.9, combo: 60, misses: 2, failed: false, seconds: 70 };

test("keeps the best of each value and unlocks achievements once", () => {
  assert.deepEqual(record(run).unlocked.map((a) => a.id), ["first", "combo50"]);
  const second = record({ ...run, score: 500, rank: "S" });
  assert.equal(second.previous?.score, 1000);
  assert.deepEqual(second.unlocked.map((a) => a.id), ["s"]);
  assert.deepEqual(loadProgress().best["a:Hard"], { score: 1000, accuracy: 0.9, combo: 60, rank: "S" });
});
test("a failed run counts as played but sets no record", () => {
  record({ ...run, song: "b", failed: true, rank: "F" });
  assert.equal(loadProgress().best["b:Hard"], undefined);
  assert.equal(loadProgress().plays, 3);
});
