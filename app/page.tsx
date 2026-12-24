"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "@/lib/audio";
import type { Difficulty } from "@/lib/chart";
import { OSU_SONGS } from "@/lib/osu-songs";
import { SONGS, type Song } from "@/lib/songs";
import { DEFAULTS, THEMES, importedSongs, loadSettings, record, saveSettings, type Best, type Settings } from "@/lib/store";
import { tracker } from "@/lib/tracker";
import Game, { type Finished } from "./ui/Game";
import { Credits, Results, Scores, SettingsScreen } from "./ui/Pages";
import { Calibration, Tutorial } from "./ui/Setup";
import Songs from "./ui/Songs";
import { isTouch, useTracker } from "./ui/shared";

type View = "splash" | "menu" | "songs" | "calibration" | "game" | "results" | "tutorial" | "scores" | "settings" | "credits";

// Use audio from the same chart package; the older standalone MP3 is left untouched.
const LOCAL: Song = { id: "seize-the-day", title: "Seize the Day", artist: "Avenged Sevenfold (file lokal)", genre: "Lokal", art: "/songs/a7x/seize-the-day/album.jpg", url: "/songs/a7x/seize-the-day/song.mp3" };
const LOCAL_SONGS: Song[] = [LOCAL, ...OSU_SONGS, ...[
  { id: "nightmare", title: "Nightmare" },
  { id: "afterlife", title: "Afterlife" },
  { id: "hail-to-the-king", title: "Hail to the King" },
  { id: "bat-country", title: "Bat Country" },
  { id: "almost-easy", title: "Almost Easy" },
  { id: "so-far-away", title: "So Far Away" },
  { id: "buried-alive", title: "Buried Alive" },
  { id: "beast-and-the-harlot", title: "Beast and the Harlot" },
].map(({ id, title }) => ({
  id: `a7x-${id}`, title, artist: "Avenged Sevenfold (file lokal)", genre: "Metal",
  art: `/songs/a7x/${id}/album.jpg`, url: `/songs/a7x/${id}/song.mp3`,
})), ...[
  { id: "melompat-lebih-tinggi", title: "Melompat Lebih Tinggi", artist: "Sheila On 7" },
  { id: "mungkin-nanti", title: "Mungkin Nanti (Alexandria Soundtrack)", artist: "Peterpan" },
  { id: "beraksi", title: "Beraksi", artist: "Kotak" },
].map(({ id, title, artist }) => ({
  id: `indonesia-${id}`, title, artist: `${artist} (file lokal)`, genre: "Rock Indonesia",
  art: `/songs/indonesia/${id}/album.jpg`, url: `/songs/indonesia/${id}/song.mp3`,
}))];

export default function Page() {
  const [view, setView] = useState<View>("splash");
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [songs, setSongs] = useState<Song[]>(SONGS);
  const [selected, setSelected] = useState(SONGS[0].id);
  const [difficulty, setDifficulty] = useState<Difficulty>("Easy");
  const [practice, setPractice] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<{ result: Finished; previous?: Best; unlocked: string[] } | null>(null);
  const calibrated = useRef(false);
  const song = songs.find((s) => s.id === selected) ?? songs[0];

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => {
    const next = { ...s, ...patch };
    saveSettings(next);
    return next;
  }), []);

  const loadLibrary = useCallback(async () => {
    const local = await Promise.all(LOCAL_SONGS.map(async (song) => {
      const exists = await fetch(song.url!, { method: "HEAD" }).then((r) => r.ok, () => false);
      return exists ? [song] : [];
    }));
    const imported = await importedSongs().catch(() => []);
    setSongs([
      ...SONGS,
      ...local.flat(),
      ...imported.map((s) => ({ id: s.id, title: s.title, artist: "Lagu impor", genre: "Impor", art: "/art/local.svg", bpm: s.bpm, duration: s.duration })),
    ]);
  }, []);

  useEffect(() => {
    setSettings(loadSettings());
    loadLibrary();
    return () => tracker.stop();
  }, [loadLibrary]);

  useEffect(() => {
    audio.apply(settings);
    tracker.sensitivity = settings.sensitivity;
    tracker.reverse = settings.reverseLanes;
  }, [settings]);

  // menu loop everywhere except where a preview, the metronome or the song itself owns the speakers
  useEffect(() => {
    if (["menu", "scores", "settings", "credits", "tutorial"].includes(view)) audio.play();
    if (view === "calibration" || view === "results") audio.stopMusic();
  }, [view]);

  // one delegated listener gives every button its hover and click sound
  useEffect(() => {
    let last: Element | null = null;
    const over = (e: Event) => {
      const button = (e.target as Element).closest(".btn");
      if (button && button !== last) audio.sfx("hover");
      last = button;
    };
    const click = (e: Event) => (e.target as Element).closest(".btn") && audio.sfx("click");
    document.addEventListener("pointerover", over);
    document.addEventListener("click", click);
    return () => (document.removeEventListener("pointerover", over), document.removeEventListener("click", click));
  }, []);

  const enter = async () => {
    await audio.unlock();
    audio.sfx("select");
    setView("menu");
  };
  const openSongs = (rate: number | null) => (setPractice(rate), setView("songs"));
  const startGame = () => (setAttempt((n) => n + 1), setView("game"));
  const playSelected = () => {
    // touch players need no camera calibration unless they turned the camera on
    if (calibrated.current || (isTouch() && tracker.state !== "ready")) return startGame();
    setView("calibration");
  };

  const finish = (result: Finished) => {
    const { run } = result;
    const saved = practice === null && !result.assisted;
    const stored = saved
      ? record({ song: song.id, title: song.title, difficulty, score: run.score, rank: result.rank, accuracy: result.accuracy, combo: run.maxCombo, misses: run.counts.MISS, failed: run.failed, seconds: result.seconds })
      : { previous: undefined, unlocked: [] };
    setOutcome({ result, previous: stored.previous, unlocked: stored.unlocked.map((a) => a.name) });
    setView("results");
  };

  const menu = () => setView("menu");
  const theme = THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];

  return (
    <main className={settings.reducedMotion ? "app reduced" : "app"} data-quality={settings.quality}
      style={{ ["--a" as string]: theme.a, ["--b" as string]: theme.b }}>
      {view !== "game" && <Backdrop />}
      <div key={view} className="view">
        {view === "splash" && (
          <button className="splash" onClick={enter}>
            <Logo />
            <span className="pulse">Klik untuk mulai</span>
          </button>
        )}
        {view === "menu" && <Menu settings={settings} onPlay={() => openSongs(null)} onPractice={() => openSongs(0.75)} go={setView} />}
        {view === "songs" && (
          <Songs songs={songs} selected={song.id} difficulty={difficulty} practice={practice}
            view={settings.view} onView={(view) => update({ view })}
            onSelect={setSelected} onDifficulty={setDifficulty} onPractice={setPractice}
            onPlay={playSelected} onBack={menu} onLibraryChange={loadLibrary} />
        )}
        {view === "calibration" && (
          <Calibration settings={settings} update={update} onBack={() => setView("songs")}
            onContinue={() => ((calibrated.current = true), startGame())} />
        )}
        {view === "game" && (
          <Game key={attempt} song={song} difficulty={difficulty} practice={practice} settings={settings}
            onFinish={finish} onRetry={startGame} onQuit={() => setView("songs")} />
        )}
        {view === "results" && outcome && (
          <Results song={song} difficulty={difficulty} practice={practice !== null} {...outcome}
            onRetry={startGame} onSongs={() => setView("songs")}
            onNext={() => (setSelected(songs[(songs.indexOf(song) + 1) % songs.length].id), setView("songs"))} />
        )}
        {view === "tutorial" && <Tutorial settings={settings} update={update} onBack={menu} />}
        {view === "scores" && <Scores songs={songs} onBack={menu} />}
        {view === "settings" && <SettingsScreen settings={settings} update={update} onBack={menu} />}
        {view === "credits" && <Credits onBack={menu} />}
      </div>
      <CamView settings={settings} update={update} view={view} />
    </main>
  );
}

const Logo = () => (
  <span className="logo">
    <span>PINCH</span>
    <span>BEAT</span>
    <i aria-hidden="true">{[0, 1, 2, 3].map((i) => <b key={i} />)}</i>
  </span>
);

function Menu(p: { settings: Settings; onPlay: () => void; onPractice: () => void; go: (v: View) => void }) {
  const t = useTracker();
  const items: [string, () => void][] = [
    ["Play", p.onPlay], ["Tutorial", () => p.go("tutorial")], ["Practice Mode", p.onPractice],
    ["High Scores", () => p.go("scores")], ["Settings", () => p.go("settings")], ["Credits", () => p.go("credits")],
  ];
  return (
    <section className="menu">
      <h1><Logo /></h1>
      <nav>
        {items.map(([label, run], i) => (
          <button key={label} className="btn item" style={{ animationDelay: `${i * 60}ms` }} onClick={run} autoFocus={!i}>{label}</button>
        ))}
      </nav>
      <footer>
        <button className={`btn ghost status ${t.state}`} onClick={() => (t.state === "ready" ? t.stop() : t.start(p.settings.camera))}>
          {t.state === "ready" ? "Kamera siap (klik untuk matikan)" : t.state === "off" ? "Kamera mati (klik untuk nyalakan)" : t.message}
        </button>
        <button className="btn ghost" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}>Fullscreen</button>
      </footer>
    </section>
  );
}

/** Particles and bars that move with the music behind the menus. */
function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const dots = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: 0.01 + Math.random() * 0.04 }));
    let frame = 0;
    let before = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const app = c.closest(".app") as HTMLElement;
      const still = app.classList.contains("reduced");
      const low = app.dataset.quality === "low";
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      const [w, h] = [c.clientWidth, c.clientHeight];
      if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
      const style = getComputedStyle(app);
      const level = still ? 0 : audio.level();
      g.clearRect(0, 0, w, h);
      g.fillStyle = style.getPropertyValue("--b");
      for (const d of dots.slice(0, low ? 20 : 60)) {
        if (!still) d.y = (d.y - d.v * dt * (1 + level * 4) + 1) % 1;
        g.globalAlpha = 0.25 + level * 0.6;
        g.fillRect(d.x * w, d.y * h, 2, 2 + level * 10);
      }
      g.globalAlpha = 0.05 + level * 0.15;
      g.fillStyle = style.getPropertyValue("--a");
      for (let i = 0; i < 24; i++) {
        const bar = (10 + level * 160) * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + (still ? 0 : now / 500))));
        g.fillRect((i / 24) * w, h - bar, w / 24 - 4, bar);
      }
      g.globalAlpha = 1;
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}

/** The video element stays mounted so tracking survives screen changes; during setup and play it is a draggable overlay. */
function CamView(p: { settings: Settings; update: (s: Partial<Settings>) => void; view: View }) {
  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const t = useTracker();
  useEffect(() => {
    tracker.video = video.current!;
    tracker.overlay = overlay.current!;
  }, []);
  const shown = t.state === "ready" && p.settings.webcam && ["calibration", "tutorial", "game", "settings"].includes(p.view);
  const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));
  const at = drag ?? { x: p.settings.camX, y: p.settings.camY };
  return (
    // draggable while playing; docked in a free corner on the setup screens so it covers no controls
    <div className={p.view === "game" ? "cam" : "cam docked"} title={p.view === "game" ? "Geser untuk memindahkan" : undefined}
      style={{ visibility: shown ? "visible" : "hidden", ...(p.view === "game" && { left: `min(${at.x}px, calc(100vw - var(--cam)))`, top: `min(${at.y}px, calc(100vh - var(--cam) * 0.77))` }) }}
      onPointerDown={(e) => {
        if (p.view !== "game") return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const box = e.currentTarget.getBoundingClientRect();
        setDrag({ x: box.left, y: box.top, dx: e.clientX - box.left, dy: e.clientY - box.top });
      }}
      onPointerMove={(e) => drag && setDrag({ ...drag, x: clamp(e.clientX - drag.dx, innerWidth - e.currentTarget.offsetWidth), y: clamp(e.clientY - drag.dy, innerHeight - e.currentTarget.offsetHeight) })}
      onPointerUp={() => { if (drag) p.update({ camX: drag.x, camY: drag.y }); setDrag(null); }}>
      <div>
        <video ref={video} muted playsInline />
        <canvas ref={overlay} width={640} height={480} />
      </div>
    </div>
  );
}
