// Everything persistent: settings and progress in localStorage, imported songs in IndexedDB.
import type { Candidate, Difficulty } from "./chart.ts";
import { RANKS, type Rank } from "./game.ts";

export const DEFAULTS = {
  master: 0.8, music: 0.8, sfx: 0.7, mute: false, hitSound: true,
  camera: "", webcam: true, camX: 16, camY: 150,
  sensitivity: 1, inputOffset: 120, visualOffset: 0, speed: 1,
  view: "3d" as "3d" | "flat", reverseLanes: false, quality: "high" as "high" | "low", reducedMotion: false, fps: false, theme: "neon",
};
export type Settings = typeof DEFAULTS;

export type Best = { score: number; rank: Rank; accuracy: number; combo: number };
export type Progress = {
  best: Record<string, Best>; // "songId:Difficulty"
  plays: number; seconds: number; longestCombo: number;
  history: { song: string; title: string; difficulty: Difficulty; score: number; rank: Rank; at: number }[];
  achievements: string[];
};
const EMPTY: Progress = { best: {}, plays: 0, seconds: 0, longestCombo: 0, history: [], achievements: [] };

function read<T>(key: string, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the game still works, progress is just not kept
  }
}
export const loadSettings = () => read("pinchbeat.settings", DEFAULTS);
export const saveSettings = (s: Settings) => write("pinchbeat.settings", s);
export const loadProgress = () => read("pinchbeat.progress", EMPTY);

export const ACHIEVEMENTS = [
  { id: "first", name: "First Beat", text: "Selesaikan 1 lagu" },
  { id: "combo50", name: "On Fire", text: "Combo 50" },
  { id: "combo100", name: "Unbreakable", text: "Combo 100" },
  { id: "full", name: "Full Combo", text: "Selesaikan lagu tanpa Miss" },
  { id: "s", name: "Virtuoso", text: "Dapat rank S atau S+" },
  { id: "expert", name: "Expert Hands", text: "Selesaikan 1 lagu di Expert" },
  { id: "ten", name: "Regular", text: "Main 10 kali" },
];

export const THEMES = [
  { id: "neon", name: "Neon", needs: "", a: "#ff3d8b", b: "#21e6ff" },
  { id: "aurora", name: "Aurora", needs: "first", a: "#3ddc84", b: "#8b5bff" },
  { id: "gold", name: "Gold Stage", needs: "s", a: "#ffb000", b: "#fff1c2" },
];

export type Outcome = {
  song: string; title: string; difficulty: Difficulty; score: number; rank: Rank;
  accuracy: number; combo: number; misses: number; failed: boolean; seconds: number;
};

/** Saves a finished run. Returns the previous best and newly unlocked achievements. */
export function record(o: Outcome) {
  const p = loadProgress();
  const key = `${o.song}:${o.difficulty}`;
  const previous: Best | undefined = p.best[key];
  p.plays++;
  p.seconds += Math.round(o.seconds);
  p.longestCombo = Math.max(p.longestCombo, o.combo);
  p.history = [{ song: o.song, title: o.title, difficulty: o.difficulty, score: o.score, rank: o.rank, at: Date.now() }, ...p.history].slice(0, 30);
  if (!o.failed)
    p.best[key] = {
      score: Math.max(o.score, previous?.score ?? 0),
      accuracy: Math.max(o.accuracy, previous?.accuracy ?? 0),
      combo: Math.max(o.combo, previous?.combo ?? 0),
      rank: previous && RANKS.indexOf(previous.rank) > RANKS.indexOf(o.rank) ? previous.rank : o.rank,
    };
  const earned: Record<string, boolean> = {
    first: !o.failed, combo50: o.combo >= 50, combo100: o.combo >= 100, full: !o.failed && !o.misses,
    s: o.rank === "S" || o.rank === "S+", expert: !o.failed && o.difficulty === "Expert", ten: p.plays >= 10,
  };
  const unlocked = ACHIEVEMENTS.filter((a) => earned[a.id] && !p.achievements.includes(a.id));
  p.achievements.push(...unlocked.map((a) => a.id));
  write("pinchbeat.progress", p);
  return { previous, unlocked };
}

export type Imported = { id: string; title: string; blob: Blob; candidates: Candidate[]; bpm: number; duration: number };

async function db<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const open = indexedDB.open("pinchbeat", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("songs", { keyPath: "id" });
  const database = await new Promise<IDBDatabase>((ok, fail) => {
    open.onsuccess = () => ok(open.result);
    open.onerror = () => fail(open.error);
  });
  return new Promise<T>((ok, fail) => {
    const tx = database.transaction("songs", mode);
    const request = run(tx.objectStore("songs"));
    tx.oncomplete = () => (database.close(), ok(request.result));
    tx.onerror = tx.onabort = () => (database.close(), fail(tx.error));
  });
}
export const importedSongs = () => db<Imported[]>("readonly", (s) => s.getAll());
export const saveImported = (song: Imported) => db("readwrite", (s) => s.put(song));
export const deleteImported = (id: string) => db("readwrite", (s) => s.delete(id));
