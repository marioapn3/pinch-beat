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

### Paket A7X lokal

Tujuh paket dari katalog [Chorus Encore](https://www.enchor.us/) sudah diunduh untuk workspace ini:

| Lagu | Charter | Halaman sumber | Folder lokal |
|---|---|---|---|
| Nightmare | SanicStudios | [Chart](https://www.enchor.us/chart/33d8a9d1a59d192ff58605864a03bd11) | `public/songs/a7x/nightmare/` |
| Afterlife | Peddy | [Chart](https://www.enchor.us/chart/519c4f76fce4f4d2716e558600f67754) | `public/songs/a7x/afterlife/` |
| Hail to the King | Dan0whX | [Chart](https://www.enchor.us/chart/eeb9321cbc982d61225512cde15e8f48) | `public/songs/a7x/hail-to-the-king/` |
| Bat Country | Nea7x | [Chart](https://www.enchor.us/chart/53b1fb4e4e73dbc9b3434c28d93bf5d6) | `public/songs/a7x/bat-country/` |
| Almost Easy | Neversoft & JohnieCanine | [Chart](https://www.enchor.us/chart/fc43561aea9f1d7205acf601494c1774) | `public/songs/a7x/almost-easy/` |
| So Far Away | Nea7x | [Chart](https://www.enchor.us/chart/8f7c5d06af84b00babd82a3ec7000db2) | `public/songs/a7x/so-far-away/` |
| Buried Alive | Dan0whX | [Chart](https://www.enchor.us/chart/b6fe7e46b14ee996b5cf482b25cbf867) | `public/songs/a7x/buried-alive/` |

Setiap folder berisi audio asli `song.opus`, salinan MP3 untuk pemutaran browser, `notes.chart`,
`song.ini`, dan `album.jpg`. Paket dengan stem terpisah (Almost Easy dan So Far Away) menyimpan
semua stem asli; MP3-nya merupakan gabungan stem agar vokal dan seluruh instrumen terdengar.
Semua lagu otomatis muncul di Song Selection jika `song.mp3` tersedia.
Jika file lokal tidak tersedia pada checkout lain, lagu tidak ditampilkan.

**Chart asli belum dipakai:** game masih menganalisis audio untuk menghasilkan not secara otomatis.
File `notes.chart` disimpan sebagai bahan integrasi berikutnya, bukan dataset berlisensi terbuka.

Paket ini berisi musik komersial, bukan lagu bebas lisensi. Folder `public/songs/a7x/` di-ignore Git;
jangan sertakan paket ini saat deploy karena semua isi `public/` tetap dapat disajikan oleh Next.js.
MP3 Seize the Day yang sudah dilacak Git sebelumnya tetap perlu dikeluarkan dari distribusi publik.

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
