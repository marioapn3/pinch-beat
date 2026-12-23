// One AudioContext for music and effects. All effects and built-in songs are synthesised.
import { analyze } from "./chart.ts";
import { MENU_TRACK, compose, trackLength, type Song, type Sound, type Track } from "./songs.ts";
import type { Candidate } from "./chart.ts";
import { importedSongs, type Settings } from "./store.ts";
import { AUTHORED_CHARTS } from "./authored-charts.ts";
import type { SourceChart } from "./source-chart.ts";

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
let noiseBuffer: AudioBuffer | undefined;

type Tone = { at: number; dur: number; freq: number; to?: number; type?: OscillatorType; gain: number; attack?: number; cutoff?: number };
function tone(ctx: BaseAudioContext, out: AudioNode, t: Tone) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = t.type ?? "sine";
  osc.frequency.setValueAtTime(t.freq, t.at);
  if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, t.at + t.dur);
  amp.gain.setValueAtTime(0, t.at);
  amp.gain.linearRampToValueAtTime(t.gain, t.at + (t.attack ?? 0.005));
  amp.gain.exponentialRampToValueAtTime(0.0001, t.at + t.dur);
  let head: AudioNode = osc;
  if (t.cutoff) {
    const f = ctx.createBiquadFilter();
    f.frequency.value = t.cutoff;
    head = osc.connect(f);
  }
  head.connect(amp).connect(out);
  osc.start(t.at);
  osc.stop(t.at + t.dur + 0.02);
}

function noise(ctx: BaseAudioContext, out: AudioNode, at: number, dur: number, gain: number, highpass: number) {
  if (noiseBuffer?.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = noiseBuffer;
  f.type = "highpass";
  f.frequency.value = highpass;
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(amp).connect(out);
  src.start(at);
  src.stop(at + dur);
}

function voice(ctx: BaseAudioContext, out: AudioNode, s: Sound, wave: OscillatorType) {
  const at = s.time;
  if (s.voice === "kick") tone(ctx, out, { at, dur: 0.22, freq: 150, to: 45, gain: 0.7 });
  else if (s.voice === "snare") noise(ctx, out, at, 0.16, 0.28, 1500);
  else if (s.voice === "hat") noise(ctx, out, at, 0.04, 0.1, 7000);
  else if (s.voice === "bass") tone(ctx, out, { at, dur: s.dur, freq: hz(s.midi), type: "sawtooth", gain: 0.22, cutoff: 500 });
  else if (s.voice === "pad") tone(ctx, out, { at, dur: s.dur, freq: hz(s.midi), type: "triangle", gain: 0.05, attack: 0.2 });
  else tone(ctx, out, { at, dur: s.dur * 0.95, freq: hz(s.midi + 12), type: wave, gain: 0.13, cutoff: 3200 });
}

async function renderTrack(track: Track, seconds: number) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100);
  for (const s of compose(track)) if (s.time < seconds) voice(ctx, ctx.destination, s, track.wave);
  return ctx.startRendering();
}

export async function decodeAndAnalyze(ctx: BaseAudioContext, bytes: ArrayBuffer) {
  const buffer = await ctx.decodeAudioData(bytes);
  const step = Math.round(buffer.sampleRate / 22050);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const mono = new Float32Array(Math.floor(buffer.length / step));
  for (let i = 0; i < mono.length; i++) mono[i] = channels.reduce((sum, c) => sum + c[i * step], 0) / channels.length;
  return { buffer, ...analyze(mono, buffer.sampleRate / step) };
}

export type Loaded = { buffer: AudioBuffer; candidates?: Candidate[]; bpm?: number; chartSource?: string };
export type Music = { gain: GainNode; source: AudioBufferSourceNode };

class Audio {
  ctx!: AudioContext;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private analyser!: AnalyserNode;
  private bins = new Uint8Array(32);
  private current?: Music & { id: string };
  private cache = new Map<string, Promise<Loaded>>();
  private last: Record<string, number> = {};
  private settings?: Settings;
  private wanted = "";

  /** Browsers only allow sound after a user gesture: call this from a click. */
  unlock() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      this.master = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -8;
      this.musicBus.connect(this.analyser).connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(limiter).connect(this.ctx.destination);
      if (this.settings) this.apply(this.settings);
    }
    return this.ctx.resume();
  }

  apply(s: Settings) {
    this.settings = s;
    if (!this.ctx) return;
    this.master.gain.value = s.mute ? 0 : s.master;
    this.musicBus.gain.value = s.music;
    this.sfxBus.gain.value = s.sfx;
  }

  /** Bass energy of the music, 0..1, for visuals. */
  level() {
    if (!this.analyser) return 0;
    this.analyser.getByteFrequencyData(this.bins);
    return (this.bins[0] + this.bins[1] + this.bins[2]) / 765;
  }

  load(song: Song): Promise<Loaded> {
    let p = this.cache.get(song.id);
    if (!p) {
      p = song.track
        ? renderTrack(song.track, trackLength(song.track)).then((buffer) => ({ buffer }))
        : this.loadFile(song);
      p.catch(() => this.cache.delete(song.id));
      // decoded audio is large: keep only the last few songs
      if (this.cache.size >= 4) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(song.id, p);
    }
    return p;
  }

  private async loadFile(song: Song): Promise<Loaded> {
    let bytes: ArrayBuffer;
    if (song.url) {
      const res = await fetch(song.url);
      if (!res.ok) throw new Error(`${song.url}: HTTP ${res.status}`);
      bytes = await res.arrayBuffer();
    } else {
      const saved = (await importedSongs()).find((s) => s.id === song.id);
      if (!saved) throw new Error("Lagu impor tidak ditemukan");
      bytes = await saved.blob.arrayBuffer();
    }
    const authored = AUTHORED_CHARTS[song.id];
    if (authored) {
      const [buffer, response] = await Promise.all([this.ctx.decodeAudioData(bytes), fetch(authored.url)]);
      if (!response.ok) throw new Error(`Chart ${song.title}: HTTP ${response.status}`);
      const chart: SourceChart = await response.json();
      if (chart.version !== 1 || !chart.candidates?.length || chart.candidates.some((c) =>
        !Number.isFinite(c.time) || c.time < 0 || c.time > buffer.duration + 0.1 || !Number.isFinite(c.dur) || c.dur < 0
      )) throw new Error(`Chart ${song.title} tidak valid`);
      return { buffer, candidates: chart.candidates, bpm: chart.bpm, chartSource: chart.source };
    }
    return decodeAndAnalyze(this.ctx, bytes);
  }

  private start(buffer: AudioBuffer, when: number, offset: number, loop: boolean, rate = 1): Music {
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = rate;
    source.connect(gain).connect(this.musicBus);
    source.start(when, offset);
    return { source, gain };
  }

  private fade(m: Music, to: number, seconds: number, stop = false) {
    const g = m.gain.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + seconds);
    if (stop) m.source.stop(now + seconds + 0.05);
  }

  /** Crossfades to the menu loop (no argument) or to a song preview. */
  async play(song?: Song) {
    if (!this.ctx) return;
    const id = song?.id ?? "menu";
    if (this.wanted === id) return;
    this.wanted = id;
    const { buffer } = song ? await this.load(song) : await this.menuLoop();
    if (this.wanted !== id) return; // the player moved on while we were rendering
    const next = this.start(buffer, this.ctx.currentTime, song ? buffer.duration * 0.3 : 0, true);
    next.gain.gain.value = 0;
    this.fade(next, 0.9, 0.6);
    if (this.current) this.fade(this.current, 0, 0.6, true);
    this.current = { ...next, id };
  }

  private menu?: Promise<Loaded>;
  private menuLoop() {
    // the loop length is exactly the bar count, so it repeats seamlessly
    return (this.menu ??= renderTrack(MENU_TRACK, trackLength(MENU_TRACK) - 1.5).then((buffer) => ({ buffer })));
  }

  stopMusic(seconds = 0.4) {
    this.wanted = "";
    if (this.current) this.fade(this.current, 0, seconds, true);
    this.current = undefined;
  }

  /** Gameplay playback: starts at `offset` seconds into the song, at context time `when`. */
  playSong(buffer: AudioBuffer, when: number, offset: number, rate: number) {
    this.stopMusic(0.2);
    return this.start(buffer, when, offset, false, rate);
  }

  stopSong(m?: Music) {
    if (m) this.fade(m, 0, 0.08, true);
  }

  sfx(name: Sfx) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -1) < 0.05) return; // no stacked duplicates
    this.last[name] = now;
    const out = this.sfxBus;
    const beep = (midi: number, delay = 0, dur = 0.1, gain = 0.18, type: OscillatorType = "triangle") =>
      tone(this.ctx, out, { at: now + delay, dur, freq: hz(midi), type, gain });
    const run = (midis: number[], gap: number, dur = 0.25, type: OscillatorType = "triangle") =>
      midis.forEach((m, i) => beep(m, i * gap, dur, 0.18, type));
    switch (name) {
      case "hover": return beep(88, 0, 0.04, 0.05);
      case "click": return run([76, 83], 0.04, 0.09);
      case "select": return run([72, 79, 84], 0.05, 0.14);
      case "count": return beep(72, 0, 0.14, 0.25, "square");
      case "go": return beep(84, 0, 0.35, 0.25, "square");
      case "perfect": return run([93, 100], 0.02, 0.07, "sine");
      case "hit": return beep(86, 0, 0.06, 0.14, "sine");
      case "miss": return tone(this.ctx, out, { at: now, dur: 0.18, freq: 140, to: 60, type: "sawtooth", gain: 0.2, cutoff: 700 });
      case "milestone": return run([76, 80, 83, 88], 0.05, 0.18);
      case "pause": return run([79, 72], 0.08);
      case "resume": return run([72, 79], 0.08);
      case "clear": return run([72, 76, 79, 84, 88], 0.1, 0.5);
      case "rank": noise(this.ctx, out, now, 0.6, 0.2, 3000); return run([84, 91, 96], 0.07, 0.6);
      case "gameover": return run([67, 63, 60, 55], 0.18, 0.4, "sawtooth");
    }
  }
}
export type Sfx = "hover" | "click" | "select" | "count" | "go" | "perfect" | "hit" | "miss" | "milestone" | "pause" | "resume" | "clear" | "rank" | "gameover";
export const audio = new Audio();
