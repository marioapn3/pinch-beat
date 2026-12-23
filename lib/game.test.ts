import { test } from "node:test";
import assert from "node:assert/strict";
import { newRun, press, release, update, rank, accuracy } from "./game.ts";
import { analyze, buildChart, DIFFICULTIES, LEVELS } from "./chart.ts";
import { SONGS, candidatesOf } from "./songs.ts";

const chart = [{ time: 1, lane: 0, dur: 0 }, { time: 2, lane: 1, dur: 1 }, { time: 4, lane: 2, dur: 0 }];

test("all difficulties use Easy timing judgments and miss penalty", () => {
  for (const level of LEVELS) {
    for (const [offset, expected] of [[0.16, "PERFECT"], [0.26, "GREAT"], [0.38, "GOOD"], [0.44, null]] as const) {
      for (const direction of [-1, 1]) {
        const r = newRun([chart[0]], level);
        const time = 1 + direction * offset;
        assert.equal(press(r, 0, time), expected, `${level}: offset ${direction * offset}`);
        assert.equal(press(r, 0, time), null);
      }
    }
    const missed = newRun([chart[0]], level);
    assert.deepEqual(update(missed, 1.41), []);
    assert.deepEqual(update(missed, 1.43), [0]);
    assert.equal(missed.health, 95);
  }
});
test("overlapping windows judge the closest note in a fast chart", () => {
  for (const level of LEVELS) {
    const run = newRun([{ time: 1, lane: 0, dur: 0 }, { time: 1.32, lane: 0, dur: 0 }], level);
    assert.equal(press(run, 0, 1.3), "PERFECT");
    assert.equal(run.notes[0].state, "wait");
    assert.equal(run.notes[1].state, "done");
  }
});
test("holding pays, early release breaks combo", () => {
  const full = newRun(chart, "Normal", true);
  press(full, 1, 2);
  update(full, 3);
  assert.equal(full.score, 450);
  const early = newRun(chart, "Normal", true);
  press(early, 1, 2);
  release(early, 1, 2.3);
  assert.deepEqual([early.score, early.combo], [300, 0]);
});
test("misses drain health and can fail, unless practising", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ time: i, lane: 0, dur: 0 }));
  const r = newRun(many, "Expert");
  update(r, 100);
  assert.deepEqual([r.failed, rank(r), accuracy(r)], [true, "F", 0]);
  const practice = newRun(many, "Expert", true);
  update(practice, 100);
  assert.equal(practice.failed, false);
});
test("a clean run ranks S+", () => {
  const r = newRun(chart, "Easy");
  press(r, 0, 1);
  press(r, 1, 2);
  update(r, 3);
  press(r, 2, 4);
  assert.equal(rank(r), "S+");
});
test("every built-in beatmap is physically playable and gets denser", () => {
  for (const song of SONGS) {
    let previous = 0;
    for (const level of LEVELS) {
      const notes = buildChart(candidatesOf(song.track), level);
      const d = DIFFICULTIES[level];
      notes.forEach((n, i) => {
        assert.ok(n.lane >= 0 && n.lane <= 3);
        const p = notes[i - 1];
        if (!p) return;
        assert.ok(n.time - (p.time + p.dur) >= d.gap - 0.002, `${song.id} ${level} too close at ${n.time}`);
        if (n.lane === p.lane) assert.ok(n.time - p.time >= d.sameGap - 0.002);
      });
      assert.ok(notes.length > previous, `${song.id} ${level}: ${notes.length} <= ${previous}`);
      previous = notes.length;
    }
  }
});
test("imported audio: clicks become notes at the right time and tempo", () => {
  const rate = 22050;
  const pcm = new Float32Array(rate * 9);
  for (let s = 1; s <= 16; s++) for (let j = 0; j < 800; j++) pcm[Math.round(s * 0.5 * rate) + j] = j % 2 ? 0.8 : -0.8;
  const { candidates, bpm } = analyze(pcm, rate);
  assert.equal(candidates.length, 16);
  assert.ok(Math.abs(candidates[0].time - 0.5) < 0.05);
  assert.ok(Math.abs(bpm - 120) <= 3, `bpm ${bpm}`);
});
