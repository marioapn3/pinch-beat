# Pinch Beat

Rhythm game satu tangan lewat webcam. `make install && make dev`, buka http://localhost:3000.

Kontrol: cubit jempol + jari sesuai lane. Keyboard cadangan `D F J K` (skor tidak disimpan), `Esc` pause, `~` ulangi lagu.
Di HP/tablet: sentuh lane-nya (multi-touch, hold didukung), tanpa kamera.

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

Sembilan paket dari katalog [Chorus Encore](https://www.enchor.us/) sudah diunduh untuk workspace ini:

| Lagu | Charter | Halaman sumber | Folder lokal |
|---|---|---|---|
| Nightmare | SanicStudios | [Chart](https://www.enchor.us/chart/33d8a9d1a59d192ff58605864a03bd11) | `public/songs/a7x/nightmare/` |
| Afterlife | Peddy | [Chart](https://www.enchor.us/chart/519c4f76fce4f4d2716e558600f67754) | `public/songs/a7x/afterlife/` |
| Hail to the King | Dan0whX | [Chart](https://www.enchor.us/chart/eeb9321cbc982d61225512cde15e8f48) | `public/songs/a7x/hail-to-the-king/` |
| Bat Country | Nea7x | [Chart](https://www.enchor.us/chart/53b1fb4e4e73dbc9b3434c28d93bf5d6) | `public/songs/a7x/bat-country/` |
| Almost Easy | Neversoft & JohnieCanine | [Chart](https://www.enchor.us/chart/fc43561aea9f1d7205acf601494c1774) | `public/songs/a7x/almost-easy/` |
| So Far Away | Nea7x | [Chart](https://www.enchor.us/chart/8f7c5d06af84b00babd82a3ec7000db2) | `public/songs/a7x/so-far-away/` |
| Buried Alive | Dan0whX | [Chart](https://www.enchor.us/chart/b6fe7e46b14ee996b5cf482b25cbf867) | `public/songs/a7x/buried-alive/` |
| Beast and the Harlot | SnoctheSpookBoy | [Chart](https://www.enchor.us/chart/c7e4742f72a2eb6eb55622df1962b764) | `public/songs/a7x/beast-and-the-harlot/` |
| Seize the Day | Nea7x | [Chart](https://www.enchor.us/chart/15c479facb69844309f46ebbdc848880) | `public/songs/a7x/seize-the-day/` |

Setiap folder berisi audio asli `song.opus`, salinan MP3 untuk pemutaran browser, `notes.chart`,
`song.ini`, dan `album.jpg`. Paket dengan stem terpisah (Almost Easy, So Far Away, Beast and the Harlot) menyimpan
semua stem asli; MP3-nya merupakan gabungan stem agar vokal dan seluruh instrumen terdengar.
Semua lagu otomatis muncul di Song Selection jika `song.mp3` tersedia.
Jika file lokal tidak tersedia pada checkout lain, lagu tidak ditampilkan.

Game menggunakan timestamp chart asli, lalu mengurangi kepadatan dan mengadaptasi pola ke empat lane.
Seize the Day memakai audio dari paket chart yang sama; MP3 lama tetap tersimpan tanpa diubah.

Paket ini berisi musik komersial, bukan lagu bebas lisensi. Paket baru Beast and the Harlot di-ignore Git;
jangan sertakan paket ini saat deploy karena semua isi `public/` tetap dapat disajikan oleh Next.js.
MP3 Seize the Day yang sudah dilacak Git sebelumnya tetap perlu dikeluarkan dari distribusi publik.

### Paket rock Indonesia lokal

| Lagu | Artis | Charter | Halaman sumber | Folder lokal |
|---|---|---|---|---|
| Melompat Lebih Tinggi | Sheila On 7 | R.Bayu.F | [Chart](https://www.enchor.us/chart/a14f00a33f90240de30722663b96c00f) | `public/songs/indonesia/melompat-lebih-tinggi/` |
| Mungkin Nanti (Alexandria Soundtrack) | Peterpan | Niv47 | [Chart](https://www.enchor.us/chart/b3755679ce42529bbbae20ed2a0521ff) | `public/songs/indonesia/mungkin-nanti/` |
| Beraksi | Kotak | Niv47 | [Chart](https://www.enchor.us/chart/7f44839e74a2aa44764f4f51effde823) | `public/songs/indonesia/beraksi/` |

Audio sudah terdaftar di Song Selection. Mungkin Nanti dan Beraksi memiliki stem terpisah yang
digabung menjadi `song.mp3`; chart aslinya berformat `notes.mid`. Melompat Lebih Tinggi memakai
`notes.chart`. Semua timestamp chart ini sekarang digunakan oleh game.

Folder `public/songs/indonesia/` di-ignore Git. Jangan sertakan musik komersial dalam deploy publik
tanpa hak distribusi yang sesuai. Metadata, sampul, chart, dan audio asli disimpan lokal bersama MP3.

Dari daftar 10 lagu yang diminta, 8 sudah tersedia. Dewa 19 — Separuh Nafas dan Nidji — Hapus Aku
belum ditemukan dalam pencarian katalog Chorus Encore maupun pencarian web. Keduanya belum
ditambahkan ke pilihan lagu. Jika punya MP3-nya, gunakan tombol impor untuk bermain dengan not otomatis.

### Koleksi lagu osu!

15 lagu pilihan sudah tersedia lokal di `public/songs/osu/`, termasuk FREEDOM DiVE,
Blue Zenith, Galaxy Collapse, dan No title. Pilih genre **osu! Collection** di Song Selection.
Daftar lengkap, sumber paket, dan format chart ada di [sumber lagu osu!](docs/osu-song-sources.md).
Audio dan timestamp chart asli sudah digunakan oleh game. Paket tidak
boleh disertakan dalam deploy publik tanpa hak distribusi yang sesuai.

## Beatmap

27 lagu lokal menggunakan chart asli `.chart`, `.mid`, atau `.osu`, diproses oleh
`node --experimental-strip-types scripts/prepare-beatmaps.ts` (membutuhkan ffprobe).
Hasilnya ada di `public/beatmaps/` dan registry `lib/authored-charts.ts`. Game memakai timestamp
tersebut, bukan hasil deteksi lonjakan volume. `buildChart` mengurangi kepadatan tanpa menggeser
waktu awal not, merangkum chord menjadi satu cubitan, dan mengadaptasi pola ke empat lane.
Tiga lagu synth menggunakan event komposisinya sendiri. Impor MP3 tanpa chart tetap memakai
analisis otomatis dan ditandai **Not otomatis** di Song Selection.

Lihat [audit per lagu](docs/song-sync-audit.md) untuk sumber, hasil pemeriksaan, dan batas validasi.
Jalankan `make test` setelah perubahan parser atau beatmap.

Semua difficulty memakai toleransi yang sama: Perfect ±180 ms, Great ±300 ms, Good ±420 ms,
dan penalti miss 5 HP. Hard menargetkan 2,8 not/detik dengan laju not 1,4×; Expert 4 not/detik
dengan laju 1,85×; Hell 6 not/detik dengan laju 2,5×. Laju ini dikalikan pengaturan kecepatan not,
tanpa mempercepat audio. Jumlah not aktual mengikuti kandidat yang terdeteksi pada lagu.
Hold di level tinggi dipersingkat agar tersedia ruang untuk lebih banyak not.

## Efek suara

Semua SFX disintesis di `audio.sfx()` (`lib/audio.ts`). Untuk ganti dengan file, decode sekali lalu putar ke `sfxBus`.

## Belum ada

- Chord (dua not barengan): dua cubitan sekaligus belum bisa dideteksi andal.
- Beatmap lagu impor berbasis hentakan volume, bukan grid beat. BPM-nya perkiraan.
- Belum ada editor beatmap, leaderboard online, atau dukungan mobile.
