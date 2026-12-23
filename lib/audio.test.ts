import { test } from "node:test";
import assert from "node:assert/strict";
import { audio } from "./audio.ts";
import { AUTHORED_CHARTS } from "./authored-charts.ts";

test("authored songs load their chart without running onset analysis; chart errors are visible", async () => {
  const originalFetch = globalThis.fetch;
  const originalContext = audio.ctx;
  const buffer = { duration: 20 } as AudioBuffer;
  audio.ctx = { decodeAudioData: async () => buffer } as unknown as AudioContext;
  const candidates = [{ time: 2.123, pitch: 3, strength: 4, dur: 0 }];
  const requests: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requests.push(url);
    if (url === "/test-audio.mp3") return new Response(new Uint8Array([0]));
    if (url === AUTHORED_CHARTS["a7x-afterlife"].url)
      return Response.json({ version: 1, source: "fixture", bpm: 120, candidates });
    return new Response("Missing", { status: 404 });
  };
  const song = { id: "a7x-afterlife", title: "Afterlife", artist: "A7X", genre: "Metal", art: "", url: "/test-audio.mp3" };
  try {
    const loaded = await audio.load(song);
    assert.deepEqual(loaded.candidates, candidates);
    assert.equal(loaded.buffer, buffer);
    assert.equal(loaded.chartSource, "fixture");
    assert.ok(requests.includes(AUTHORED_CHARTS[song.id].url));
    await assert.rejects(audio.load({ ...song, id: "a7x-bat-country" }), /Chart Afterlife: HTTP 404/);
  } finally {
    globalThis.fetch = originalFetch;
    audio.ctx = originalContext;
  }
});
