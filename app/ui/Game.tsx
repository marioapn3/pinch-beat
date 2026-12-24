"use client";

import { useEffect, useRef, useState } from "react";
import { audio, type Music } from "@/lib/audio";
import { buildChart, DIFFICULTIES, type Candidate, type Difficulty } from "@/lib/chart";
import { accuracy, newRun, press, rank, release, update, type Run } from "@/lib/game";
import { Highway } from "@/lib/render";
import { candidatesOf, type Song } from "@/lib/songs";
import { THEMES, type Settings } from "@/lib/store";
import { FINGERS, tracker } from "@/lib/tracker";
import { isTouch, useTracker } from "./shared";

export type Finished = { run: Run; rank: ReturnType<typeof rank>; accuracy: number; seconds: number; assisted: boolean };

const KEYS = ["KeyD", "KeyF", "KeyJ", "KeyK"];
const DIGITS = ["Digit1", "Digit2", "Digit3", "Digit4"];

export default function Game(p: {
  song: Song; difficulty: Difficulty; practice: number | null; settings: Settings;
  onFinish: (f: Finished) => void; onRetry: () => void; onQuit: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"loading" | "playing" | "paused" | "failed" | "error">("loading");
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState("");
  const controls = useRef({ pause: () => {}, resume: () => {} });
  const settings = useRef(p.settings);
  settings.current = p.settings;
  const onFinish = useRef(p.onFinish);
  onFinish.current = p.onFinish;
  const t = useTracker();
  const [touch] = useState(isTouch);

  useEffect(() => {
    let dead = false;
    let frame = 0;
    let timer = 0;
    let off = () => {};
    const rate = p.practice ?? 1;
    const highway = new Highway();
    const keys = new Set<number>();
    const fingers = new Map<number, number>(); // pointerId -> lane

    async function main() {
      await audio.unlock();
      audio.stopMusic();
      const loaded = await audio.load(p.song);
      if (dead) return;
      const candidates: Candidate[] = p.song.track ? candidatesOf(p.song.track) : loaded.candidates!;
      const chart = buildChart(candidates, p.difficulty);
      if (!chart.length) throw new Error("Tidak ada not yang terdeteksi di lagu ini");
      const run = newRun(chart, p.difficulty, p.practice !== null);
      const last = chart.at(-1)!;
      const length = Math.min(loaded.buffer.duration, last.time + last.dur + 2.5);
      const ctx = audio.ctx;

      let state: "playing" | "paused" | "over" = "paused";
      let music: Music | undefined;
      let startAt = 0; // context time at which song position 0 plays
      let position = 0;
      let counted = 0;
      let assisted = false;

      const songTime = () =>
        state !== "playing" ? position : position === 0 ? (ctx.currentTime - startAt) * rate : Math.max(position, (ctx.currentTime - startAt) * rate);
      // only camera input arrives late; keys and touches are judged as they happen
      let delayed = false;
      const judged = () => songTime() - (delayed ? (settings.current.inputOffset / 1000) * rate : 0);
      const counting = () => (position - songTime()) > 0 || (ctx.currentTime - startAt) * rate < position;

      const resume = () => {
        if (state !== "paused") return;
        const when = ctx.currentTime + 3; // three second count-in
        startAt = when - position / rate;
        music = audio.playSong(loaded.buffer, when, position, rate);
        state = "playing";
        counted = 4;
        setPhase("playing");
      };
      const pause = () => {
        if (state !== "playing") return;
        position = Math.max(0, songTime());
        state = "paused";
        audio.stopSong(music);
        audio.sfx("pause");
        for (const n of run.notes) if (n.state === "hold") n.state = "done";
        fingers.clear();
        setCount(null);
        setPhase("paused");
      };
      controls.current = { pause, resume: () => (audio.sfx("resume"), resume()) };

      const down = (lane: number, camera = false) => {
        if (state !== "playing" || counting()) return;
        delayed = camera;
        const judge = press(run, lane, judged());
        if (!judge) return;
        highway.hit(lane, judge, run.combo, { low: settings.current.quality === "low", reduced: settings.current.reducedMotion });
        if (settings.current.hitSound) audio.sfx(judge === "PERFECT" ? "perfect" : "hit");
        if (run.combo % 25 === 0) audio.sfx("milestone");
      };
      const up = (lane: number) => state === "playing" && release(run, lane, judged());
      const offPinch = tracker.onPinch((e) => (e.type === "press" ? down(e.lane, true) : up(e.lane)));
      const board = canvas.current!;
      const touchDown = (e: PointerEvent) => {
        const lane = highway.laneAt(e.clientX - board.getBoundingClientRect().left);
        if (lane === null) return;
        e.preventDefault();
        // on a phone or tablet touch is a normal way to play; elsewhere it is a helper like the keyboard
        if (!isTouch()) assisted = true;
        fingers.set(e.pointerId, lane);
        down(lane);
      };
      const touchUp = (e: PointerEvent) => {
        const lane = fingers.get(e.pointerId);
        if (lane === undefined) return;
        fingers.delete(e.pointerId);
        if (![...fingers.values()].includes(lane)) up(lane);
      };
      board.addEventListener("pointerdown", touchDown);
      board.addEventListener("pointerup", touchUp);
      board.addEventListener("pointercancel", touchUp);
      const keyLane = (code: string) => Math.max(KEYS.indexOf(code), DIGITS.indexOf(code));
      const keydown = (e: KeyboardEvent) => {
        // the `~ key restarts, whether playing or paused
        if (e.code === "Backquote") return void (!e.repeat && p.onRetry());
        if (e.code === "Escape") return state === "paused" ? controls.current.resume() : pause();
        const lane = keyLane(e.code);
        if (lane < 0 || e.repeat) return;
        assisted = true;
        keys.add(lane);
        down(lane);
      };
      const keyup = (e: KeyboardEvent) => {
        const lane = keyLane(e.code);
        if (lane < 0) return;
        keys.delete(lane);
        up(lane);
      };
      const hidden = () => document.hidden && pause();
      const offTracker = tracker.subscribe(() => tracker.state === "error" && pause());
      addEventListener("keydown", keydown);
      addEventListener("keyup", keyup);
      document.addEventListener("visibilitychange", hidden);
      off = () => {
        offPinch();
        offTracker();
        board.removeEventListener("pointerdown", touchDown);
        board.removeEventListener("pointerup", touchUp);
        board.removeEventListener("pointercancel", touchUp);
        removeEventListener("keydown", keydown);
        removeEventListener("keyup", keyup);
        document.removeEventListener("visibilitychange", hidden);
        audio.stopSong(music);
      };

      const finish = () =>
        onFinish.current({ run, rank: rank(run), accuracy: accuracy(run), seconds: Math.max(0, position) / rate, assisted });

      let before = performance.now();
      let fps = 60;
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = Math.min(0.05, Math.max(0, now - before) / 1000);
        before = now;
        if (dt) fps += (1 / dt - fps) * 0.05;
        const s = settings.current;
        const time = songTime();

        if (state === "playing") {
          const wait = Math.ceil(startAt + position / rate - ctx.currentTime);
          if (wait !== counted && wait >= 0 && counted > 0) {
            counted = wait;
            setCount(wait);
            audio.sfx(wait ? "count" : "go");
            if (!wait) window.setTimeout(() => !dead && setCount((c) => (c === 0 ? null : c)), 600);
          }
          if (update(run, judged()).length) {
            highway.miss(s.reducedMotion);
            audio.sfx("miss");
          }
          if (run.failed || time >= length) {
            position = time;
            state = "over";
            audio.stopSong(music);
            if (!run.failed) {
              audio.sfx("clear");
              timer = window.setTimeout(finish, 900);
            } else {
              audio.sfx("gameover");
              setPhase("failed");
              timer = window.setTimeout(finish, 1800);
            }
          }
        }

        const c = canvas.current;
        if (!c) return; // unmounted between commit and effect cleanup
        const dpr = s.quality === "low" ? 1 : Math.min(2, devicePixelRatio);
        const { clientWidth: w, clientHeight: h } = c;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) [c.width, c.height] = [Math.round(w * dpr), Math.round(h * dpr)];
        const g = c.getContext("2d")!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const theme = THEMES.find((x) => x.id === s.theme) ?? THEMES[0];
        const finger = tracker.lane === null ? -1 : tracker.toLane(tracker.lane);
        highway.draw(g, w, h, {
          run, t: time - (s.visualOffset / 1000) * rate, duration: length,
          travel: (1.9 / (s.speed * DIFFICULTIES[p.difficulty].scroll)) * rate,
          level: audio.level(), pressed: [0, 1, 2, 3].map((i) => i === finger || keys.has(i) || [...fingers.values()].includes(i)),
          labels: [0, 1, 2, 3].map((i) => FINGERS[tracker.toLane(i)]), keys: ["D", "F", "J", "K"],
          accent: theme.a, accent2: theme.b, flat: s.view === "flat", touch, camera: tracker.state === "ready", low: s.quality === "low", reduced: s.reducedMotion,
          fps: s.fps ? Math.round(fps) : null,
        }, dt);
      };
      resume();
      frame = requestAnimationFrame(loop);
    }

    main().catch((e: Error) => {
      if (dead) return;
      setError(e.message);
      setPhase("error");
    });
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      off();
    };
  }, [p.song, p.difficulty, p.practice]);

  return (
    <section className="game">
      <canvas ref={canvas} aria-label={`Memainkan ${p.song.title}`} />
      {phase === "playing" && <button className="btn pause" onClick={() => controls.current.pause()}>{touch ? "Pause" : "Pause (Esc)"}</button>}
      {count !== null && <div key={count} className="count" role="status">{count || "GO!"}</div>}
      {phase === "playing" && t.state === "ready" && !t.hand && <div className="banner" role="status">Tangan hilang: tunjukkan lagi ke kamera</div>}
      {phase === "playing" && !touch && t.state !== "ready" && <div className="banner" role="status">Kamera tidak aktif: pakai tombol D F J K (skor tidak disimpan)</div>}
      {phase === "loading" && <div className="overlay" role="status"><h2 className="pulse">Menyiapkan lagu…</h2></div>}
      {phase === "failed" && <div className="overlay" role="status"><h2>STAGE FAILED</h2></div>}
      {phase === "error" && (
        <div className="overlay" role="alert">
          <h2>Gagal memuat</h2>
          <p>{error}</p>
          <button className="btn big" onClick={p.onQuit}>Song Selection</button>
        </div>
      )}
      {phase === "paused" && (
        <div className="overlay">
          <h2>PAUSED</h2>
          {t.state === "error" && <p role="alert">{t.message}</p>}
          <button className="btn big" autoFocus onClick={() => controls.current.resume()}>Lanjut</button>
          <button className="btn big" onClick={p.onRetry}>Ulangi (~)</button>
          <button className="btn big" onClick={p.onQuit}>Keluar</button>
        </div>
      )}
    </section>
  );
}
