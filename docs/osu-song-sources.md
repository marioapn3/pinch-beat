# Koleksi lagu osu! lokal

15 lagu yang diminta sudah diunduh ke `public/songs/osu/` dan didaftarkan lewat
`lib/osu-songs.ts`. Pilih filter **osu! Collection** di Song Selection. Lagu hanya muncul jika
`song.mp3` lokal tersedia. Paket audio dan chart di folder ini di-ignore Git.

| Lagu | Artis | Pembuat chart/map | Sumber | Folder |
|---|---|---|---|---|
| Freedom Dive | Xi | Ghostbyob, atupomaruru | [Sumber](https://www.enchor.us/chart/fcbf94070f4e209e56fcd130cfbba68c) | `freedom-dive/` |
| Through The Fire and Flames | Dragonforce | MrOriginalityCH | [Sumber](https://www.enchor.us/chart/8d84952963e7ed46a593d3e6877a19aa) | `through-the-fire-and-flames/` |
| Kyouran Hey Kids!! | THE ORAL CIGARETTES | 3-UP | [Sumber](https://www.enchor.us/chart/9a566a2bc66ed7ff7df43cf6210f5cfa) | `kyouran-hey-kids/` |
| Crossing Field | LiSA | Ghostbyob | [Sumber](https://www.enchor.us/chart/a73aad6fc25ab96fb272e3d73e302ff1) | `crossing-field/` |
| Future Candy | YUC'e | Hodor1355 | [Sumber](https://www.enchor.us/chart/490aa1f024a716f3eda464ba2861986f) | `future-candy/` |
| Exit This Earth's Atomosphere | Camellia | Spectator | [Sumber](https://osu.ppy.sh/beatmapsets/2528654) | `exit-this-earths-atomosphere/` |
| Everything Will Freeze | UNDEAD CORPORATION | Joebenitus | [Sumber](https://www.enchor.us/chart/9789b5cbfd13578a81854afe0d517173) | `everything-will-freeze/` |
| Yomi yori Kikoyu, Koukoku no Tou to Honoo no Shoujo. | Imperial Circus Dead Decadence | Burst76 | [Sumber](https://www.enchor.us/chart/e03ad4908f6242de753ab28e44aef700) | `yomi-yori/` |
| Genryuu Kaiko | Halozy | pkk | [Sumber](https://osu.ppy.sh/beatmapsets/331150) | `genryuu-kaiko/` |
| Hatsune Miku no Shoushitsu | Hatsune Miku | DJPop | [Sumber](https://osu.ppy.sh/beatmapsets/8284) | `disappearance-of-hatsune-miku/` |
| The Big Black | The Quick Brown Fox | Blue Dragon | [Sumber](https://osu.ppy.sh/beatmapsets/41823) | `the-big-black/` |
| Blue Zenith | xi | Asphyxia | [Sumber](https://osu.ppy.sh/beatmapsets/292301) | `blue-zenith/` |
| Airman ga Taosenai | Team.Nekokan | [-E S I A-] | [Sumber](https://osu.ppy.sh/beatmapsets/2067580) | `cant-defeat-airman/` |
| Galaxy Collapse | Kurokotei | Mat | [Sumber](https://osu.ppy.sh/beatmapsets/400078) | `galaxy-collapse/` |
| No title | Reol | Sakaue Nachi | [Sumber](https://osu.ppy.sh/beatmapsets/388782) | `no-title/` |

Tujuh paket berasal dari Chorus Encore; delapan paket osu! diunduh dari mirror publik Sayobot,
dengan halaman osu! asli tercantum di tabel. `Airman ga Taosenai` adalah judul Jepang untuk
lagu yang diminta sebagai **Can't Defeat Airman**. `Hatsune Miku no Shoushitsu` adalah
**The Disappearance of Hatsune Miku**; paket yang tersedia memakai versi pendek sekitar 2:31.
Lagu Camellia menggunakan versi asli, bukan remix.

Paket Clone Hero menyimpan `song.ini`, chart asli (`notes.chart` atau `notes.mid`), dan audio asli.
Paket osu! menyimpan file `.osu`, audio asli bernama `original.*`, dan gambar latar jika tersedia.
Semua paket menyediakan `song.mp3` untuk game; stem terpisah digabung menjadi audio lengkap.
Sampul bawaan digunakan jika paket tidak menyertakan gambar.

**Gameplay menggunakan timestamp chart asli**, diadaptasi ke empat lane dan kepadatan tiap difficulty.
Lihat [audit sinkronisasi per lagu](song-sync-audit.md). Paket ini bukan satu dataset berlisensi terbuka;
jangan sertakan musik dalam deploy publik tanpa hak distribusi yang sesuai. Git ignore
tidak mencegah Next.js menyajikan file di `public/`.
