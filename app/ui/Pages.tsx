"use client";

import { useEffect, useMemo, useState } from "react";
import { audio } from "@/lib/audio";
import { LEVELS, type Difficulty } from "@/lib/chart";
import type { Song } from "@/lib/songs";
import { ACHIEVEMENTS, DEFAULTS, THEMES, loadProgress, type Best, type Settings } from "@/lib/store";
import type { Finished } from "./Game";
import { CameraPanel } from "./Setup";
import { Choice, Screen, Slider, Toggle, clock } from "./shared";

export function Results(p: {
  song: Song; difficulty: Difficulty; result: Finished; previous?: Best; unlocked: string[]; practice: boolean;
  onRetry: () => void; onNext: () => void; onSongs: () => void;
}) {
  const { run } = p.result;
  const [score, setScore] = useState(0);
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    let frame = 0;
    let timer = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, now - start) / 1200);
      setScore(Math.round(run.score * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    timer = window.setTimeout(() => (setReveal(true), audio.sfx("rank")), 1300);
    return () => (cancelAnimationFrame(frame), clearTimeout(timer));
  }, [run]);

  const retry = p.onRetry;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.code === "Backquote" && !e.repeat && retry();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [retry]);

  const saved = !p.practice && !p.result.assisted;
  const diff = run.score - (p.previous?.score ?? 0);
  return (
    <section className="screen results">
      <h1>{run.failed ? "STAGE FAILED" : "STAGE CLEAR"}</h1>
      <p>{p.song.title} · {p.song.artist} · {p.difficulty}{p.practice ? " · Practice" : ""}</p>
      <div className="columns">
        <div className="rankbox" aria-live="polite">{reveal && <span className={`rank ${run.failed ? "bad" : ""}`}>{p.result.rank}</span>}</div>
        <div className="panel">
          <div className="score">{score.toLocaleString("id-ID")}</div>
          <p className="hint">
            {!saved ? "Tidak disimpan (practice atau keyboard)"
              : run.failed ? "Stage gagal: tidak masuk personal best"
              : !p.previous ? "Personal best pertama!"
              : diff > 0 ? `Rekor baru! +${diff.toLocaleString("id-ID")}`
              : `Best ${p.previous.score.toLocaleString("id-ID")} (${diff.toLocaleString("id-ID")})`}
          </p>
          <dl>
            <div><dt>Akurasi</dt><dd>{(p.result.accuracy * 100).toFixed(1)}%</dd></div>
            <div><dt>Max combo</dt><dd>{run.maxCombo}</dd></div>
            {(["PERFECT", "GREAT", "GOOD", "MISS"] as const).map((j) => (
              <div key={j} className={j.toLowerCase()}><dt>{j}</dt><dd>{run.counts[j]}</dd></div>
            ))}
          </dl>
          {p.unlocked.map((name) => <p key={name} className="unlock">Achievement: {name}</p>)}
        </div>
      </div>
      <nav className="row">
        <button className="btn big primary" onClick={p.onRetry}>Retry (~)</button>
        <button className="btn big" onClick={p.onNext}>Next Song</button>
        <button className="btn big" onClick={p.onSongs}>Song Selection</button>
      </nav>
    </section>
  );
}

export function Scores(p: { songs: Song[]; onBack: () => void }) {
  const progress = useMemo(loadProgress, []);
  return (
    <Screen title="High Scores" onBack={p.onBack}>
      <dl className="stats">
        <div><dt>Lagu dimainkan</dt><dd>{progress.plays}</dd></div>
        <div><dt>Total waktu</dt><dd>{clock(progress.seconds)}</dd></div>
        <div><dt>Combo terpanjang</dt><dd>{progress.longestCombo}</dd></div>
      </dl>
      <div className="panel scroll">
        <table>
          <thead><tr><th>Lagu</th>{LEVELS.map((l) => <th key={l}>{l}</th>)}</tr></thead>
          <tbody>
            {p.songs.map((s) => (
              <tr key={s.id}>
                <th>{s.title}</th>
                {LEVELS.map((l) => {
                  const best = progress.best[`${s.id}:${l}`];
                  return <td key={l}>{best ? <><b>{best.rank}</b> {best.score.toLocaleString("id-ID")}</> : "–"}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="columns">
        <div className="panel">
          <h2>Riwayat</h2>
          {progress.history.length ? (
            <ul className="plain">{progress.history.slice(0, 10).map((h) => (
              <li key={h.at}>{new Date(h.at).toLocaleDateString("id-ID")} · {h.title} · {h.difficulty} · <b>{h.rank}</b> {h.score.toLocaleString("id-ID")}</li>
            ))}</ul>
          ) : <p>Belum ada permainan.</p>}
        </div>
        <div className="panel">
          <h2>Achievements</h2>
          <ul className="plain">{ACHIEVEMENTS.map((a) => {
            const got = progress.achievements.includes(a.id);
            return <li key={a.id} className={got ? "got" : "locked"}><b>{a.name}</b> · {a.text} {got ? "✓" : "(terkunci)"}</li>;
          })}</ul>
        </div>
      </div>
    </Screen>
  );
}

export function SettingsScreen(p: { settings: Settings; update: (s: Partial<Settings>) => void; onBack: () => void }) {
  const s = p.settings;
  const unlocked = useMemo(() => loadProgress().achievements, []);
  const percent = (v: number) => `${Math.round(v * 100)}%`;
  const ms = (v: number) => `${v} ms`;
  const slider = (label: string, key: "master" | "music" | "sfx" | "sensitivity" | "speed" | "inputOffset" | "visualOffset", min: number, max: number, step: number, show = percent) => (
    <Slider label={label} value={s[key]} min={min} max={max} step={step} show={show} onChange={(v) => p.update({ [key]: v })} />
  );
  return (
    <Screen title="Settings" onBack={p.onBack}>
      <div className="columns">
        <div className="panel">
          <h2>Audio</h2>
          {slider("Master", "master", 0, 1, 0.05)}
          {slider("Music", "music", 0, 1, 0.05)}
          {slider("SFX", "sfx", 0, 1, 0.05)}
          <Toggle label="Mute semua" value={s.mute} onChange={(mute) => p.update({ mute })} />
          <Toggle label="Hit sound" value={s.hitSound} onChange={(hitSound) => p.update({ hitSound })} />
          <h2>Gameplay</h2>
          {slider("Kecepatan not", "speed", 0.6, 1.8, 0.1)}
          {slider("Koreksi input", "inputOffset", 0, 400, 10, ms)}
          {slider("Koreksi visual", "visualOffset", -150, 150, 10, ms)}
          {slider("Sensitivitas cubit", "sensitivity", 0.6, 1.6, 0.05)}
        </div>
        <div className="panel">
          <h2>Kamera</h2>
          <CameraPanel {...p} />
          <Toggle label="Tampilkan webcam" value={s.webcam} onChange={(webcam) => p.update({ webcam })} />
          <h2>Tampilan</h2>
          <Choice label="Tampilan lane" value={s.view} options={[["3d", "3D Highway"], ["flat", "Flat"]]} onChange={(view) => p.update({ view })} />
          <Choice label="Grafis" value={s.quality} options={[["high", "High"], ["low", "Low"]]} onChange={(quality) => p.update({ quality })} />
          <Toggle label="Reduced motion" value={s.reducedMotion} onChange={(reducedMotion) => p.update({ reducedMotion })} />
          <Toggle label="FPS counter" value={s.fps} onChange={(fps) => p.update({ fps })} />
          <Choice label="Theme" value={s.theme}
            options={THEMES.map((t) => [t.id, !t.needs || unlocked.includes(t.needs) ? t.name : `${t.name} (terkunci)`] as const)}
            onChange={(theme) => {
              const need = THEMES.find((t) => t.id === theme)!.needs;
              if (!need || unlocked.includes(need)) p.update({ theme });
            }} />
          <button className="btn" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Toggle fullscreen</button>
          <button className="btn ghost" onClick={() => p.update(DEFAULTS)}>Reset settings</button>
        </div>
      </div>
    </Screen>
  );
}

export function Credits({ onBack }: { onBack: () => void }) {
  return (
    <Screen title="Credits" onBack={onBack}>
      <div className="panel narrow">
        <h2>Pinch Beat</h2>
        <p>Rhythm game satu tangan lewat webcam.</p>
        <p>Musik bawaan (Neon Drift, Glass Circuit, Pixel Overdrive), sampul, dan efek suara dibuat khusus untuk game ini.</p>
        <p>Hand tracking: MediaPipe Hand Landmarker (Google). Font: Orbitron dan Chakra Petch (SIL OFL). Dibangun dengan Next.js, Canvas, dan Web Audio.</p>
        <p>Lagu yang diimpor tetap milik pemilik haknya dan hanya tersimpan di browsermu.</p>
      </div>
    </Screen>
  );
}
