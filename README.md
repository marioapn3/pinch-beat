# Pinch Beat

Rhythm game satu tangan lewat webcam. `make install && make dev`, buka http://localhost:3000.

Kontrol: cubit jempol + jari sesuai lane. Keyboard cadangan `D F J K` (skor tidak disimpan), `Esc` pause.

## Struktur

| File | Isi |
|---|---|
| `lib/songs.ts` | registry lagu dan komposisi bawaan |
| `lib/chart.ts` | difficulty, pembuatan beatmap, analisis lagu impor |
| `lib/game.ts` | judgment, skor, energy, rank |
| `lib/audio.ts` | musik, synth, SFX |
| `lib/tracker.ts`, `lib/pinch.ts` | kamera dan deteksi cubit |
| `lib/render.ts` | highway di canvas |
| `lib/store.ts` | settings, progress, achievement, theme, lagu impor |
| `app/` | layar-layar game |

## Tambah lagu

**Lagu synth (bawaan):** tambah satu entry di `SONGS` (`lib/songs.ts`) dan sampul SVG di `public/art/`.
`motifs` adalah melodi per bar: `[step 0-15, nada ke-n di pentatonik, panjang dalam step]`.

**Lagu file audio:** taruh di `public/songs/`, tambah entry `{ id, title, artist, genre, art, url }` di daftar lagu
(contoh: `LOCAL` di `app/page.tsx`). Hanya pakai audio yang boleh kamu distribusikan.

**Tanpa ngoding:** tombol "Impor lagu" di Song Selection (tersimpan di IndexedDB browser).

## Beatmap

Dibuat otomatis per difficulty dari lagu (`buildChart`): target not per detik, jeda minimal, lompatan lane, dan
timing window diatur di `DIFFICULTIES`. Not panjang (>= 0,8 detik di melodi) jadi hold note. Jalankan `make test`
setelah mengubahnya: test memastikan semua beatmap bawaan secara fisik bisa dimainkan.

## Efek suara

Semua SFX disintesis di `audio.sfx()` (`lib/audio.ts`). Untuk ganti dengan file, decode sekali lalu putar ke `sfxBus`.

## Belum ada

- Chord (dua not barengan): dua cubitan sekaligus belum bisa dideteksi andal.
- Beatmap lagu impor berbasis hentakan volume, bukan grid beat. BPM-nya perkiraan.
- Belum ada editor beatmap, leaderboard online, atau dukungan mobile.
