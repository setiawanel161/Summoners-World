# Paper Test 8v8 — Menara Hex

**Versi:** 1.1 — rangkuman terpadu
**Metode:** Simulasi manual di atas kertas; tanpa kode dan tanpa randomisasi
**Status:** Full-match 8v8 dari deployment diuji pada tiga kebijakan tetap (tanpa, satu, dan dua interceptor), dua HP crystal, serta starter dicerminkan; bukan pencarian strategi bebas

## Hasil terpadu untuk owner

Rangkaian ini mencakup serangan crystal terbuka, rush melawan perimeter, pertahanan pasif, counterattack, perbandingan team-turn/aktivasi unit bergantian, HP crystal 32/48/64, pertukaran pihak pertama, dan gerakan pembuka 8v8 pada peta axial.

| Temuan utama | Hasil yang tervalidasi | Arti untuk keputusan |
|---|---|---|
| Crystal terbuka | Dengan 4 penyerang legal per sisi, pihak pertama menghancurkan crystal 32 HP pada ronde 3 sebelum fase lawan; crystal pihak pertama tersisa 8 HP. | Inisiatif dapat menentukan match jika jalur crystal terbuka. Memutar pihak pertama antar-match hanya menyeimbangkan seri, bukan match tunggal. |
| Crystal race dan HP | 32/48/64 HP perlu 11/16/22 hit dasar (3 damage). Dengan 4 penyerang legal per sisi tanpa defender menyerang, pihak pertama menang pada ronde 3/4/6—baik team-turn maupun aktivasi bergantian. Delapan hit legal per fase dapat menghancurkan 32/48/64 HP pada ronde 2/2/3. | 32 HP adalah baseline uji yang rapuh, bukan angka final. HP lebih tinggi memperpanjang jendela respons tetapi tidak otomatis menghapus keuntungan pihak pertama. Ini batas tekanan atas, bukan hasil match dengan pertahanan aktif. |
| Full-match dari deployment | Pada crystal-rush 8v8 dengan dua penyerang legal per tim, HP 32 hancur pada fase pertama ronde 8; HP 48 pada fase pertama ronde 10. Membalik pihak pertama membalik pemenang. | Perjalanan dari deployment menunda serangan, tetapi pada kebijakan rush tanpa intersepsi, kedua nilai HP tetap memberi first-mover kemenangan. Ini skenario tekanan, bukan strategi pemula yang representatif. |
| Full-match dengan satu interceptor | Interceptor tiap tim menyerang penyerang lawan yang masuk adjacency. HP 32 berakhir R9; HP 48 mencapai timeout R12. Pihak pertama menang pada keduanya; hasil berbalik saat starter ditukar. | Intersepsi memperlambat rush dan mengurangi selisih, tetapi satu defender belum cukup menghapus first-mover pada kebijakan tetap ini. |
| Full-match dengan dua interceptor | Dua defender fokus mengeliminasi dua attacker lawan, lalu maju ke crystal. HP 32 berakhir R9; HP 48 berakhir R12-A. Pihak pertama menang pada keduanya; hasil berbalik saat starter ditukar. | Counterplay multi-unit memperlambat rush, tetapi eliminasi sebelum fase lawan justru mempertahankan keuntungan team-turn pihak pertama. |
| Counterattack setelah jalur terbuka | Dalam urutan uji team-turn, A berakhir dengan crystal 14/32 sementara B 2/32; penyerang habis ronde 4, lalu A menang lewat timeout. Cermin dengan B mulai membalik pemenang. | Team-turn memperbesar dampak fase pertama ketika unit dapat dieliminasi sebelum mendapat aktivasi. |
| Aktivasi unit bergantian | Pada satu urutan attrition yang diuji, kedua crystal berakhir setara: 2/2, 18/18, atau 34/34 untuk HP awal 32/48/64; semua penyerang habis dan hasilnya draw. | Respons posisi meningkat, tetapi draw bergantung pada urutan aksi/target uji. Aktivasi bergantian bukan solusi universal untuk first-mover pada crystal race. |
| Rush/perimeter | Attacker menang sekitar ronde 7 jika defender hanya mempertahankan ring dan tidak menyerang balik; dua perimeter yang sama-sama pasif draw pada ronde 12. | Defender harus memakai posisi untuk memblokir sekaligus mencari counterplay; bertahan pasif dapat membuat match buntu. |
| Peta pembuka 8v8 | Ronde pembuka koordinat menunjukkan team-turn membentuk garis depan sebelum respons; aktivasi bergantian memberi lawan kesempatan merebut hex yang diperebutkan dan merespons dengan screen. Tidak ada damage ronde pertama. | Ini bukti perbedaan tempo/posisi, bukan bukti pemenang atau balance penuh. |

**Kesimpulan:** tidak ada model aktivasi yang menang di semua skenario. Team-turn konsisten dengan aturan yang sudah disetujui dan mendukung rencana aksi satu tim, tetapi berisiko memberi snowball saat jalur crystal terbuka. Aktivasi bergantian memberi respons lebih cepat, tetapi dapat menghasilkan draw dalam attrition dan tetap tidak menjamin keadilan pada crystal race.

**Rekomendasi director:** pertahankan team-turn sebagai aturan kerja prototipe; jangan mengunci HP crystal final dari paper test. Jadikan 48 HP kandidat pembanding terhadap baseline 32, dan tetap uji 64 bila match masih terlalu cepat. Sebelum menilai balance, vertical slice perlu menguji pergerakan, blocking, serangan balik, dan aturan LOS pada match yang dapat dimainkan.

**Batas keandalan:** dua percobaan action log lama tidak lolos audit dan dikecualikan. Tiga full-match baru memakai crystal-rush dengan nol, satu, atau dua interceptor; dua interceptor fokus pada attacker yang ditetapkan, lalu maju ke crystal setelah target gugur. Unit cadangan memilih Tahan/Pass. Validator sementara mengaudit koordinat, jalur gerak, occupancy, range, dan LOS supercover pada pembuka serta jalur lanjutan; jejak damage dan kondisi akhir dihitung manual. Ini bukan kode game atau simulator strategi. Hasilnya bukan strategi optimal atau pencarian semua opsi pertahanan. Skill, elemen, role-specific stats, reward campaign, dan hasil draw campaign tidak diuji.

## Ringkasan owner

Objective crystal bekerja sebagai fokus taktis, tetapi tiga risiko perlu diuji ulang:

1. Giliran satu tim penuh memungkinkan defender membunuh penyerang lawan sebelum lawan mendapat aktivasi.
2. Jika crystal terbuka, pihak pertama dapat memperoleh keunggulan damage yang menentukan.
3. Jika kedua tim hanya membentuk perimeter dan tidak maju, hasilnya dapat menjadi draw pada ronde 12.

Baseline unit 10 HP, damage 3, dan crystal 32 HP memungkinkan satu fase penuh memberi hingga 24 damage jika semua delapan serangan legal mengenai crystal. Karena itu crystal 32 HP hanya menahan sedikit lebih dari satu fase serangan penuh. Nilai 32 tetap baseline; iterasi 0.4 juga membandingkannya dengan crystal 48 dan 64 HP.

| HP crystal | Hit untuk menghancurkan (3 damage/hit) | Fase penuh 8 hit (24 damage/fase) |
|---:|---:|---:|
| 32 | 11 | 2 |
| 48 | 16 | 2 |
| 64 | 22 | 3 |

Jika hanya empat unit yang memiliki line of sight, satu fase memberi 12 damage; crystal 32/48/64 HP masing-masing perlu 3/4/6 fase seperti itu.

Iterasi 0.4 sudah membandingkan HP 32/48/64 pada dua model aktivasi dan menukar pihak pertama. Dalam snapshot jalur terbuka tersebut, team-turn tetap memberi kemenangan tie-break kepada pihak pertama pada ketiga HP; aktivasi bergantian berakhir draw. Tes berikutnya yang bernilai adalah menguji bagaimana pergerakan dan blocking menciptakan snapshot itu.

Iterasi 0.5 menambahkan micro-test pembuka dengan koordinat axial 8v8. Di ronde pertama, aktivasi bergantian memberi lawan kesempatan mengklaim hex choke sebelum aktivasi unit kedua; team-turn memungkinkan pemain pertama memindahkan dua unit sebelum lawan merespons. Tidak ada crystal yang terkena dalam dua ronde uji ini.

Iterasi 0.6 mengaktifkan seluruh roster pada ronde pembuka: empat attacker bergerak maju dan empat defender membentuk screen. Tidak ada damage ronde pertama, tetapi aktivasi bergantian memungkinkan defender bergerak setelah melihat posisi attacker lawan.

## Setup dry run

### Aturan yang dipakai

- 8 unit per tim; setiap unit bertindak satu kali dalam fase tim.
- Satu aktivasi adalah bergerak atau menyerang; unit tidak dapat bergerak lalu menyerang.
- Urutan tetap sepanjang match; pihak yang mulai ditukar di match pembanding.
- Unit dapat menyerang crystal dengan serangan dasar jika range dan line of sight terbuka.
- Unit dan terrain memblokir serangan langsung.
- Unit boleh memilih Tahan/Pass tanpa efek tambahan.
- AoE, skill aktif, elemen, bintang, level, biaya energi, dan terrain sulit tidak dipakai dalam dry run ini.
- 12 ronde; crystal dengan HP persentase lebih tinggi menang, seri berarti draw.

### Asumsi penyederhanaan

- Papan simetris berbentuk radius 5; crystal berada di sisi yang berlawanan, berjarak sekitar 8 hex.
- Kedua tim memakai unit uji setara: 10 HP, movement 3 hex, range serangan 3 hex, damage 3.
- Perimeter crystal memakai enam hex yang bersebelahan. Dua unit lain dapat menjadi cadangan atau menyerang dari belakang.
- Satu unit perlu empat serangan untuk kalah; crystal 32 HP perlu sebelas serangan.
- Angka ini mengisolasi dampak blocking dan team-turn. Dry run ini tidak membuktikan keseimbangan role atau roster.
- Untuk menguji batas atas tekanan, penyerang diasumsikan memiliki range/LOS legal terhadap blocker perimeter. Ini menguntungkan attacker; peta/range aktual dapat mengurangi jumlah serangan legal.
- Penomoran A1–A8 dan B1–B8 dipakai untuk action log. Seluruh defender pada skenario A memilih mempertahankan perimeter dan tidak menyerang balik.

## Skenario

### A — Rush melawan perimeter

| Ronde | Aksi Tim A | Aksi Tim B | Keadaan setelah fase |
|---|---|---|---|
| 1 | A1–A8 bergerak mendekati crystal. Belum ada serangan karena gerak dan serang memakai aktivasi terpisah. | B1–B6 membentuk perimeter; B7–B8 menjadi cadangan. | Crystal A/B: 32/32 HP. |
| 2 | A1–A4 masing-masing menyerang B1 (12 damage total); A5–A8 menyerang B2 (12 total). B1 dan B2 kalah. | B7–B8 mengisi dua celah; unit lain Tahan/Pass. | Perimeter kembali penuh; crystal 32/32. |
| 3 | A1–A4 mengalahkan B3; A5–A8 mengalahkan B4. | B5, B6, B7, B8 Tahan/Pass. | Empat blocker tersisa; dua jalur mulai terbuka; crystal 32/32. |
| 4 | A1–A4 mengalahkan B5; A5–A8 mengalahkan B6. | B7–B8 Tahan/Pass. | Dua blocker tersisa; crystal 32/32. |
| 5 | A1–A4 mengalahkan B7; A5–A8 mengalahkan B8. | Tidak ada unit B tersisa. | Jalur terbuka; crystal 32/32. |
| 6 | A1–A8 menyerang crystal: 24 damage. | Match berakhir setelah kondisi crystal diperiksa. | Crystal B: 8 HP. |
| 7 | A1–A3 menyerang crystal: 9 damage. | Tidak ada fase B. | Crystal B hancur; Tim A menang. |

**Hasil kualitatif:** dalam skenario perimeter murni tanpa serangan balik, crystal hancur pada ronde 7. Ini bukan prediksi match optimal: Tim B sengaja tidak memakai unit perimeter untuk menyerang A, dan attacker diberi range/LOS yang menguntungkan. Action log menunjukkan celah yang dibuka pada fase A tidak dapat ditutup sampai fase B berikutnya.

### B — Serangan terbuka melawan pertahanan tipis

Skenario ini dimulai saat kedua crystal sudah terbuka dan masing-masing pihak memiliki empat penyerang legal dalam range. Empat unit lain pada tiap tim tidak menyerang unit lawan.

| Fase | Aksi | HP crystal A | HP crystal B |
|---|---|---:|---:|
| R1-A | Empat penyerang A memberi 12 damage ke crystal B. | 32 | 20 |
| R1-B | Empat penyerang B memberi 12 damage ke crystal A. | 20 | 20 |
| R2-A | A memberi 12 damage ke crystal B. | 20 | 8 |
| R2-B | B memberi 12 damage ke crystal A. | 8 | 8 |
| R3-A | A memberi 9 damage; crystal B hancur sebelum fase B. | 8 | 0 |

**Hasil kualitatif:** posisi pertama dapat menentukan hasil ketika kedua tim mengabaikan blocker dan fokus pada crystal. Delapan serangan legal penuh memberi hingga 24 damage per fase. Ini mendukung tes crystal HP 48 dan 64 serta pencatatan hasil dengan pihak mulai dibalik.

### C — Perimeter penuh melawan perimeter penuh

Kedua tim mempertahankan crystal, tidak mengirim unit membuka jalur, dan tidak ada skill yang dapat melewati blocker.

**Hasil:** kedua tim memakai Tahan/Pass dan tidak ada crystal yang menerima damage; match berakhir draw pada ronde 12. Ini menunjukkan bahwa draw bisa menjadi hasil aman bila tidak ada insentif campaign yang membedakan hasil menang dan draw.

### D — Perbandingan urutan aktivasi dengan counterattack

Skenario ini mengisolasi dampak urutan giliran setelah jalur crystal terbuka. Tiap tim memiliki empat penyerang (A1–A4/B1–B4) yang dapat menyerang crystal dengan 3 damage dan empat defender (A5–A8/B5–B8) yang dapat menyerang penyerang lawan. Semua unit memiliki 10 HP. Empat serangan fokus mengalahkan satu unit. Defender tidak dapat menyerang crystal. Kedua mode memakai formasi dan target yang sama.

#### Mode 1: fase penuh per tim

Tim A memulai. Semua unit A bertindak sebelum unit B.

| Fase | Aksi | HP crystal A/B setelah fase | Penyerang tersisa A/B |
|---|---|---:|---:|
| R1-A | A1–A4 memberi 12 damage ke crystal B; A5–A8 mengalahkan B1 sebelum B mendapat aktivasi. | 32/20 | 4/3 |
| R1-B | B2–B4 memberi 9 damage ke crystal A; B5–B8 mengalahkan A1. | 23/20 | 3/3 |
| R2-A | A2–A4 memberi 9 damage ke crystal B; A5–A8 mengalahkan B2. | 23/11 | 3/2 |
| R2-B | B3–B4 memberi 6 damage ke crystal A; B5–B8 mengalahkan A2. | 17/11 | 2/2 |
| R3-A | A3–A4 memberi 6 damage ke crystal B; A5–A8 mengalahkan B3. | 17/5 | 2/1 |
| R3-B | B4 memberi 3 damage ke crystal A; B5–B8 mengalahkan A3. | 14/5 | 1/1 |
| R4-A | A4 memberi 3 damage ke crystal B; A5–A8 mengalahkan B4. | 14/2 | 1/0 |
| R4-B | Tidak ada penyerang B tersisa; defender mengalahkan A4 setelah A4 menyerang. | 14/2 | 0/0 |

Kedua crystal lalu bertahan sampai timeout. Pada ronde 12, crystal A memiliki 14/32 HP sementara crystal B 2/32 HP; Tim A menang lewat tie-break HP crystal. A memperoleh keunggulan karena dapat menghabisi B1 sebelum B1 sempat menyerang.

#### Mode 2: satu unit bergantian

Urutan aktivasi bergantian A–B. Tiap penyerang masih sempat menyerang crystal sebelum empat defender lawan menyelesaikan serangan fokus.

| Ronde | Aksi hasil | HP crystal A/B setelah ronde | Penyerang tersisa A/B |
|---|---|---:|---:|
| R1 | A1–A4 dan B1–B4 masing-masing memberi 12 damage. Defender saling mengalahkan A1 dan B1 setelah mereka menyerang. | 20/20 | 3/3 |
| R2 | A2–A4 dan B2–B4 masing-masing memberi 9 damage. Defender mengalahkan A2 dan B2 setelah mereka menyerang. | 11/11 | 2/2 |
| R3 | A3–A4 dan B3–B4 masing-masing memberi 6 damage. Defender mengalahkan A3 dan B3 setelah mereka menyerang. | 5/5 | 1/1 |
| R4 | A4 dan B4 masing-masing memberi 3 damage. Defender mengalahkan kedua penyerang setelah aktivasi mereka. | 2/2 | 0/0 |
| R5–R12 | Kedua tim memakai Tahan/Pass; tak ada unit tersisa yang dapat menyerang crystal. | 2/2 | 0/0 |

Hasilnya draw pada timeout. Dalam model ini, aktivasi bergantian menghilangkan keunggulan HP crystal pihak pertama, tetapi juga menghasilkan draw setelah kedua tim kehilangan semua penyerang crystal.

### E — Sensitivitas HP crystal dan pertukaran pihak pertama

Uji ini memperluas Skenario D untuk melihat apakah hasil aktivasi berubah saat HP crystal dinaikkan dan pihak yang memulai dibalik. Ini adalah **snapshot mid-match pada papan hex radius 5**, bukan simulasi sejak deployment: crystal berada di `(-4, 0)` dan `(4, 0)`, berjarak 8 hex. Empat penyerang tiap tim sudah memiliki range 3 dan garis pandang terbuka ke crystal lawan; empat defender tiap tim memiliki range 3 dan garis pandang ke penyerang lawan. Unit/terrain tidak memblokir jalur legal dalam snapshot ini.

Stats tetap 10 HP/unit dan 3 damage per serangan. Masing-masing tim memakai strategi uji yang sama: penyerang memprioritaskan crystal; defender memfokuskan serangan pada penyerang lawan pertama yang ditentukan. Pada aktivasi bergantian, urutan dalam satu ronde adalah A1, B1, A2, B2, A3, B3, A4, B4, lalu defender berselang-seling; kedua tim memilih penyerang sebelum defender. Dengan demikian setiap penyerang yang hidup mendapat kesempatan menyerang sebelum fokus defender mengeliminasi satu penyerang per sisi. Ini urutan aksi yang konsisten untuk dibandingkan, bukan bukti bahwa ia strategi optimal.

#### Hasil saat Tim A memulai

| Model aktivasi | HP awal crystal | HP akhir crystal A/B | Hasil ronde 12 |
|---|---:|---:|---|
| Team-turn | 32 | 14/2 | A menang lewat persentase HP |
| Team-turn | 48 | 30/18 | A menang lewat persentase HP |
| Team-turn | 64 | 46/34 | A menang lewat persentase HP |
| Satu unit bergantian | 32 | 2/2 | Draw |
| Satu unit bergantian | 48 | 18/18 | Draw |
| Satu unit bergantian | 64 | 34/34 | Draw |

Pada team-turn, empat defender A mengeliminasi satu penyerang B sebelum fase B; pola ini berulang sampai seluruh penyerang habis pada ronde 4. A memberi total 30 damage ke crystal B, sedangkan B memberi 18 damage ke crystal A. Pada urutan bergantian yang diuji, setiap sisi memberi total 30 damage sebelum semua penyerang habis pada ronde 4.

#### Hasil saat Tim B memulai

Karena peta, roster, dan strategi simetris, membalik pihak pertama menukar hasil A/B pada team-turn:

| Model aktivasi | HP awal crystal | HP akhir crystal A/B | Hasil ronde 12 |
|---|---:|---:|---|
| Team-turn | 32 | 2/14 | B menang lewat persentase HP |
| Team-turn | 48 | 18/30 | B menang lewat persentase HP |
| Team-turn | 64 | 34/46 | B menang lewat persentase HP |
| Satu unit bergantian | 32 | 2/2 | Draw |
| Satu unit bergantian | 48 | 18/18 | Draw |
| Satu unit bergantian | 64 | 34/34 | Draw |

**Temuan:** dalam skenario ini, menaikkan HP crystal tidak menghapus keunggulan pihak pertama pada team-turn; ia hanya memperkecil selisih persentase HP. Aktivasi bergantian menghasilkan HP yang setara pada semua nilai yang diuji, tetapi berakhir draw setelah semua penyerang crystal gugur.

**Batas spasial:** peta hex dan legalitas range/LOS dipakai sebagai konteks posisi, tetapi tes ini dimulai setelah jalur serang terbuka. Koordinat tiap unit pada snapshot tidak dicatat, sehingga jalur LOS defender tidak dapat direproduksi secara independen dari action log. Tes ini belum menyimulasikan deployment, pergerakan pembuka, perpindahan defender untuk menutup jalur, atau pilihan target yang berubah sebagai respons. Hasilnya tidak boleh dianggap sebagai uji penuh strategi di seluruh peta.

### F — Micro-test pembuka: perebutan choke tengah

Uji ini memakai papan radius 5, movement 3, tanpa terrain sulit, unit 10 HP, serangan range 3/damage 3. Tujuannya sempit: menguji apakah aktivasi satu unit bergantian mengubah perebutan posisi saat unit berpapasan di tengah. Semua unit hadir sebagai blocker; dua unit per tim aktif maju, enam unit lain memilih Tahan/Pass dan tetap menghalangi hex yang mereka tempati. Ini bukan uji strategi penuh atau komposisi role.

Crystal A berada di `(-4, 0)` dan crystal B di `(4, 0)`. Posisi deployment simetris:

| Tim A | Koordinat | Tim B | Koordinat |
|---|---|---|---|
| A1 | `(-3, 0)` | B1 | `(3, 0)` |
| A2 | `(-3, 1)` | B2 | `(3, -1)` |
| A3 | `(-3, -1)` | B3 | `(3, 1)` |
| A4 | `(-3, 2)` | B4 | `(3, -2)` |
| A5 | `(-4, -1)` | B5 | `(4, 1)` |
| A6 | `(-4, 1)` | B6 | `(4, -1)` |
| A7 | `(-3, -2)` | B7 | `(3, 2)` |
| A8 | `(-2, 0)` | B8 | `(2, 0)` |

Hex `(0, 0)` menjadi choke langsung; unit yang mendudukinya tidak dapat dilalui. A1/A2 dan B1/B2 bergerak ke tengah. Tim lain memilih Tahan/Pass sehingga unitnya menjadi blocker statis. Semua langkah di bawah berjarak paling banyak 3 hex dan menghindari hex yang sudah ditempati.

#### Tim A mulai

| Model | Urutan aktivasi dan gerakan ronde 1 | Posisi setelah ronde 1 |
|---|---|---|
| Team-turn | A1 `(-3,0)→(0,0)`; A2 `(-3,1)→(0,1)`. B1 tidak dapat memakai `(0,0)` atau `(0,1)`, lalu bergerak ke `(1,1)`; B2 bergerak ke `(0,-1)`. | A mengisi `(0,0)` dan `(0,1)`; B berada di `(1,1)` dan `(0,-1)`. |
| Satu unit bergantian | A1 `(-3,0)→(0,0)`; B1 ` (3,0)→(0,1)`; A2 mencoba `(0,1)` tetapi hex itu sudah ditempati, lalu memilih `(0,-1)`; B2 bergerak ke `(1,-1)`. | A mengisi `(0,0)` dan `(0,-1)`; B mengisi `(0,1)` dan `(1,-1)`. |

Pada team-turn, A dapat memindahkan dua unit sebelum B merespons. Pada aktivasi bergantian, B1 mengklaim hex yang hendak dipakai A2, memaksa A2 memilih jalur lain. Ini mengubah bentuk garis depan, bukan langsung memberi damage atau kemenangan.

#### Ronde 2 dan pembalikan pihak pertama

Pada ronde 2 team-turn, A1 bergerak ke `(2,-1)` dan A2 ke `(2,2)`, lalu B1 bergerak ke `(-2,1)` setelah hex `(0,1)` kosong; B2 Tahan/Pass. Pada aktivasi bergantian, A1 menuju `(2,-1)`, B1 menuju `(-2,1)`, lalu A2/B2 Tahan/Pass. Jalur A1 dan B1 legal; pada ronde 3 keduanya memiliki range 3 dan LOS terbuka ke crystal lawan. Ray A2 dari `(2,2)` ke crystal B melewati blocker B3 di `(3,1)`, sehingga A2 tidak memiliki serangan langsung legal ke crystal. Crystal tetap 32/32 setelah dua ronde; serangan pertama baru tersedia pada ronde 3.

Saat Tim B memulai, uji yang sama dicerminkan terhadap pusat papan: pada team-turn B mendapat dua aktivasi gerak sebelum A merespons; pada aktivasi bergantian A dapat mengklaim hex tujuan B2 setelah gerakan pertama B. Hasilnya simetris dan tidak menunjukkan keunggulan intrinsik A atau B; ia menunjukkan **keunggulan urutan aktivasi dalam merebut hex yang diperebutkan**.

**Batas kesimpulan:** defender tidak bergerak untuk memotong jalur dan tidak menyerang; enam unit pasif dipakai hanya sebagai blocker. Uji ini menjawab satu pertanyaan geometri/urutan aktivasi, bukan hasil match. Hasilnya tidak membatalkan temuan first-mover Skenario E dan tidak cukup untuk mengubah model aktivasi.

### G — Ronde pembuka 8v8: maju dan bentuk screen

Uji ini memakai deployment dan stats pada Skenario F, tetapi **semua 8 unit tiap tim mengambil satu aktivasi**. A1–A4/B1–B4 bertindak sebagai attacker yang bergerak maju; A5–A8/B5–B8 bertindak sebagai defender yang membentuk screen. Ini label strategi sementara, bukan batasan role dalam game. Setiap aksi ronde 1 adalah bergerak; serangan tidak dapat dilakukan pada aktivasi yang sama.

#### Team-turn, Tim A mulai

| Unit | Aksi ronde 1 | Tujuan |
|---|---|---|
| A1–A4 | Bergerak ke `(0,0)`, `(0,1)`, `(0,-1)`, `(0,2)` | Menguasai empat hex depan tengah. |
| A5–A8 | Bergerak ke `(-3,-1)`, `(-3,1)`, `(-2,-2)`, `(-1,0)` | Membuat screen di belakang/di samping attacker A. |
| B1–B4 | Bergerak ke `(1,1)`, `(1,-1)`, `(1,2)`, `(1,-2)` | Maju ke garis kedua; hex depan sudah ditempati A. |
| B5–B8 | Bergerak ke `(3,1)`, `(3,-1)`, `(2,2)`, `(2,1)` | Membuat screen di belakang attacker B. |

Semua perpindahan legal dalam movement 3; defender bergerak setelah attacker sekutunya mengosongkan hex awal. Di akhir ronde, belum ada unit yang dapat menyerang crystal: jarak minimum attacker ke crystal lawan masih 4 hex. Tidak ada damage.

#### Aktivasi satu unit bergantian, Tim A mulai

Urutan attacker: `A1, B1, A2, B2, A3, B3, A4, B4`; setelah itu defender A/B bergantian.

| Unit | Aksi ronde 1 | Respons posisi |
|---|---|---|
| A1 | Bergerak ke `(0,0)` | Mengambil choke tengah. |
| B1 | Bergerak ke `(0,1)` | Mengambil hex tujuan awal A2 sebelum A2 aktif. |
| A2 | Bergerak ke `(0,-1)` | Mengubah jalur karena `(0,1)` sudah ditempati. |
| B2 | Bergerak ke `(1,-1)` | Menahan jalur sisi bawah. |
| A3 | Bergerak ke `(0,-2)` | Menghindari unit A2 di `(0,-1)`. |
| B3 | Bergerak ke `(0,2)` | Mengambil hex tujuan awal A4. |
| A4 | Bergerak ke `(-1,3)` | Menghindari B3 di `(0,2)`. |
| B4 | Bergerak ke `(1,-2)` | Maju di sisi bawah. |
| A5–A8 | Bergerak ke `(-1,-1)`, `(-1,1)`, `(-2,-2)`, `(-1,0)` | Screen A; A6 sekarang adjacency ke B1. |
| B5–B8 | Bergerak ke `(1,1)`, `(2,-1)`, `(2,2)`, `(1,0)` | Screen B; B8 sekarang adjacency ke A1. |

Semua destinasi berbeda, berada di papan, dan dapat dicapai dalam movement 3. Berbeda dari team-turn, kedua tim memperoleh kesempatan mengubah screen setelah melihat posisi attacker lawan. Tidak ada serangan pada ronde ini karena semua unit memakai aktivasi untuk bergerak; crystal tetap 32/32.

#### Hasil dan pembalikan pihak pertama

Team-turn menghasilkan garis depan yang lebih seragam untuk pihak pertama, sementara aktivasi bergantian menghasilkan garis yang lebih bercampur dan memberi defender kesempatan merapat pada attacker di ronde yang sama. Pada ronde berikutnya A6/B8 dapat menyerang attacker lawan yang bersebelahan jika target masih berada di hex itu dan LOS legal. Ronde pembuka belum menunjukkan siapa yang menang: belum ada damage, unit gugur, atau perubahan HP crystal.

Jika Tim B memulai, cerminkan setup dan urutan terhadap pusat papan: hasil posisi bertukar A/B. Karena strategi dan stats simetris, uji ini tidak menunjukkan keuntungan intrinsik salah satu sisi; ia menguji trade-off **formasi tim penuh versus respons posisi lebih cepat**.

**Batas kesimpulan:** target unit tidak dipilih untuk diserang pada ronde pembuka karena semua aktivasi dipakai bergerak. Ronde kedua, counterattack, keputusan target, dan hasil timeout belum disimulasikan. Uji ini memperbaiki aspek geometri deployment, tetapi bukan paper test match lengkap.

### H — Full-match 8v8 dari deployment: crystal-rush

Ini menuntaskan satu full-match yang dapat direproduksi dari deployment pada dua nilai HP crystal yang telah disetujui untuk uji (32 dan 48), lalu dicerminkan dengan pihak pertama ditukar. Tujuannya mengukur waktu tempuh menuju jalur tembak dan tekanan first-mover pada kebijakan rush objektif sederhana. Ini bukan uji strategi responsif: kedua pemain fokus pada crystal, sedangkan unit cadangan memilih Tahan/Pass dan tidak melakukan intersepsi.

#### Setup

- Papan radius 5; crystal A di `(-4,0)` dan crystal B di `(4,0)`.
- Semua unit memiliki 10 HP, movement 3, serangan dasar range 3 dan damage 3.
- Deployment uji simetris; zona A berada di sisi `q` negatif dan zona B di sisi `q` positif. Dua penyerang per tim maju, enam unit cadangan tetap di sisi belakang.
- A1–A2 dan B1–B2 selalu memprioritaskan crystal lawan, bukan menyerang satu sama lain. A3–A8 dan B3–B8 memilih Tahan/Pass. Kebijakan ini sengaja mengisolasi crystal-rush tanpa intersepsi.

| Unit | Koordinat awal | Unit | Koordinat awal |
|---|---|---|---|
| A1 | `(-3,0)` | B1 | `(3,0)` |
| A2 | `(-3,3)` | B2 | `(3,-3)` |
| A3–A8 | `(-5,0)` sampai `(-5,5)` | B3–B8 | `(5,0)` sampai `(5,-5)` |

Kedua crystal, seluruh unit, dan seluruh destinasi berada di papan dan tidak menempati hex yang sama.

#### Action log bersama untuk sisi A mulai

| Fase | Aksi legal | HP crystal A/B, HP awal 32 | HP crystal A/B, HP awal 48 |
|---|---|---:|---:|
| R1-A | A1 `(-3,0)→(0,0)`; A2 `(-3,3)→(0,3)`; A3–A8 Tahan/Pass. | 32/32 | 48/48 |
| R1-B | B1 `(3,0)→(0,1)`; B2 `(3,-3)→(0,-3)`; B3–B8 Tahan/Pass. | 32/32 | 48/48 |
| R2-A | A1 `(0,0)→(1,0)`; A2 `(0,3)→(1,3)`; cadangan Tahan/Pass. | 32/32 | 48/48 |
| R2-B | B1 `(0,1)→(-1,0)` lewat `(0,0)` yang sudah dikosongkan A1; B2 `(0,-3)→(-1,-3)`; cadangan Tahan/Pass. | 32/32 | 48/48 |
| R3-A lalu R3-B | A1 dan A2 masing-masing menyerang sekali; lalu B1 dan B2 masing-masing menyerang sekali. Total 6 damage per fase tiap tim. | 26/26 | 42/42 |
| R4-A lalu R4-B | Pola serangan sama. | 20/20 | 36/36 |
| R5-A lalu R5-B | Pola serangan sama. | 14/14 | 30/30 |
| R6-A lalu R6-B | Pola serangan sama. | 8/8 | 24/24 |
| R7-A lalu R7-B | Pola serangan sama. | 2/2 | 18/18 |
| R8-A | Untuk HP 32, A1 memberi hit pertama dan menghancurkan crystal B sebelum B mendapat fase. Match berakhir. | 2/0 | — |
| R8-A lalu R8-B | Untuk HP 48, kedua tim memberi 6 damage. | — | 12/12 |
| R9-A lalu R9-B | Kedua tim memberi 6 damage. | — | 6/6 |
| R10-A | A1 dan A2 masing-masing memberi 3 damage; crystal B hancur sebelum fase B. Match berakhir. | — | 6/0 |

#### Hasil dan audit

| HP awal crystal | Pihak pertama | Hasil | HP crystal pemenang saat match berakhir |
|---:|---|---|---:|
| 32 | A | A menang pada R8-A; B tidak mendapat fase R8. | 2/32 |
| 48 | A | A menang pada R10-A; B tidak mendapat fase R10. | 6/48 |
| 32 | B | Hasil cermin: B menang pada R8-B. | 2/32 |
| 48 | B | Hasil cermin: B menang pada R10-B. | 6/48 |

Audit geometri sementara memeriksa jalur langkah demi langkah, movement range, occupancy, batas papan, jarak serang, dan LOS supercover. Semua empat serangan pembuka memiliki range 3 dan LOS terbuka; setelah R2 tidak ada unit bergerak lagi, sehingga geometri serangan tetap sama. Cadangan terdekat berjarak 4 hex dari penyerang lawan pada posisi tembak, di luar range dasar. Tidak ada unit yang menerima damage; HP semua unit tetap 10. Simulasi damage dan kondisi berhenti dihitung manual.

**Interpretasi terbatas:** crystal 48 HP menambah dua ronde dibandingkan 32 HP, tetapi tidak menghilangkan keuntungan pihak pertama dalam rush tanpa intersepsi. Ini bukan bukti bahwa pemain pemula akan memilih kebijakan tersebut atau bahwa 48 HP adalah angka final. Pertahanan multi-unit dengan perpindahan blocker dan pilihan target yang berubah masih perlu diuji sebelum keputusan balance.

### I — Full-match 8v8 dari deployment: satu interceptor per sisi

Uji ini memakai aturan dan kebijakan crystal-rush Skenario H, tetapi menukar satu unit cadangan per sisi menjadi interceptor. Interceptor bergerak untuk menghadang satu attacker lawan, lalu menyerangnya setiap fase jika masih adjacent. Lima unit lain per sisi memilih Tahan/Pass. Ini menguji respons sederhana dari deployment, bukan formasi atau target switching yang optimal.

#### Deployment dan pembuka

Crystal tetap di `(-4,0)` dan `(4,0)`. Posisi A1, A2, B1, dan B2 sama dengan Skenario H. A3 mulai di `(-3,2)` sebagai interceptor; B3 mulai di `(3,-2)`. A4–A8 mulai di `(-5,0)` sampai `(-5,4)`, dan B4–B8 di `(5,0)` sampai `(5,-4)`.

| Fase | Aksi |
|---|---|
| R1-A | A1 `(-3,0)→(0,0)`; A2 `(-3,3)→(0,3)`; A3 `(-3,2)→(-2,2)`; A4–A8 Tahan/Pass. |
| R1-B | B1 `(3,0)→(0,1)`; B2 `(3,-3)→(0,-3)`; B3 `(3,-2)→(2,-2)`; B4–B8 Tahan/Pass. |
| R2-A | A1 `(0,0)→(1,0)`; A2 `(0,3)→(1,3)`; A3 `(-2,2)→(-1,1)`; A4–A8 Tahan/Pass. |
| R2-B | B1 `(0,1)→(-1,0)` lewat `(0,0)` yang sudah dikosongkan A1; B2 `(0,-3)→(-1,-3)`; B3 `(2,-2)→(1,-1)`; B4–B8 Tahan/Pass. |

Setelah R2, A3 adjacent ke B1 dan B3 adjacent ke A1. Semua empat penyerang masih punya range 3 dan LOS supercover terbuka ke crystal lawan.

#### Action log, A memulai

Urutan pada fase A: A1/A2 menyerang crystal, lalu A3 menyerang B1. Fase B: B1/B2 menyerang crystal, lalu B3 menyerang A1. Setiap serangan unit memberi 3 damage; 4 hit mengalahkan unit 10 HP.

| Fase | Aksi dan perubahan unit | HP crystal A/B (awal 32) | HP crystal A/B (awal 48) |
|---|---|---:|---:|
| R3-A lalu R3-B | Kedua tim masing-masing memberi 6 ke crystal; interceptor memberi 3 ke A1/B1. A1/B1 tersisa 7 HP. | 26/26 | 42/42 |
| R4-A lalu R4-B | Serangan crystal dan intersepsi berulang. A1/B1 tersisa 4 HP. | 20/20 | 36/36 |
| R5-A lalu R5-B | Serangan crystal dan intersepsi berulang. A1/B1 tersisa 1 HP. | 14/14 | 30/30 |
| R6-A lalu R6-B | A memberi 6 ke crystal B; A3 mengalahkan B1 sebelum fase B. B2 memberi 3 ke crystal A; B3 mengalahkan A1 setelah fase A. | 11/8 | 27/24 |
| R7-A lalu R7-B | A2 dan B2 masing-masing memberi 3. | 8/5 | 24/21 |
| R8-A lalu R8-B | A2 dan B2 masing-masing memberi 3. | 5/2 | 21/18 |
| R9-A | A2 menghancurkan crystal B sebelum B mendapat fase. | 5/0 | — |
| R9–R12, masing-masing fase A/B | Pada HP 48, A2/B2 masing-masing terus memberi 3 per fase. Ronde 12 berakhir timeout. | — | 9/6 |

#### Hasil dan audit

| HP awal crystal | Pihak pertama | Hasil |
|---:|---|---|
| 32 | A | A menang R9-A; crystal A tersisa 5/32. |
| 48 | A | Timeout R12; crystal A 9/48 dan B 6/48, A menang lewat persentase HP. |
| 32 | B | Hasil cermin: B menang R9-B; crystal B tersisa 5/32. |
| 48 | B | Timeout R12; crystal B 9/48 dan A 6/48, B menang lewat persentase HP. |

Jalur gerak, occupancy, jarak, LOS serangan crystal, dan adjacency intersepsi lolos audit geometri. Interceptor menyerang target yang bersebelahan; target masih sempat menyerang sampai fase sebelum hit keempat. Pada team-turn, attacker pihak kedua kehilangan aktivasinya di ronde 6, sementara attacker pihak pertama sempat menyerang pada ronde itu. Tidak ada unit lain menerima damage.

**Interpretasi terbatas:** satu interceptor menunda kemenangan crystal 32 dari R8 ke R9 dan membuat HP 48 mencapai timeout, tetapi keunggulan pihak pertama tetap muncul pada strategi tetap yang diuji. Ini menunjukkan bahwa 48 HP dapat membuat hasil lebih sensitif terhadap tie-break, bukan otomatis memperbaiki keseimbangan.

### J — Uji terakhir: full-match 8v8 dengan dua interceptor adaptif

Kedua tim memakai dua attacker untuk menekan crystal dan dua interceptor untuk memburu attacker lawan; empat unit sisanya menjaga posisi dengan Tahan/Pass. Setelah kedua attacker lawan gugur, interceptor maju mengubah fokus ke crystal. Semua unit uji setara (10 HP, movement 3, range 3, damage 3); crystal dan map tetap sama seperti H/I.

#### Deployment dan pembuka

| Unit | Koordinat awal | Unit | Koordinat awal |
|---|---|---|---|
| A1 | `(-3,0)` | B1 | `(3,0)` |
| A2 | `(-3,3)` | B2 | `(3,-3)` |
| A3 | `(-3,2)` | B3 | `(3,-2)` |
| A4 | `(-3,-1)` | B4 | `(3,1)` |
| A5–A8 | `(-5,0)` sampai `(-5,3)` | B5–B8 | `(5,0)` sampai `(5,-3)` |

| Fase | Aksi |
|---|---|
| R1-A | A1 `(-3,0)→(0,0)`; A2 `(-3,3)→(0,3)`; A3 `(-3,2)→(-2,2)`; A4 `(-3,-1)→(-2,-1)`; A5–A8 Tahan/Pass. |
| R1-B | B1 `(3,0)→(0,1)`; B2 `(3,-3)→(0,-3)`; B3 `(3,-2)→(2,-2)`; B4 `(3,1)→(2,1)`; B5–B8 Tahan/Pass. |
| R2-A | A1 `(0,0)→(1,0)`; A2 `(0,3)→(1,3)`; A3 `(-2,2)→(-1,1)`; A4 `(-2,-1)→(-1,-2)`; A5–A8 Tahan/Pass. |
| R2-B | B1 `(0,1)→(-1,0)` lewat `(0,0)` yang sudah dikosongkan A1; B2 `(0,-3)→(-1,-3)`; B3 `(2,-2)→(1,-1)`; B4 `(2,1)→(1,2)`; B5–B8 Tahan/Pass. |

Di akhir R2, A3/A4 masing-masing adjacent ke B1/B2, dan B3/B4 adjacent ke A1/A2. Semua attacker punya range 3 dan LOS supercover terbuka ke crystal; seluruh serangan intersepsi berjarak 1.

#### Action log, A memulai

Pada R3–R6, attacker menyerang crystal dan interceptor fokus pada attacker yang ditugaskan. Hit keempat mengalahkan target 10 HP. Sesudah target gugur, interceptor bergerak menuju crystal: pada R7 A3/A4 menuju `(1,0)` dan `(1,-2)`, B3/B4 menuju `(-1,0)` dan `(-1,2)`. Pada R8 A3/B3 menyerang crystal, sementara A4/B4 bergerak ke `(2,-1)` dan `(-2,1)`; semua interceptor dapat menyerang crystal mulai R9.

| Fase | Aksi dan perubahan unit | HP crystal A/B (awal 32) | HP crystal A/B (awal 48) |
|---|---|---:|---:|
| R3-A lalu R3-B | Kedua tim masing-masing memberi 6 ke crystal dan 3 ke dua attacker lawan. A1/A2/B1/B2 tersisa 7 HP. | 26/26 | 42/42 |
| R4-A lalu R4-B | Pola serangan sama; attacker tersisa 4 HP. | 20/20 | 36/36 |
| R5-A lalu R5-B | Pola serangan sama; attacker tersisa 1 HP. | 14/14 | 30/30 |
| R6-A lalu R6-B | A memberi 6 damage ke crystal B dan mengalahkan B1/B2 sebelum fase B. B tidak menyerang crystal; B3/B4 mengalahkan A1/A2 setelah fase A. | 14/8 | 30/24 |
| R7-A lalu R7-B | Interceptor bergerak menuju jalur tembak; tidak ada damage. | 14/8 | 30/24 |
| R8-A lalu R8-B | A3 dan B3 masing-masing memberi 3 ke crystal; A4/B4 bergerak ke posisi tembak. | 11/5 | 27/21 |
| R9-A | Untuk HP 32, A3/A4 memberi 6 damage dan menghancurkan crystal B. Untuk HP 48, A memberi 6 damage. | 11/0 | 27/15 |
| R9-B | Untuk HP 48, B memberi 6 damage. | — | 21/15 |
| R10-A lalu R10-B | Kedua tim masing-masing memberi 6 damage. | — | 15/9 |
| R11-A lalu R11-B | Kedua tim masing-masing memberi 6 damage. | — | 9/3 |
| R12-A | A3 memberi hit pertama dan menghancurkan crystal B. Match berakhir sebelum fase B. | — | 9/0 |

#### Hasil dan audit

| HP awal crystal | Pihak pertama | Hasil |
|---:|---|---|
| 32 | A | A menang R9-A; crystal A tersisa 11/32. |
| 48 | A | A menang R12-A; crystal A tersisa 9/48. |
| 32 | B | Hasil cermin: B menang R9-B; crystal B tersisa 11/32. |
| 48 | B | Hasil cermin: B menang R12-B; crystal B tersisa 9/48. |

Validator sementara memeriksa deployment, jalur gerak R1–R2, langkah setelah intersepsi, occupancy, jarak, LOS supercover untuk serangan crystal dan unit, serta kondisi posisi tembak akhir. Damage dihitung manual. Unit cadangan tetap pasif, dan kedua interceptor mengikuti target fokus yang ditentukan; uji ini bukan simulasi strategi bebas.

**Temuan:** dua interceptor aktif berhasil menghentikan kedua attacker lawan, tetapi karena A memulai, A mendapat serangan crystal pada R6 sebelum attacker-nya sendiri gugur. Keuntungan fase itu tetap terbawa sampai menang pada kedua HP. HP 48 memperpanjang match hingga R12, tetapi tidak menghapus first-mover advantage dalam trace ini.

## Ringkasan skenario

| Skenario | Hasil dry run | Implikasi |
|---|---|---|
| Rush melawan perimeter pasif | Crystal hancur sekitar ronde 7 | Defender dapat menahan serangan dengan ring, tetapi setelah celah terbuka attacker dapat memakai sisa aktivasi pada fase yang sama. |
| Empat penyerang legal per sisi, crystal terbuka | Pihak yang memulai dapat menang sekitar ronde 3 | First-mover advantage besar ketika kedua tim fokus pada crystal. |
| Perimeter penuh melawan perimeter penuh | Draw pada ronde 12 | Bertahan total adalah strategi aman bila tidak ada insentif campaign atau aksi untuk mengubah posisi. |
| Team-turn dengan counterattack | Tim pertama unggul 12 HP crystal pada timeout | Unit lawan dapat dieliminasi sebelum mendapat aktivasi. |
| Aktivasi unit bergantian dengan counterattack | Draw; HP crystal setara | Reaksi meningkat, tetapi menghabisi semua penyerang crystal dapat menimbulkan draw berkepanjangan. |
| Sensitivitas 32/48/64 HP, Tim A mulai | Team-turn: A menang; bergantian: draw pada ketiga HP | HP lebih tinggi memperkecil selisih persentase, tetapi tidak mengubah hasil di bawah urutan aksi yang diuji. |
| Pihak pertama ditukar | Team-turn: pemenang ikut berpindah; bergantian: tetap draw | Memutar pihak pertama membantu keadilan antar-match, bukan menghilangkan keuntungan dalam satu match. |
| Perebutan choke dengan koordinat pembuka | Team-turn: pihak pertama menggerakkan dua unit sebelum respons; bergantian: pihak kedua dapat merebut hex target unit kedua | Aktivasi bergantian memberi respons posisi lebih cepat, tetapi belum mengukur hasil match atau efektivitas defender aktif. |
| Ronde pembuka 8v8 dengan screen | Team-turn: pihak pertama membentuk garis depan seragam; bergantian: defender merespons dalam ronde yang sama | Belum ada damage atau pemenang; trade-off aktivasi terlihat di geometri awal. |
| Full-match crystal-rush dari deployment | HP 32 selesai R8; HP 48 selesai R10; pihak pertama menang, dan hasil berbalik saat starter ditukar. | Jarak deployment menambah durasi, tetapi crystal-rush tanpa intersepsi tetap menghasilkan first-mover advantage. |
| Full-match dengan satu interceptor | HP 32 selesai R9; HP 48 timeout R12; pihak pertama tetap menang dan hasil berbalik saat starter ditukar. | Intersepsi memperlambat rush, tetapi satu defender belum cukup menghapus first-mover advantage. |
| Full-match dengan dua interceptor | HP 32 selesai R9; HP 48 selesai R12; pihak pertama menang dan hasil berbalik saat starter ditukar. | Interceptor mengalahkan attacker lalu maju menyerang crystal; eliminasi sebelum fase lawan mempertahankan first-mover advantage. |

## Temuan dan rekomendasi

1. **Jangan ubah team-turn atau mengunci HP crystal dari hasil ini saja.** H–J membandingkan rush, satu interceptor, dan dua interceptor dengan kebijakan target tetap; hasil ini belum menguji strategi bebas.
2. **Pertahankan pihak pertama tetap selama satu match dan tukar pada match pembanding.** Ini mengukur/meratakan keunggulan antar-match, tetapi tidak memperbaiki ketimpangan di dalam satu match.
3. **Vertical slice yang disetujui:** implementasikan papan, deployment, gerak dan blocking hex, LOS supercover, basic attack, crystal, dan timeout. Gunakan 32 HP sebagai baseline dan 48 HP sebagai kandidat pembanding; ukur respons pemain dan durasi sebelum mengunci balance.
4. **Tunda reward draw sampai aturan pertarungan lebih stabil.** Sebelum prototipe campaign, tetapkan apakah draw memberi progres/reward dan apakah retry tersedia agar bertahan total tidak menjadi strategi progres paling aman.

## Batas kesimpulan

Action log menggunakan 8 unit per sisi, tetapi penyederhanaan strategi berarti ini bukan simulasi semua pilihan match. Skenario D/E dimulai setelah line of sight terbuka dan memakai prioritas target tetap; F mengisolasi choke, G menguji ronde pembuka, dan H–J menguji tiga kebijakan tetap sampai match berakhir. Tidak ada skill, elemen, atau variasi role yang diuji. Hasilnya menunjukkan trade-off, bukan prediksi balance umum. Vertical slice berikutnya menjadi tempat menguji pilihan posisi dan target yang lebih beragam.
