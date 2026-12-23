"use client";

import { useEffect, useMemo, useState } from "react";
import { audio, decodeAndAnalyze } from "@/lib/audio";
import { buildChart, DIFFICULTIES, LEVELS, type Difficulty } from "@/lib/chart";
import { candidatesOf, trackLength, type Song } from "@/lib/songs";
import { deleteImported, loadProgress, saveImported } from "@/lib/store";
import { Choice, Screen, clock } from "./shared";

export default function Songs(p: {
  songs: Song[]; selected: string; difficulty: Difficulty; practice: number | null;
  onSelect: (id: string) => void; onDifficulty: (d: Difficulty) => void; onPractice: (rate: number) => void;
  view: "3d" | "flat"; onView: (v: "3d" | "flat") => void;
  onPlay: () => void; onBack: () => void; onLibraryChange: () => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("Semua");
  const [notice, setNotice] = useState("");
  const [meta, setMeta] = useState<{ id: string; bpm?: number; duration: number; notes: number; chart: string } | null>(null);
  const progress = useMemo(loadProgress, []);

  const genres = ["Semua", ...new Set(p.songs.map((s) => s.genre))];
  const recent = [...new Set(progress.history.map((h) => h.song))].slice(0, 3);
  const list = p.songs.filter(
    (s) => (genre === "Semua" || s.genre === genre) && `${s.title} ${s.artist}`.toLowerCase().includes(query.toLowerCase()),
  );
  const song = p.songs.find((s) => s.id === p.selected) ?? p.songs[0];
  const best = progress.best[`${song.id}:${p.difficulty}`];

  // preview, plus details that are only known after decoding
  useEffect(() => {
    let dead = false;
    const timer = setTimeout(async () => {
      try {
        const loaded = await audio.load(song);
        if (dead) return;
        const candidates = song.track ? candidatesOf(song.track) : loaded.candidates!;
        setMeta({ id: song.id, bpm: song.track?.bpm ?? loaded.bpm, duration: loaded.buffer.duration, notes: buildChart(candidates, p.difficulty).length,
          chart: song.track ? "Komposisi asli" : loaded.chartSource ? "Chart lagu" : "Not otomatis" });
        await audio.play(song);
      } catch (e) {
        if (!dead) setNotice(`Gagal memuat ${song.title}: ${(e as Error).message}`);
      }
    }, 250);
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [song, p.difficulty]);

  const known = meta?.id === song.id ? meta : null;
  const duration = known?.duration ?? (song.track ? trackLength(song.track) : song.duration);

  async function importFile(file: File) {
    setNotice(`Menganalisis ${file.name}…`);
    try {
      const { buffer, candidates, bpm } = await decodeAndAnalyze(audio.ctx, await file.arrayBuffer());
      if (!candidates.length) throw new Error("tidak ada hentakan yang terdeteksi");
      const id = `import-${Date.now()}`;
      await saveImported({ id, title: file.name.replace(/\.[^.]+$/, ""), blob: file, candidates, bpm, duration: buffer.duration });
      await p.onLibraryChange();
      p.onSelect(id);
      setNotice("Lagu ditambahkan. Disimpan hanya di browser ini.");
    } catch (e) {
      setNotice(`Impor gagal: ${(e as Error).message}`);
    }
  }

  return (
    <Screen title={p.practice === null ? "Song Selection" : "Practice Mode"} onBack={p.onBack}>
      <div className="library">
        <div className="shelf">
          <input type="search" placeholder="Cari judul atau artis" aria-label="Cari lagu" value={query} onChange={(e) => setQuery(e.target.value)} />
          <Choice label="Genre" value={genre} options={genres.map((g) => [g, g] as const)} onChange={setGenre} />
          {recent.length > 0 && (
            <p className="recent">
              Terakhir dimainkan:{" "}
              {recent.map((id) => p.songs.find((s) => s.id === id)).filter((s) => !!s).map((s) => (
                <button key={s.id} className="btn link" onClick={() => p.onSelect(s.id)}>{s.title}</button>
              ))}
            </p>
          )}
          <ul>
            {list.map((s) => (
              <li key={s.id}>
                <button className="btn track" aria-pressed={s.id === song.id} onClick={() => (audio.sfx("select"), p.onSelect(s.id))}>
                  <img src={s.art} alt="" />
                  <span><strong>{s.title}</strong><small>{s.artist}</small></span>
                  <b>{progress.best[`${s.id}:${p.difficulty}`]?.rank ?? "–"}</b>
                </button>
              </li>
            ))}
            {!list.length && <li>Tidak ada lagu yang cocok.</li>}
          </ul>
          <label className="btn import">
            + Impor lagu (MP3/WAV/OGG)
            <input type="file" accept="audio/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importFile(f); }} />
          </label>
          <p role="status">{notice}</p>
        </div>

        <article className="detail">
          <img key={song.id} src={song.art} alt={`Sampul ${song.title}`} />
          <h2>{song.title}</h2>
          <p>{song.artist}</p>
          <dl>
            <div><dt>Genre</dt><dd>{song.genre}</dd></div>
            <div><dt>BPM</dt><dd>{song.track?.bpm ?? `~${known?.bpm ?? song.bpm ?? "…"}`}</dd></div>
            <div><dt>Durasi</dt><dd>{duration ? clock(duration) : "…"}</dd></div>
            <div><dt>Not</dt><dd>{known?.notes ?? "…"}</dd></div>
            <div><dt>Beatmap</dt><dd>{known?.chart ?? "…"}</dd></div>
            <div><dt>Best</dt><dd>{best ? best.score.toLocaleString("id-ID") : "–"}</dd></div>
            <div><dt>Rank</dt><dd>{best?.rank ?? "–"}</dd></div>
          </dl>
          <Choice label="Difficulty" value={p.difficulty} options={LEVELS.map((l) => [l, l] as const)} onChange={p.onDifficulty} />
          <Choice label="Tampilan" value={p.view} options={[["3d", "3D Highway"], ["flat", "Flat"]]} onChange={p.onView} />
          <p className="hint">Target ±{DIFFICULTIES[p.difficulty].nps} not/detik · Laju not {DIFFICULTIES[p.difficulty].scroll}× · Perfect ±{Math.round(DIFFICULTIES[p.difficulty].windows[0] * 1000)} ms</p>
          {p.practice !== null && (
            <Choice label="Kecepatan lagu" value={p.practice} options={[[0.5, "50%"], [0.75, "75%"], [1, "100%"]]} onChange={p.onPractice} />
          )}
          <button className="btn big primary" onClick={p.onPlay}>{p.practice === null ? "PLAY" : "LATIHAN"}</button>
          {song.id.startsWith("import-") && (
            <button className="btn ghost" onClick={async () => { await deleteImported(song.id); await p.onLibraryChange(); }}>Hapus lagu impor</button>
          )}
        </article>
      </div>
    </Screen>
  );
}
