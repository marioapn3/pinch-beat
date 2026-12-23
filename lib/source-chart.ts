// Import authored musical timestamps. Conversion to four playable lanes happens in buildChart.
import type { Candidate } from "./chart.ts";

export type SourceChart = { version: 1; source: string; bpm: number; candidates: Candidate[] };
type Tempo = { tick: number; bpm: number };
type TickNote = { tick: number; end: number; pitch: number };

function tickClock(resolution: number, changes: Tempo[]) {
  if (!(resolution > 0)) throw new Error("Invalid tick resolution");
  const ordered = [{ tick: 0, bpm: 120 }, ...changes].sort((a, b) => a.tick - b.tick);
  const points: (Tempo & { time: number })[] = [];
  for (const change of ordered) {
    if (!(change.bpm > 0)) throw new Error("Invalid tempo");
    const prev = points.at(-1);
    const time = prev ? prev.time + (change.tick - prev.tick) * 60 / prev.bpm / resolution : 0;
    points.push({ ...change, time });
  }
  const seconds = (tick: number) => {
    let lo = 0, hi = points.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (points[mid].tick <= tick) lo = mid;
      else hi = mid;
    }
    const p = points[lo];
    return p.time + (tick - p.tick) * 60 / p.bpm / resolution;
  };
  return { seconds, bpm: changes[0]?.bpm ?? 120 };
}

function finish(source: string, bpm: number, notes: Candidate[]): SourceChart {
  // A chord becomes a single musical moment: one hand cannot pinch several fingers at once.
  const byTime = new Map<number, Candidate>();
  for (const note of notes.sort((a, b) => a.time - b.time || b.pitch - a.pitch)) {
    if (!Number.isFinite(note.time) || !Number.isFinite(note.dur) || note.time < 0 || note.dur < 0) continue;
    const key = Math.round(note.time * 1000000);
    const prev = byTime.get(key);
    if (prev) { prev.dur = Math.max(prev.dur, note.dur); prev.strength++; }
    else byTime.set(key, { ...note });
  }
  const candidates = [...byTime.values()];
  if (!candidates.length) throw new Error(`No playable events in ${source}`);
  return { version: 1, source, bpm, candidates };
}

function fromTicks(source: string, resolution: number, tempos: Tempo[], notes: TickNote[], offset: number) {
  const clock = tickClock(resolution, tempos);
  return finish(source, clock.bpm, notes.map((n) => ({
    time: clock.seconds(n.tick) + offset,
    dur: Math.max(0, clock.seconds(n.end) - clock.seconds(n.tick)),
    pitch: n.pitch,
    strength: 1 + (n.tick % resolution === 0 ? 3 : n.tick % (resolution / 2) === 0 ? 2 : 0),
  })));
}

export function parseChart(text: string, delayMs = 0): SourceChart {
  const sections = new Map([...text.matchAll(/\[([^\]]+)\]\s*\{([^}]*)\}/g)].map((m) => [m[1], m[2]]));
  const song = sections.get("Song") ?? "";
  const resolution = Number(/Resolution\s*=\s*(\d+)/.exec(song)?.[1] ?? 192);
  // .chart Offset describes the audio start; song.ini delay overrides it when nonzero.
  const offset = delayMs ? delayMs / 1000 : -Number(/Offset\s*=\s*([\d.+-]+)/.exec(song)?.[1] ?? 0);
  const tempos = [...(sections.get("SyncTrack") ?? "").matchAll(/(\d+)\s*=\s*B\s+(\d+)/g)]
    .map((m) => ({ tick: +m[1], bpm: +m[2] / 1000 }));
  for (const level of ["Expert", "Hard", "Medium", "Easy"]) {
    const notes = [...(sections.get(`${level}Single`) ?? "").matchAll(/(\d+)\s*=\s*N\s+(\d+)\s+(\d+)/g)]
      .filter((m) => +m[2] <= 4 || +m[2] === 7)
      .map((m) => ({ tick: +m[1], end: +m[1] + +m[3], pitch: +m[2] === 7 ? 0 : +m[2] }));
    if (notes.length) return fromTicks(`.chart ${level}Single`, resolution, tempos, notes, offset);
  }
  throw new Error("Missing guitar chart");
}

export function parseMidi(bytes: Uint8Array, delayMs = 0): SourceChart {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const tag = (p: number) => decoder.decode(bytes.subarray(p, p + 4));
  if (tag(0) !== "MThd" || bytes.length < 14) throw new Error("Invalid MIDI header");
  const format = view.getUint16(8), resolution = view.getUint16(12);
  if (format > 1 || resolution & 0x8000) throw new Error("Unsupported MIDI timing");
  const tempos: Tempo[] = [];
  const tracks: { name: string; notes: TickNote[] }[] = [];
  let p = 8 + view.getUint32(4);
  for (let track = 0; track < view.getUint16(10); track++) {
    if (tag(p) !== "MTrk") throw new Error("Missing MIDI track");
    const end = p + 8 + view.getUint32(p + 4);
    if (end > bytes.length) throw new Error("Truncated MIDI track");
    p += 8;
    const byte = () => { if (p >= end) throw new Error("Truncated MIDI event"); return bytes[p++]; };
    const vlq = () => {
      let value = 0;
      for (let i = 0; i < 4; i++) { const b = byte(); value = value * 128 + (b & 127); if (b < 128) return value; }
      throw new Error("Invalid MIDI delta");
    };
    let tick = 0, running = 0, name = "";
    const active = new Map<number, { tick: number; pitch: number }>();
    const notes: TickNote[] = [];
    while (p < end) {
      tick += vlq();
      let status = bytes[p];
      if (status >= 128) { p++; if (status < 240) running = status; }
      else { if (!running) throw new Error("Invalid MIDI running status"); status = running; }
      if (status === 255) {
        const type = byte(), length = vlq();
        if (p + length > end) throw new Error("Truncated MIDI metadata");
        if (type === 3) name = decoder.decode(bytes.subarray(p, p + length));
        if (type === 81 && length === 3) {
          const micros = bytes[p] * 65536 + bytes[p + 1] * 256 + bytes[p + 2];
          tempos.push({ tick, bpm: 60000000 / micros });
        }
        p += length;
        running = 0;
      } else if (status === 240 || status === 247) {
        const length = vlq(); p += length; running = 0;
        if (p > end) throw new Error("Truncated MIDI SysEx");
      } else if (status < 240) {
        const type = status >> 4, pitch = byte();
        const velocity = type === 12 || type === 13 ? 0 : byte();
        const key = (status & 15) * 128 + pitch;
        if (type === 9 && velocity > 0) active.set(key, { tick, pitch });
        else if (type === 8 || type === 9) {
          const start = active.get(key);
          if (start) { notes.push({ ...start, end: tick }); active.delete(key); }
        }
      } else throw new Error("Unsupported MIDI event");
    }
    for (const n of active.values()) notes.push({ ...n, end: tick });
    tracks.push({ name, notes });
  }
  tempos.sort((a, b) => a.tick - b.tick);
  const guitar = tracks.find((t) => /^(PART GUITAR|T1 GEMS)$/i.test(t.name.trim()));
  if (!guitar) throw new Error("Missing PART GUITAR in MIDI");
  for (const base of [96, 84, 72, 60]) {
    const notes = guitar.notes.filter((n) => n.pitch >= base - 1 && n.pitch <= base + 4)
      .map((n) => ({ ...n, pitch: Math.max(0, n.pitch - base) }));
    if (notes.length) return fromTicks(`MIDI ${guitar.name} ${base}`, resolution, tempos, notes, delayMs / 1000);
  }
  throw new Error("Missing MIDI guitar notes");
}

export function parseOsu(text: string): SourceChart {
  const sections = new Map([...text.matchAll(/^\[([^\]]+)\]\s*\r?\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gm)].map((m) => [m[1], m[2]]));
  const timing = (sections.get("TimingPoints") ?? "").trim().split(/\r?\n/).filter(Boolean)
    .map((line) => line.split(",").map(Number)).sort((a, b) => a[0] - b[0]);
  const multiplier = Number(/^SliderMultiplier\s*:\s*(.+)$/m.exec(text)?.[1] ?? 1.4);
  const mode = Number(/^Mode\s*:\s*(\d+)/m.exec(text)?.[1] ?? 0);
  const notes: Candidate[] = [];
  for (const line of (sections.get("HitObjects") ?? "").trim().split(/\r?\n/).filter(Boolean)) {
    const f = line.split(","), time = +f[2], type = +f[3];
    if (type & 8) continue; // spinners have no discrete rhythmic hit to copy
    let beatLength = 500, sv = 1, beatStart = 0;
    for (const t of timing) {
      if (t[0] > time) break;
      if (t[1] > 0) { beatLength = t[1]; beatStart = t[0]; sv = 1; }
      else if (t[1] < 0) sv = Math.min(10, Math.max(0.1, -100 / t[1]));
    }
    let duration = 0;
    if (type & 128) duration = (+f[5].split(":")[0] - time) / 1000;
    else if (type & 2) duration = +f[7] * +f[6] * beatLength / (100 * multiplier * sv) / 1000;
    const beat = (time - beatStart) / beatLength;
    const onBeat = Math.abs(beat - Math.round(beat)) < 0.03;
    notes.push({ time: time / 1000, dur: Math.max(0, duration), pitch: mode === 1 ? (+f[4] & 10 ? 3 : 0) : Math.floor(+f[0] / 128), strength: onBeat ? 4 : 1 });
  }
  const bpm = 60000 / (timing.find((t) => t[1] > 0)?.[1] ?? 500);
  return finish(`osu! mode ${mode}`, bpm, notes);
}
