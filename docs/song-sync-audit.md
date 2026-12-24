# Audit sinkronisasi lagu — 24 Desember 2026

Masalah sebelumnya: semua file audio lokal melewati `decodeAndAnalyze`, sehingga chart yang
sudah tersedia diabaikan. Not dipilih dari perubahan volume, bukan timestamp chart lagu.

Sekarang 27 lagu lokal memakai timestamp chart asli. Ketiga lagu synth memakai event
komposisinya sendiri. `buildChart` hanya menyaring dan mengadaptasi not; waktu awal not
tetap salah satu timestamp sumber, tanpa kuantisasi ke BPM perkiraan.

## Pemeriksaan per lagu

Tabel di bawah berasal dari pemeriksaan otomatis, bukan klaim sudah mendengarkan setiap lagu.
Pemeriksaan membandingkan MP3 yang dimainkan dengan audio asli atau gabungan stem paket.
Lag diukur pada envelope 10 ms, secara keseluruhan dan tiga bagian lagu; korelasi bagian
terendah adalah 0.9909. Ini memeriksa pergeseran akibat encoding/mixing, bukan akurasi musikal
buatan charter atau latensi perangkat pemain.

| Lagu | Sumber timing | Momen musik | Awal–akhir not (detik) | Lag audio | Korelasi |
|---|---|---:|---:|---:|---:|
| Afterlife | .chart ExpertSingle | 1621 | 2.209–338.256 | 0 ms | 0.9995 |
| Almost Easy | .chart ExpertSingle | 1113 | 2.751–233.487 | 0 ms | 0.9994 |
| Bat Country | .chart ExpertSingle | 1322 | 2.017–305.377 | 0 ms | 0.9993 |
| Beast and the Harlot | .chart ExpertSingle | 1728 | 4.600–334.806 | 0 ms | 0.9993 |
| Buried Alive | .chart ExpertSingle | 1667 | 2.571–402.000 | 0 ms | 0.9995 |
| Hail to the King | .chart ExpertSingle | 972 | 4.068–296.695 | 0 ms | 0.9994 |
| Nightmare | .chart ExpertSingle | 1444 | 2.567–360.259 | 0 ms | 0.9994 |
| Seize The Day | .chart ExpertSingle | 1201 | 2.308–329.736 | 0 ms | 0.9991 |
| So Far Away | .chart ExpertSingle | 543 | 6.118–326.301 | 0 ms | 0.9994 |
| Beraksi | MIDI PART GUITAR 96 | 615 | 4.528–204.057 | 0 ms | 0.9994 |
| Melompat Lebih Tinggi | .chart ExpertSingle | 926 | 2.908–197.008 | 0 ms | 0.9995 |
| Mungkin Nanti (Alexandria Soundtrack) | MIDI PART GUITAR 96 | 990 | 7.463–325.964 | 0 ms | 0.9997 |
| Blue Zenith | osu! mode 0 | 1970 | 2.234–248.234 | 0 ms | 0.9988 |
| Airman ga Taosenai | osu! mode 1 | 1649 | 3.650–220.700 | 0 ms | 0.9995 |
| Crossing Field | MIDI PART GUITAR 96 | 1024 | 4.194–240.003 | 0 ms | 0.9991 |
| Hatsune Miku no Shoushitsu | osu! mode 0 | 547 | 25.967–142.529 | 0 ms | 0.9981 |
| Everything Will Freeze | .chart ExpertSingle | 1425 | 3.000–194.000 | 0 ms | 0.9992 |
| Exit This Earth's Atomosphere | osu! mode 2 | 2246 | 1.979–328.097 | 0 ms | 0.9989 |
| Freedom Dive | MIDI PART GUITAR 96 | 3258 | 6.094–261.000 | 0 ms | 0.9989 |
| Future Candy | .chart ExpertSingle | 1402 | 2.667–207.333 | 0 ms | 0.9991 |
| Galaxy Collapse | osu! mode 3 | 3398 | 0.013–401.630 | 0 ms | 0.9992 |
| Genryuu Kaiko | osu! mode 0 | 1040 | 1.950–301.602 | 0 ms | 0.9982 |
| Kyouran Hey Kids!! | .chart ExpertSingle | 1487 | 2.000–246.859 | 0 ms | 0.9993 |
| No title | osu! mode 0 | 1073 | 2.486–214.886 | 0 ms | 0.9996 |
| The Big Black | osu! mode 0 | 744 | 6.966–138.523 | 0 ms | 0.9955 |
| Through The Fire and Flames | .chart ExpertSingle | 3953 | 2.260–439.312 | 0 ms | 0.9992 |
| Yomi yori Kikoyu, Koukoku no Tou to Honoo no Shoujo. | .chart ExpertSingle | 3142 | 1.132–485.531 | 0 ms | 0.9990 |

## Validasi dan batas

- Semua 27 audio cocok dengan sumber paketnya; lag keseluruhan dan sampel bagian ≤20 ms.
- Semua awal not berada dalam durasi audio yang dimainkan.
- Kelima difficulty mempertahankan timestamp sumber; chord disederhanakan menjadi satu input.
- Seize the Day sekarang memakai pasangan audio/chart [Nea7x](https://www.enchor.us/chart/15c479facb69844309f46ebbdc848880). MP3 standalone lama tidak diubah.
- Neon Drift, Glass Circuit, dan Pixel Overdrive menggunakan event komposisi asli.
- Impor lewat tombol tanpa chart masih dianalisis otomatis dan diberi label **Not otomatis**.
- Chart yang hilang/rusak pada lagu terdaftar menampilkan error, tidak diam-diam diganti analisis volume.
- Skor lama masih disimpan; jumlah/pola not baru berbeda sehingga skor lama tidak langsung sebanding.

## Pemeriksaan Chrome

Chrome berhasil mendekode 27 MP3, mengambil chart pasangannya, dan memvalidasi timestamp
terhadap durasi audio hasil decode. Song Selection kemudian dibuka dan setiap satu dari
30 lagu dipilih: 27 menampilkan **Chart lagu**, tiga synth menampilkan **Komposisi asli**,
semuanya memiliki not. Hasil dicatat di `public/beatmaps/browser-audit.json`.

26 tes dan pemeriksaan TypeScript lolos. Pemutaran tidak dinilai dengan mendengarkan setiap
lagu; pemeriksaan ini membuktikan jalur data, timeline audio, dan pemakaian chart asli.

## Jalankan ulang

```sh
node --experimental-strip-types scripts/prepare-beatmaps.ts
python3 scripts/audit-song-audio.py  # membutuhkan numpy dan ffmpeg
make test
```

Hasil mesin: `public/beatmaps/audit.json` dan `public/beatmaps/audio-audit.json`.
Parser diuji untuk perubahan tempo MIDI/.chart, sustain melintasi tempo, running status MIDI,
timestamp absolut osu!, slider velocity, dan pelestarian timestamp di setiap difficulty.

Dokumentasi format: [osu!](https://osu.ppy.sh/wiki/en/Client/File_formats/osu_(file_format)),
[guitar chart](https://thenathannator.github.io/GuitarGame_ChartFormats/Chart-File-Formats/chart-format/Format-Overview/).
