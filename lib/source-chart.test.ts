import { test } from "node:test";
import assert from "node:assert/strict";
import { parseChart, parseMidi, parseOsu } from "./source-chart.ts";
import { buildChart, LEVELS } from "./chart.ts";

test("chart tempo changes and sustains integrate across BPM boundaries", () => {
  const parsed = parseChart(`[Song]
{ Resolution = 192 }
[SyncTrack]
{ 0 = B 120000
  192 = B 60000 }
[ExpertSingle]
{ 96 = N 0 288
  192 = N 4 0
  192 = N 1 0
  192 = N 5 0
  192 = N 6 0
  384 = N 7 0 }`, 100);
  assert.deepEqual(parsed.candidates.map((c) => +c.time.toFixed(6)), [0.35, 0.6, 1.6]);
  assert.equal(parsed.candidates[0].dur, 1.25);
  assert.equal(parsed.candidates[1].pitch, 4);
});

const vlq = (value: number) => {
  const out = [value & 127];
  while ((value >>>= 7)) out.unshift((value & 127) | 128);
  return out;
};
const u32 = (n: number) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const ascii = (s: string) => [...new TextEncoder().encode(s)];
const chunk = (name: string, data: number[]) => [...ascii(name), ...u32(data.length), ...data];

test("MIDI guitar running status, tempo changes and note-offs preserve audio time", () => {
  const tempo = [0, 255, 81, 3, 7, 161, 32, ...vlq(480), 255, 81, 3, 15, 66, 64, 0, 255, 47, 0];
  const guitar = [0, 255, 3, 11, ...ascii("PART GUITAR"),
    ...vlq(240), 144, 96, 100,
    ...vlq(240), 97, 100, // running note-on at the tempo change
    ...vlq(480), 128, 96, 0, 0, 97, 0, 0, 255, 47, 0];
  const bytes = Uint8Array.from([...chunk("MThd", [0, 1, 0, 2, 1, 224]), ...chunk("MTrk", tempo), ...chunk("MTrk", guitar)]);
  const parsed = parseMidi(bytes, 100);
  assert.deepEqual(parsed.candidates.map((c) => c.time), [0.35, 0.6]);
  assert.deepEqual(parsed.candidates.map((c) => c.dur), [1.25, 1]);
  assert.throws(() => parseMidi(bytes.subarray(0, bytes.length - 2)), /Truncated/);
});

test("osu objects use absolute audio timestamps, not lead-in or preview offsets", () => {
  const parsed = parseOsu(`osu file format v14
[General]
AudioLeadIn:2000
PreviewTime:50000
Mode:0
[Difficulty]
SliderMultiplier:1.4
[TimingPoints]
0,500,4,1,0,100,1,0
1000,-50,4,1,0,100,0,0
[HitObjects]
128,128,500,1,0,0:0:0:0:
256,128,1000,2,0,B|300:128,2,280
256,128,2000,8,0,3000
384,128,3500,128,0,4500:0:0:0:0:
`);
  assert.deepEqual(parsed.candidates.map((c) => c.time), [0.5, 1, 3.5]);
  assert.equal(parsed.candidates[1].dur, 1);
  assert.equal(parsed.candidates[2].dur, 1);
  assert.equal(parsed.bpm, 120);
});

test("difficulty reduction never invents or snaps authored note starts", () => {
  const events = Array.from({ length: 300 }, (_, i) => ({ time: 2.123 + i * 0.117, strength: i % 4 + 1, pitch: i % 5, dur: 0 }));
  const starts = new Set(events.map((c) => c.time));
  for (const level of LEVELS) {
    const notes = buildChart(events, level);
    assert.ok(notes.length);
    assert.ok(notes.every((n) => starts.has(n.time)), level);
  }
});
