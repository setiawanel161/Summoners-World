# Spesifikasi Desain Game — Menara Hex

**Versi:** 0.22
**Status:** Draft desain utama; vertical slice kecil disetujui untuk uji internal
**Cakupan:** Aturan inti, pertarungan crystal, karakter, progresi, narasi, dan batas prototipe

## 1. Ringkasan eksekutif

Menara Hex adalah tactical RPG turn-based di papan hex. Tim pemain berisi 6–12 karakter sesuai misi dan bertarung mengejar objektif stage: menghancurkan crystal, menghabisi lawan, mengawal target, atau mengalahkan boss (§13 Fase C). Karakter adalah tokoh individual dengan identitas, cerita, role, elemen, bintang, level, skill, dan pasif—bukan pasukan generik yang dibawahi komandan.

Mengalahkan unit lawan membantu membuka jalur serang, tetapi **bukan kondisi menang**. Pertahanan utama crystal berasal dari posisi unit, rintangan, dan garis pandang, bukan dari shield atau pemulihan crystal.

Dokumen ini mencatat arah yang sudah disetujui owner dan menandai parameter angka sebagai usulan playtest. Vertical slice kecil memakai aturan sementara untuk menguji loop inti; angka dan kebijakan bot bukan keputusan balance final.

## 2. Keputusan owner yang sudah dikunci

- Satu tim memiliki **8 unit** pada Pertarungan Hex (Fase B). **Campaign (v0.19):** ukuran party 6–12 hero sesuai misi dan objektif bervariasi; keputusan ini menggantikan aturan 8 unit dan "crystal sebagai satu-satunya tujuan" untuk Campaign.
- Pertarungan memakai giliran bergantian **per tim**.
- Urutan fase tetap selama satu match; pihak yang mulai lebih dulu berganti antar-match.
- Tujuan utama adalah **menghancurkan crystal lawan**, bukan menghabisi semua unit.
- Pemain dapat menyerang crystal jika unit berada dalam jangkauan serangnya.
- Serangan dasar dan skill single-target dapat menargetkan crystal dalam range dan line of sight; AoE hanya menargetkan unit pada uji awal.
- Pertahanan dilakukan dengan mengatur posisi unit mengelilingi/di antara crystal dan penyerang; aksi bertahan tidak memberi shield atau memulihkan crystal.
- Unit boleh memilih **Tahan/Pass** untuk mengakhiri aktivasi tanpa bergerak atau memberi efek tambahan.
- Unit atau medan yang menghalangi garis pandang memblokir serangan langsung, kecuali serangan Ranger dan Mage dalam revisi playtest (§9) dapat melewati unit.
- Batas **12 ronde** dipakai pada paper test dan slice pertama. Untuk uji berikutnya, pemain memilih **36 atau 48 ronde**. Jika kedua crystal masih bertahan, crystal dengan persentase HP tersisa lebih tinggi menang; jika persentasenya sama, hasilnya draw. Batas final belum ditentukan.
- Baseline paper test: unit memiliki 10 HP dan serangan dasar memberi 3 damage; crystal memiliki 32 HP. Angka ini hanya untuk paper test, bukan tuning final.
- Koleksi/gacha dipertahankan sebagai sistem memperoleh karakter.
- Bintang dan level sama-sama berkontribusi pada progres karakter. Bintang awal menentukan batas bintang maksimal; duplikat tidak diwajibkan untuk progres.
- Ada 7 tier bintang (`1★`–`7★`) ditambah tahap khusus `7★ Prime`. Setiap bintang memiliki jalur level sendiri; saat naik bintang, level kembali ke 1 tetapi stat tidak berkurang.
- Jumlah skill ditentukan oleh bintang awal (§7.2). Hanya karakter dengan bintang awal `7★` yang dapat mencapai `7★ Prime`.
- Ada 6 elemen: Air, Api, Tanah, Angin, Kegelapan, dan Cahaya.
- Arah narasi adalah chapter orisinal Menara Hex dengan karakter yang memiliki identitas dan arc personal.
- **Generator Hero (v0.21, model hybrid):** setiap hero hasil gacha **unik** (nama, kepribadian, cerita, kombinasi skill/pasif, variasi stat) tetapi selalu berada dalam **anggaran bintangnya**, sehingga kesenjangan kekuatan antarbintang tetap terjaga. Stat, skill, dan pasif dibuat oleh generator berbasis aturan di server (deterministik, divalidasi simulasi); AI bahasa hanya untuk nama/kepribadian/cerita dan disaring. **Roster tetap 60 hero tidak dipertahankan** — semua hero berasal dari generator. **Tidak ada pembuatan gambar/ilustrasi** sampai seluruh konsep game final; sementara memakai ikon role/elemen. Dikerjakan **sebelum Dungeon**.
- **Generator Hero (v0.22, arah identitas final):** nama tampil harus manusiawi dan tidak mengandung kode/angka teknis. Menggunakan model **Paket Budaya Terkurasi + Arketipe + Individu**; generator menentukan kombinasi yang diizinkan, bukan menciptakan bebas nama/kisah. Nama tidak dapat diganti pemain. AI bahasa hanya membantu penulis secara offline; runtime gacha tetap lokal/deterministik.
- **Sistem gelar per bintang (v0.22):** 1★–4★ hanya memakai gelar profesi/role singkat tanpa elemen atau embel mitos, misalnya Pemanah, Pendekar Pedang, Penjaga, Pencuri, Biksu, Pendeta, Pencari Obat. 5★–6★ boleh menambahkan sifat/elemen/arketipe khusus, misalnya Pendekar Pedang Api, Pemanah Cahaya, Penjaga Pintu Neraka. 7★ memakai gelar legenda/kuasa yang orisinal, misalnya Raja Para Awan, Penguasa Petir, Penguasa Kegelapan, Raja Api; tidak boleh hanya menyalin gelar tokoh mitos. Panjang gelar ditargetkan maksimal 4–5 kata; tidak boleh memakai angka/kode.
- **Kedalaman bintang:** 1★ orang biasa; 2★ spesialis lokal; 3★ pahlawan regional; 4★ tokoh luas; 5★ pengubah sejarah; 6★ legenda hidup; 7★ tokoh penentu era. Bintang menentukan skala dampak dan anggaran, bukan nilai moral karakter.
- **Hero mitos 6★–7★:** memakai paket arketipe mitos terkurasi. Inspirasi hanya pada fungsi, konflik, motif, dan gema bunyi nama; nama, asal, tujuan, kelemahan, senjata, relasi, dan perjalanan harus orisinal. Tidak boleh menjadi salinan tokoh mitos lewat perubahan satu huruf, penyalinan senjata, silsilah, episode, atau ritual terkenal.
- **Reset preview (v0.22):** seluruh akun dan karakter **database preview** akan dihapus setelah Generator Hero final dan generator baru lulus uji. Production tidak disentuh. Tujuh template internal, aturan game, serta seed komponen tetap dipertahankan.

## 3. Pilar desain

1. **Crystal adalah objektif yang selalu terlihat.** Pemain paham apa yang harus diserang dan apa yang harus dijaga.
2. **Posisi menghasilkan pertahanan.** Formasi, blocking, jangkauan, dan garis pandang menentukan apakah lawan dapat menembak crystal.
3. **Delapan unit tetap mudah dibaca.** Setiap karakter memiliki fungsi dan pola skill yang jelas; tidak ada pasukan bawahan atau unit generik yang harus dikelola.
4. **Karakter lebih dari statistik.** Role/elemen membantu perencanaan tim, sementara cerita dan motif memberi identitas individual.
5. **Tidak ada permadeath.** Unit yang kalah keluar dari pertarungan itu; progres karakter tetap aman.

## 4. Alur permainan

1. Pemain memperoleh karakter melalui koleksi/gacha dan progres campaign.
2. Pemain menyusun tim hingga 8 karakter unik, memeriksa role, elemen, level, bintang, serta jangkauan serangan.
3. Kedua pihak menempatkan unit di zona deployment masing-masing.
4. Tim bergantian mengaktifkan unit dan berusaha membuka jalur ke crystal lawan sambil menutup jalur ke crystal sendiri.
5. Pertarungan berakhir saat satu crystal hancur atau batas ronde tercapai.
6. Campaign memberi reward, progres karakter, dan bagian cerita berikutnya.

## 5. Aturan pertarungan

### 5.1 Papan dan penempatan

- Papan terdiri dari hex menggunakan koordinat axial `(q, r)` untuk pengukuran jarak dan pemilihan target.
- Satu karakter menempati satu hex. Saat bergerak, karakter hanya boleh melewati hex yang ditempati unit kawan selama masih dalam movement range dan tidak boleh berhenti pada hex yang ditempati unit lain. Hex unit lawan dan crystal tidak bisa dilewati.
- Setiap pihak memiliki satu crystal pada hex objektif di zona belakangnya. Crystal menempati satu hex dan tidak bergerak.
- Unit dan crystal tidak berbagi hex. Hex crystal tidak dapat dilalui.
- Tidak ada baris depan/belakang wajib. Semua unit memakai ukuran jarak yang sama; role atau skill dapat memberi pengecualian garis pandang.
- **Ukuran peta awal yang disarankan untuk playtest:** hex berbentuk radius 5 (91 hex), dengan zona deployment pada sisi berlawanan. Posisi crystal harus cukup jauh agar unit tidak bisa menyerangnya pada ronde pertama.

### 5.2 Jarak dan garis pandang

- Jarak hex dihitung dengan rumus axial:
  `distance = (|dq| + |dr| + |dq + dr|) / 2`.
- Serangan langsung hanya legal jika target berada dalam range karakter/skill dan garis pandang terbuka.
- Untuk memeriksa garis pandang, tarik ray lurus dari pusat hex penyerang ke pusat hex target. **Vertical slice memakai supercover:** setiap hex yang disentuh ray dihitung; blocker pada salah satu hex yang tersentuh—termasuk tie di batas dua hex—menghalangi serangan. Hex awal penyerang dan hex target dikecualikan.
- Supercover adalah aturan kerja untuk vertical slice, konsisten dengan paper test; hasil playtest masih dapat mengubah aturan final.
- Hex awal penyerang dan hex target tidak dianggap penghalang.
- Serangan melee tetap memerlukan adjacency sesuai range skill, tetapi tidak dapat menyerang melewati unit di hex antara.
- Skill area/indirect hanya mengabaikan penghalang jika deskripsi skill menyatakannya. Crystal hanya dapat menjadi target skill yang secara eksplisit mendukung target crystal.
- Zona kontrol, elevasi, dan efek terrain kompleks **tidak termasuk aturan awal**.

### 5.3 Fase ronde dan aktivasi

- Satu ronde terdiri dari satu fase untuk setiap tim.
- Pada fase tim, semua unit hidup yang belum bertindak dapat diaktifkan satu kali, dalam urutan pilihan pemain.
- Unit tidak bisa diaktifkan dua kali pada ronde yang sama.
- Ronde baru dimulai setelah kedua tim menyelesaikan fase masing-masing.
- Urutan fase tidak berubah selama satu match. Pihak yang memulai match berikutnya berganti; pada campaign, skenario dapat menentukan pihak pertama. Ini menghindari satu tim mendapat dua fase berturut-turut saat pergantian ronde.
- Unit yang kalah tidak lagi dapat diaktifkan. Jika satu tim tidak memiliki unit hidup, tim itu melewatkan fase; pertarungan tetap berlanjut sampai kondisi crystal/timeout terpenuhi.

### 5.4 Aksi unit

Pada uji berikutnya, unit boleh bergerak sekali sebelum memilih satu aksi akhir: serangan dasar, skill, atau Tahan/Pass. Unit dapat langsung memilih aksi akhir tanpa bergerak. Setelah aksi akhir, unit tidak bisa bergerak atau bertindak lagi pada fase tersebut. Mengakhiri fase menerapkan Tahan/Pass ke unit yang belum memilih aksi akhir.

| Aksi | Aturan |
|---|---|
| **Bergerak** | Opsional, sebelum aksi akhir. Pindah ke satu hex legal dalam movement range untuk mencari posisi serang atau membentuk garis pertahanan. |
| **Serangan dasar** | Menyerang satu unit lawan atau crystal yang legal, dalam range dan garis pandang. |
| **Skill** | Memakai skill aktif karakter. Range, bentuk area, biaya energi, target legal, serta apakah skill dapat mengenai crystal harus ditampilkan jelas. |
| **Tahan/Pass** | Mengakhiri aktivasi pada posisi saat ini tanpa serangan, shield, heal, atau bonus. Bisa dipilih setelah bergerak. Unit tetap memblokir jalur. |

Tidak ada aksi standar **Guard/Defend** yang menambah shield atau HP crystal. Jika pemain ingin menjaga crystal, ia memindahkan unit untuk memblokir jalur serangan atau memakai Tahan/Pass agar tetap pada posisi. Skill pertahanan khusus hanya memberi efek yang tertulis pada skill; tidak mengubah aturan dasar crystal.

### 5.5 Movement dan serangan: angka playtest awal

Nilai berikut adalah hipotesis untuk playtest, bukan keseimbangan final:

- Movement dasar diturunkan dari SPD: SPD `<=69` bergerak 2 hex, SPD `70–99` bergerak 3 hex, SPD `>=100` bergerak 4 hex.
- Hex biasa berbiaya 1 movement. Medan sulit dapat berbiaya 2, tetapi medan sulit tidak perlu ada di test map pertama.
- Serangan melee umumnya memiliki range 1; serangan jarak jauh dan skill memakai range per karakter, umumnya 2–4.
- Serangan unit dan crystal mengikuti rumus damage karakter/skill yang sama sebagai baseline. Crystal memulai dengan HP yang sama pada kedua sisi.
- **Baseline paper test yang disetujui:** unit 10 HP, serangan dasar 3 damage, crystal 32 HP. Gunakan nilai yang sama untuk kedua pihak; normalisasi level/bintang agar progresi tidak memengaruhi hasil uji combat.
- **Slice pertama:** semua unit dinormalisasi ke 10 HP, movement 3, basic attack range 3 dan damage 3. Uji berikutnya memakai profil pada §9 dan tetap membandingkan crystal 32 dan 48 HP.
- Baseline bukan nilai final. Ukur durasi aktual dan keunggulan pihak pertama; batas ronde bukan target durasi pertandingan.

### 5.6 Crystal dan kondisi akhir

- Setiap crystal memiliki HP sendiri dan dapat ditargetkan langsung jika memenuhi syarat legalitas serangan.
- Crystal tidak bergerak, tidak menyerang, tidak menyembuhkan dirinya sendiri, dan tidak menerima shield dari aksi bertahan standar.
- Serangan dasar dan skill single-target dapat menargetkan crystal jika range dan line of sight legal. Untuk uji awal, AoE hanya dapat mengenai unit; crystal bukan target AoE.
- Saat HP crystal mencapai 0, pemilik crystal kalah dan match langsung berakhir.
- Unit yang kalah bukan kemenangan otomatis.
- Jika skill khusus di masa depan dapat mengenai crystal dengan AoE dan menghancurkan kedua crystal sekaligus, hasil sementara yang disarankan adalah draw.
- Setelah kedua tim menyelesaikan fase pada batas ronde yang dipilih, bandingkan `current HP / max HP` crystal. Persentase lebih tinggi menang; seri tepat berarti draw.

## 6. Peran dan elemen karakter

### 6.1 Role

Role menentukan fungsi, bukan slot atau posisi wajib.

| Role | Fungsi taktis utama |
|---|---|
| **Guardian** | Menahan lawan, menjaga jalur menuju crystal, atau memberi perlindungan kepada sekutu. |
| **Vanguard** | Membuka ruang dan memaksa lawan bereaksi pada garis depan. |
| **Striker** | Memberi damage tinggi ke satu target/unit kunci. |
| **Ranger** | Menyerang dari jarak lebih jauh, tetapi rentan ketika jalur tembaknya ditembus. |
| **Mage** | Skill area atau efek elemen; kuat untuk mengusir unit dari posisi bertahan. |
| **Support** | Heal/buff/kontrol unit. Tidak dapat memulihkan crystal kecuali ada keputusan desain khusus di masa depan. |

Karakter dapat memiliki subfungsi, tetapi tidak perlu membentuk komposisi wajib seperti jumlah tank atau healer tertentu.

### 6.2 Elemen

Owner menetapkan tepat enam elemen: **Air, Api, Tanah, Angin, Kegelapan, dan Cahaya**.

- Siklus usulan: **Api > Angin > Tanah > Air > Api**.
- Pasangan usulan: **Cahaya dan Kegelapan** saling unggul.
- Keunggulan memberi **+15%** damage terhadap unit dengan elemen yang dikalahkan (angka kerja Fase B, menunggu approval owner).
- Tidak ada penalti damage saat menyerang elemen netral/unggul lawan; elemen bukan hard-counter.
- Bonus matchup elemen tidak berlaku terhadap crystal.
- Setiap kartu/template mendapat satu elemen tetap. Elemen visual seperti petir dapat menjadi tema skill dalam elemen yang sudah ada, bukan otomatis elemen ketujuh.
- Chart dan angka final perlu diuji setelah roster dipetakan; nama elemen tidak boleh menjadi pengganti role.

## 7. Karakter, bintang, level, dan koleksi

### 7.1 Identitas unit

Setiap template karakter mendefinisikan nama/cerita, role, elemen, **bintang awal**, statistik dasar, serangan dasar, serta skill pasif dan aktif sesuai §7.2. Bintang awal disimpan terpisah dari bintang saat ini agar promosi tidak pernah memberi skill milik tier asal lain. Satu karakter yang sama hanya boleh dipasang sekali dalam satu tim, walaupun pemain memiliki duplikatnya.

### 7.2 Model bintang, level, dan skill (keputusan owner Tahap 2)

- Bintang saat diperoleh adalah **bintang awal** dan menentukan batas progres karakter:

  | Bintang awal | Bintang maksimum |
  |---|---|
  | `1★` atau `2★` | `4★` |
  | `3★` | `5★` |
  | `4★` atau `5★` | `6★` |
  | `6★` | `7★` (tidak bisa Prime) |
  | `7★` | `7★ Prime` |

- `7★ Prime` adalah tahap khusus dari `7★`, bukan `8★`, dan hanya tersedia bagi karakter berbintang awal `7★`.
- Isi skill berdasarkan bintang awal:

  | Bintang awal | Saat diperoleh | Terbuka saat promosi | Kit akhir |
  |---|---|---|---|
  | `1★` / `2★` | 1 pasif non-tempur | — | 1 pasif non-tempur |
  | `3★` | 1 pasif + 1 aktif | aktif ke-2 di `4★`, aktif ke-3 di `5★` | 1 pasif + 3 aktif |
  | `4★` | 1 pasif + 2 aktif | aktif ke-3 di `5★` | 1 pasif + 3 aktif |
  | `5★` / `6★` | 1 pasif + 3 aktif | — | 1 pasif + 3 aktif |
  | `7★` | 1 pasif + 3 aktif | pasif ke-2 di `7★ Prime` | 2 pasif + 3 aktif |

- Karakter `1★`/`2★` adalah **rekan cerita** yang tetap layak dipakai dengan serangan dasar dan stat normal. Pasif mereka berupa bonus non-tempur (mis. XP/emas setelah battle) dengan batas stack agar tidak menjadi slot wajib.
- **Level per bintang (ditetapkan owner, v0.15):** `1★ = 20`, `2★ = 40`, `3★ = 60`, `4★ = 80`, `5★ = 100`, `6★ = 150`, `7★ = 250`, `7★ Prime = 250`. Promosi bintang memerlukan level maksimum bintang saat ini dan satu Racikan Herbal.
- Saat naik bintang, level kembali ke 1 tetapi stat yang sudah diperoleh **tidak berkurang**. Stat dihitung dari riwayat bintang awal hingga bintang/level saat ini, bukan hanya dari bintang/level saat ini.
- **Kekuatan relatif:** pada bintang dan level saat ini yang sama, karakter dengan bintang awal lebih tinggi selalu sedikit lebih kuat; usaha menaikkan karakter berbintang awal rendah mempersempit jarak tetapi tidak melampauinya. Stat dasar dan pertumbuhan dikalibrasi per bintang awal untuk menjaga hubungan ini.
- **Skill aktif:** setiap unit tetap hanya melakukan satu aksi per giliran. Skill aktif memakai cooldown dalam giliran tim sendiri (usulan 2–4); serangan dasar selalu tersedia. Skill baru dikonsumsi hanya setelah target dikonfirmasi.
- **Keputusan owner (Fase A):** sistem R/SR/SSR dihapus seluruhnya. Semua karakter dibuat ulang dengan konsep bintang; tidak ada pemetaan template lama.
- **Angka kerja (dapat di-tuning):**
  - Stat = base role × pengali bintang awal × (1 + 1% × total level yang pernah dicapai). Pengali bintang awal diturunkan dari batas level: pengali(N) = pengali(N−1) × (1 + 1% × batas level bintang N−1), sehingga 1★–7★ = 1; 1,2; 1,68; 2,688; 4,838; 9,677; 24,19. Pembulatan hanya di akhir sehingga bintang awal lebih tinggi tidak pernah kalah karena pembulatan. Konsekuensi: jarak stat dasar 1★ dan 7★ sekitar 24×.
  - Batas bintang: bintang awal 1★/2★ → 4★, 3★ → 5★, 4★/5★ → 6★, 6★ → 7★, 7★ → 7★ Prime.
- **Ruang Sintesis (keputusan owner, v0.15):**
  - Level naik karena XP dari campaign, dungeon, atau sintesis hero lain. XP ke level berikutnya = 20 × bintang × level saat ini. XP berhenti di level maksimum; sisa XP hangus setelah peringatan.
  - Sintesis: hero bahan hilang dan menjadi XP untuk hero target. XP bahan = dasar bintang awal (1★ 100, 2★ 200, 3★ 500, 4★ 1.500, 5★ 5.000, 6★ 15.000, 7★ 50.000) + 50% XP yang pernah ditanam; bonus +20% jika elemen sama. Biaya = 10% XP yang benar-benar masuk (gold). Maks 100 bahan per sintesis; tersedia tombol pilih semua hero bahan berbintang awal 1★, 2★, 3★, atau 4★.
  - Hero di tim aktif atau terkunci tidak dapat menjadi bahan. Bahan 4★ ke atas dan salinan terakhir sebuah hero boleh dipakai setelah konfirmasi.
  - Naik bintang: level maksimum + 1 Racikan Herbal ★(bintang saat ini); ★7 untuk 7★ → Prime. Level kembali ke 1, XP 0, stat tetap.
- **Workshop (keputusan owner, v0.16):** fitur terpisah dari Ruang Sintesis dengan dua pilihan: **Buat Item** (racik obat, termasuk Racikan Herbal) dan **Tempa Senjata**.
- **Racikan Herbal (keputusan owner, v0.15):** item yang diracik di Workshop dari bahan herbal yang dikumpulkan di dungeon. Makin tinggi bintang, makin langka bahannya dan makin kecil peluang berhasil.
  - Bahan tingkat 1–7: Daun Embun, Akar Merah, Bunga Senja, Jamur Kristal, Lumut Bulan, Teratai Api, Bunga Abadi.
  - Resep ★N: 3 bahan tingkat N + 2 bahan tingkat N−1 (untuk N ≥ 2) + 100 × N² gold.
  - Peluang berhasil ★1–★7: 100%, 90%, 75%, 60%, 40%, 25%, 10%.
  - Gagal: bahan dan gold hangus, tetapi peluang racikan yang sama naik +5% per kegagalan beruntun (pity), kembali normal setelah berhasil.
  - Sementara (sebelum dungeon dibuka): bahan dijual di Merchant seharga 50/150/400/1.000/3.000/8.000/20.000 gold per tingkat.
- **Tempa Senjata (angka kerja tim, v0.17 — menunggu approval owner):**
  - Bijih tingkat 1–7: Bijih Besi, Bijih Tembaga, Bijih Perak, Bijih Mithril, Bijih Bintang, Bijih Naga, Bijih Surgawi. Sementara dijual di Merchant dengan harga sama seperti bahan herbal.
  - Resep Senjata Tempa ★N: 3 bijih tingkat N + 2 bijih tingkat N−1 (untuk N ≥ 2) + 100 × N² gold. Peluang berhasil dan pity sama dengan racikan obat, dihitung terpisah.
  - Senjata ★N menambah ATK +5% × N (★7 = +35%); HP tidak berubah. Hanya dapat dipakai hero dengan bintang saat ini ≥ N (Prime memakai hingga ★7). Satu senjata per hero.
  - Mengganti atau melepas senjata mengembalikannya ke inventaris. Senjata pada hero bahan sintesis juga dikembalikan ke inventaris.
  - Bonus senjata tidak termasuk dalam jaminan "bintang awal lebih tinggi selalu lebih kuat".
- Dust dihapus; Dust milik pemain ditukar menjadi gold 1:1.
- Pasif non-tempur karakter 1★/2★ (XP, gold, diskon) baru berupa deskripsi; efeknya diaktifkan bersama campaign hex.

### 7.3 Gacha dan ekonomi

- Gacha/koleksi dipertahankan sebagai cara memperoleh karakter. **Peluang bintang awal (disetujui owner):** 1★ 40%, 2★ 30%, 3★ 20%, 4★ 9,9%, 5★ 0,099%, 6★ 0,0009%, 7★ 0,0001%. Jika bintang hasil undian tidak memiliki karakter tersedia (kuota habis), undian turun ke bintang lebih rendah.
- Harga: gacha 1 = 100 gold, paket 10 = 900 gold. **Setiap pemain (baru dan lama) mendapat 5 paket awal gratis berisi 10 karakter.** Belum ada pity.
- Tim berisi 1–8 karakter unik (satu salinan per karakter).
- **v0.21 menggantikan roster 60:** tidak ada roster pemain tetap. Setiap kartu berasal dari Generator Hero dan menyimpan genom unik. Anggaran per bintang menjaga kesenjangan stat, jumlah skill/pasif, dan tier efek; role/elemen tetap menjadi bagian dari genom. Keputusan v0.19 hanya dipakai sebagai katalog komponen/migrasi internal, bukan pilihan karakter di gacha.
- **Migrasi kartu lama (disetujui owner):** semua kartu R/SR/SSR dikonversi menjadi gold (R 100, SR 300, SSR 1000, + 50 per level kartu), lalu kartu, histori, dan template lama dihapus. Tim dan state campaign lama di-reset. Taruhan koin duel yang masih terbuka dikembalikan.
- Campaign kartu lama, Duel, dan sintesis kartu lama dipensiunkan. Ruang Sintesis baru memakai aturan §7.2.

## 8. Narasi dan struktur campaign

- **Premis kerja:** Menara Hex adalah simpul di dunia yang retak. Tiap chapter membawa pemain ke medan berbeda untuk menjaga atau merebut crystal yang menstabilkan wilayah.
- Pemain adalah taktisi yang menyatukan karakter-karakter individual; mereka memiliki motif, hubungan, dan alasan sendiri untuk bekerja sama.
- Setiap chapter berisi tujuan pertempuran, dialog singkat sebelum/sesudah match, dan perkembangan arc karakter.
- Pertumbuhan cerita berasal dari pilihan, relasi, dan konsekuensi misi; bukan dari menyalin struktur, tokoh, atau dunia karya referensi.
- Kalah dalam pertempuran tidak menghapus karakter permanen. Permadeath tidak termasuk MVP.

## 9. Cakupan prototipe pertama

### Vertical slice kecil yang disetujui

- Route terisolasi dari campaign kartu lama; pertarungan lokal single-player: pemain Tim A melawan bot sederhana Tim B.
- Papan radius 5, dua crystal, 8 unit per sisi, deployment awal yang dapat disusun pemain pada zona A; formasi bot dicerminkan.
- Team-turn dengan pilihan pihak pertama; setiap unit memilih satu aksi per fase.
- Movement range 3 dengan blocking unit/crystal, basic attack range 3 dan damage 3, LOS supercover, serta Tahan/Pass.
- HP crystal dapat dipilih 32 atau 48; menang saat crystal lawan hancur, atau bandingkan persentase HP pada timeout ronde 12.
- Semua unit memakai statistik uji yang sama. Bot memakai kebijakan deterministik sederhana untuk bergerak ke crystal, menyerang target legal, atau Pass.
- State hanya disimpan di memori selama sesi uji; tidak ada reward, campaign progression, gacha, migrasi data, atau PvP.

### Revisi playtest setelah uji owner

- Batas 36 atau 48 ronde dipilih saat deployment (default 36); crystal tetap 32 atau 48 HP.
- Gerak opsional satu kali sebelum serangan dasar, skill, atau Tahan/Pass. Bot memakai aturan aksi yang sama.
- Gerak hanya boleh melewati unit kawan dalam movement range dan tidak boleh berhenti di hex yang terisi. Unit lawan dan crystal tidak bisa dilewati.
- Kedua tim masing-masing memiliki dua unit dari setiap profil berikut. Ini roster uji, bukan karakter final.

| Profil | HP | Gerak | Jarak serangan dasar | Damage dasar |
|---|---:|---:|---:|---:|
| Melee | 10 | 3 | 1 | 4 |
| Ranger | 8 | 3 | 4 | 3 |
| Mage | 8 | 3 | 2 | 2 |
| Tank | 16 | 2 | 1 | 2 |

- Skill Mage **Ledakan Area** berpusat pada unit lawan hingga jarak 3. Papan menyorot pusat dan semua hex dalam radius 1, termasuk hex kosong, sebelum pemain mengonfirmasi. Semua unit hidup di area, termasuk sekutu dan Mage yang menyerang, menerima 3 damage; crystal tidak terkena. Skill ini menggantikan serangan dasar pada aktivasi tersebut dan belum memakai energi.
- Serangan dasar Ranger dan Mage serta target pusat Ledakan Area mengabaikan unit kawan dan lawan sebagai penghalang. Serangan dasar jarak jauh juga bisa melewati unit saat menargetkan crystal. Jangkauan dan aturan gerak tidak berubah; crystal yang bukan target tetap memblokir garis pandang. Aturan ini berlaku untuk kedua tim.
- Perubahan ini menguji urutan gerak-aksi dan variasi posisi. Progresi, elemen, dan balance final belum diuji; hasil paper test lama tidak mengukur aturan baru.

### Fase B — hero pemain di papan hex (v0.18, angka kerja menunggu approval)

- Prototipe hex memakai tim tersimpan pemain (1–8 hero, urutan slot tim). Lawan bot adalah **Bayangan** tim pemain: salinan stat dan skill yang sama dengan formasi cermin. Belum ada reward.
- **Stat:** HP/ATK selalu dari bintang, level, dan senjata hero (§7.2). Mode *Stat Setara* **dihapus** (keputusan owner, v0.19) agar progres hero selalu berarti, terutama di Campaign.
- Gerak dan jarak serangan dasar berasal dari role: Striker 3/1, Ranger 3/4, Mage 3/2, Guardian 2/1, Vanguard 3/1, Support 3/3. Serangan dasar Ranger, Mage, dan Support mengabaikan unit sebagai penghalang (crystal tetap memblokir).
- Skill aktif/pasif yang terbuka sesuai bintang hero ikut bertarung (data di `HERO_TEMPLATES`). Cooldown dihitung per giliran tim. Skill area menampilkan semua hex terdampak sebelum konfirmasi; skill bertanda "mengenai kawan" juga melukai kawan dan caster.
- Status sederhana berdurasi 1 ronde: Lambat (gerak −1), Terikat (gerak 0), Bisu (tidak bisa skill), Terlindung (damage diterima berkurang). Perisai hilang setelah 1 ronde.
- Penyederhanaan skill: Dinding Api membentuk 3 hex vertikal dan memberi damage saat lawan berhenti atau terdorong ke hex api; Langkah Api/Langkah Bayang otomatis mendarat di hex terdekat yang bersebelahan dengan target; Pusaran dan Kabut Pelindung berjangkauan 3.
- **HP crystal:** pilihan Standar/Panjang = 32/48 × 10 × rata-rata (ATK hero ÷ ATK dasar role) tim. Tim berstat dasar role menghasilkan 320/480; tim yang lebih kuat mendapat crystal lebih tebal sehingga jumlah serangan yang diperlukan tetap setara.
- Simulasi pemain pasif vs bot (8 hero): crystal pemain jatuh pada ronde 4–5 di kedua mode.

### Termasuk

- Campaign offline/single-player saja.
- Papan hex sederhana, 8 unit per sisi, satu crystal per sisi.
- Giliran per tim, aktivasi satu kali per unit, movement, basic attack, skill, blocking movement, dan line of sight.
- Satu kondisi menang utama: hancurkan crystal; timeout menggunakan persentase HP crystal setelah batas ronde.
- Roster pilot minimal 8 karakter pemain yang berbeda dan variasi lawan yang cukup untuk menguji role/elemen.
- UI yang menampilkan HP crystal kedua sisi, ronde, urutan fase, HP/status unit, range gerak/serang, target legal, dan preview garis pandang.

### Tidak termasuk

- PvP/duel online, taruhan, matchmaking, atau server turn concurrency.
- Elevasi kompleks, destructible terrain, status effect dalam jumlah besar, dan banyak objektif alternatif.
- Gacha/economy redesign menyeluruh, monetisasi, guild, atau dunia terbuka.
- Kematian permanen karakter.

## 10. Kriteria playtest

Target awal untuk memutuskan apakah prototipe layak diteruskan:

1. Pemain baru dapat menyebutkan objektif crystal dan membaca HP kedua crystal tanpa bantuan.
2. Pemain dapat mengetahui apakah serangan langsung legal sebelum melakukan aksi; pengecualian penghalang untuk Ranger dan Mage terlihat jelas.
3. Dalam mayoritas test match, kedua pihak memiliki kesempatan menyerang atau menghalangi crystal; pembukaan tidak menghasilkan kemenangan sebelum lawan sempat membentuk pertahanan.
4. Match selesai dengan crystal hancur sebelum batas ronde pada mayoritas permainan; timeout cukup jarang untuk menjadi pengecualian, bukan strategi utama.
5. Kemenangan tidak ditentukan hanya oleh satu role atau satu elemen; variasi komposisi masih layak diuji.

## 11. Risiko desain dan mitigasi

| Risiko | Mitigasi yang diuji |
|---|---|
| Fase 8 unit beruntun memungkinkan fokus damage besar | Pihak pertama ditetapkan per match dan berganti antar-match; ukur keuntungan first-mover dalam paper test. |
| Pemain hanya berlari langsung ke crystal | Jalur terbatas, unit blocker, dan kebutuhan membuka line of sight; jangan memberi bonus kerusakan crystal berdasarkan elemen. |
| Match terlalu lama karena pemain bertahan | Bandingkan batas 36/48 ronde dan tie-break HP crystal; ukur durasi aktual dan evaluasi akses ke jalur serangan. |
| Crystal hancur terlalu cepat | Sesuaikan HP crystal, jarak deployment, damage crystal, dan blocking; jangan langsung memberi crystal shield pasif. |
| Sistem bintang mendorong power creep | Batas bintang mengikuti bintang awal; duplikat tidak wajib; pasif kedua hanya untuk bintang awal 7★ yang mencapai 7★ Prime; bintang awal tinggi tetap sedikit lebih kuat pada bintang/level yang sama. |
| Delapan unit menambah beban kognitif | UI range/LOS, ringkasan role, indikator unit belum bertindak, serta tutorial objective crystal. |

## 12. Keputusan yang masih perlu approval sebelum campaign penuh

### Sebelum campaign penuh

1. ~~Cara pemain baru memperoleh delapan karakter berbeda~~ — diputuskan: 5 paket awal gratis.
2. Apakah baseline movement SPD (`2/3/4` hex) dan peta radius 5 cukup untuk uji pertama, atau perlu layout/range berbeda.

### Setelah vertical slice

3. HP crystal dan damage final, biaya energi, range karakter, serta tuning durasi match berdasarkan hasil simulasi.
4. Tuning final angka pertumbuhan statistik, XP, biaya sintesis, peluang racikan, bonus senjata, tabel drop bahan herbal dan bijih dungeon, serta sumber XP/Gems dari campaign hex (angka kerja di §7.2).
5. Role final, chart dan besar matchup elemen, serta pengecualian AoE atau skill yang dapat menembus blocker.
6. Pity gacha dan kuota karakter langka.

## 13. Dampak teknis

**Fase A (selesai):** `lib/game-data.ts` menjadi sumber data 16 hero dan rumus progresi; skema `CharacterTemplate`/`OwnedCard`/`User` memakai `startStar`, `element`, `skills`, `star`, dan `starterPacks`. Campaign kartu, Duel, Sintesis, `battle-engine`, dan `duel-service` dihapus. API baru: gacha bintang + paket awal, `/api/game/synthesis` (sintesis XP, naik bintang), `/api/game/workshop` (racik Racikan Herbal, tempa/pasang/lepas senjata), serta bahan herbal dan bijih di Merchant. Senjata terpasang di `OwnedCard.weaponGrade`. Inventaris item di tabel `UserItem`; pity racikan di `User.craftFailures`; XP di `OwnedCard.xp`. Validasi tim 1–8 karakter unik di `lib/game-guards.ts`. Tes: `scripts/hero-progress-regression.ts`.

**Urutan migrasi database (wajib, per database):**
1. `npx tsx --require dotenv/config scripts/convert-legacy-cards.ts` (dry run), lalu ulangi dengan `--apply` — masih di skema lama.
2. `npx tsx --require dotenv/config scripts/convert-dust-to-gold.ts` (dry run), lalu `--apply`.
3. `prisma db push --accept-data-loss` ke skema bintang (kolom Dust yang sudah nol dihapus).
4. Jalankan seed (`prisma db seed`) untuk membuat **7 template internal generator**. Seed tidak menghapus data.
5. Jalankan `npx tsx scripts/generate-legacy-hero-genomes.ts` (dry run), lalu `--apply`. Script memberi genom pada kartu lama, memindahkannya ke template internal sesuai bintang, lalu menghapus 60 identitas roster tetap setelah tidak ada kartu yang menggunakannya.

**Fase B (selesai, menunggu approval angka kerja):** `lib/hex-battle.ts` menerima `HexUnitSpec` (role, elemen, HP/ATK, skill, pasif) dan menjalankan skill, status, perisai, hazard, elemen, serta bot yang menilai skill. `lib/hex-heroes.ts` mengubah kartu pemain menjadi unit berdasarkan bintang, level, dan senjata, lalu menghitung HP crystal. Efek pertarungan setiap skill disimpan pada `HeroSkill.battle`/`battlePassive` di `lib/game-data.ts`. Pertarungan tetap berjalan di klien tanpa API/skema baru. Tes: `scripts/hex-battle-regression.ts`.

**Fase C — Desain Campaign (disetujui):**
- Campaign dirancang **sangat sulit** agar mendaki menara membutuhkan waktu lama; **Dungeon & Quest** hadir untuk menutup celah kekuatan (farming XP, Gold, Racikan Herbal, Bijih).
- **Lantai 1–10 (Tier Dasar):** satu objektif tunggal per stage, belum ada kombinasi objektif.
- **Setiap 10 lantai (11–20, 21+, dst.):** kesulitan naik tajam dan mulai memakai **kombinasi objektif** (mis. Boss + Pengawalan).
- **Boss Monster** wajib hadir di setiap kelipatan 5 stage (5, 10, 15, ...).
- **Empat tipe objektif:** `crystal` (hancurkan crystal), `eliminate` (habisi semua lawan), `escort` (kawal target ke hex tujuan), dan `boss` (kalahkan Boss Monster).
- **Ukuran party bervariasi per stage:** **6–12 hero** tergantung misi.
- **Vertical Slice Lantai 1 (Stage 1–5):** `lib/hex-campaign.ts`, API `/api/game/campaign` & `/api/game/campaign/complete` (progres tersimpan di `User.campaignBattle` tanpa migrasi destruktif), halaman `/game/campaign`. Stage 1–4 memakai objektif tunggal eliminasi, crystal, pengawalan, eliminasi; Stage 5 boss. Data Campaign dibuat sebagai konfigurasi awal dan dapat dituning setelah playtest. Regresi: `scripts/hex-campaign-regression.ts`.

**Arah owner (v0.19):** Campaign wajib memakai Stat Hero; durasi stage tidak dibatasi target; Campaign **dimatangkan lebih dulu** sebelum Dungeon.

**Fase C.1 — Pematangan Campaign (v0.20, selesai; angka kerja menunggu playtest owner):**
- **Lantai 1–10 lengkap = 50 stage** (5 stage per lantai, stage ke-5 selalu Boss). Setiap lantai punya tema, nama musuh, dan boss unik. Objektif tetap tunggal per stage (kombinasi mulai Lantai 11 sesuai Fase C).

  | Lantai | Tema | Boss | Ciri boss |
  |---|---|---|---|
  | 1 | Gerbang Menara | Golem Kristal | Iron Will, telegraph |
  | 2 | Rawa Kabut | Ratu Lintah Rawa | Penyembuhan, telegraph |
  | 3 | Hutan Bara | Serigala Bara | Dash, Executioner |
  | 4 | Tebing Angin | Harpy Badai | Tembakan jarak jauh |
  | 5 | Katedral Cahaya | Malaikat Penghakim | Heal area, Iron Will |
  | 6 | Ruang Bayang | Bayang Kembar | Selubung Malam, dash |
  | 7 | Taman Kristal | Hydra Kristal | Bangkit kembali, nova |
  | 8 | Tungku Lava | Raja Magma | Mahkota Bara, Iron Will |
  | 9 | Puncak Badai | Roh Petir | Silence, telegraph berantai |
  | 10 | Takhta Gerhana | Penguasa Gerhana | Bangkit, Selubung Malam, silence, nova |
- **Mekanik boss:** (1) **Telegraph** — boss menandai area (hex oranye bertanda "!"); serangan jatuh di awal fase boss berikutnya dan mengenai siapa pun yang masih di area (pemain punya satu fase untuk menghindar; batal bila boss kalah). (2) **Fase 2** pada 50% HP — ATK boss naik dan boss memanggil pengawal.
- **Pengawalan:** target adalah **Kurir NPC** (bukan hero pemain) yang digerakkan pemain, tidak bisa menyerang, dan harus mencapai hex GOAL di sisi lawan; misi gagal bila Kurir gugur. Lawan berjaga di sekitar GOAL.
- **Musuh:** kekuatan = `0,75 × 1,2^(lantai−1) × (1 + 0,05 × (stage−1))` dari hero 1★ baru (100%). Skill role mulai Lantai 2, pasif role mulai Lantai 6. Guardian/Vanguard penjaga crystal dan pengawal boss bersikap **defensif**.
- **Party & ronde per stage:** party 6–12 (naik per lantai; boss +4, crystal +2); batas ronde per objektif: eliminasi 20, crystal 24, pengawalan 18, boss 30.
- **Deployment manual:** pemain memilih party lalu menempatkan setiap hero di zona biru sebelum bertarung (posisi musuh dan Kurir terlihat).
- **Hadiah diverifikasi server:** klien mengirim party, formasi, dan rekaman aksi; server memutar ulang pertarungan (engine deterministik) dengan stat hero dari database dan hanya memberi hadiah bila hasilnya menang.
- **Kurva kesulitan (simulasi bot-vs-bot `scripts/hex-campaign-balance.ts`, kekuatan minimum party relatif hero 1★ baru; bot lebih lemah dari manusia sehingga angka ini batas atas):** Lantai 1 ≈ 0,75–1,25 · Lantai 3 ≈ 1,25–2 · Lantai 5 ≈ 2–3 · Lantai 7 ≈ 3–5 · Lantai 9 ≈ 5–7 · Boss Lantai 10 ≈ 10. Sebagai acuan, hero 3★ yang dinaikkan ke 5★ level maks ≈ 5,6 dan hero 4★→6★ ≈ 11,4 (senjata menambah hingga +35%).
- Regresi: `scripts/hex-campaign-regression.ts` (50 stage, Kurir, telegraph, fase boss, replay).

**Fase D — Generator Hero (v0.21, implementasi vertical slice selesai):**
- `lib/hero-generator.ts` membuat genom deterministik per seed: identitas/nama, role, elemen, benua, cerita lokal, profil HP/ATK yang saling menyeimbangkan, skill aktif, pasif, dan `buildPower`.
- Anggaran bintang: 1★ = 1 aktif/0 pasif; 2★ = 1/1; 3–4★ = 2 aktif/1 pasif; 5★ = 3/1; 6–7★ = 3/2. Tier komponen bertambah dari 1 ke 4. Variasi stat dibatasi ±4% di 1★ hingga ±10% di 7★; HP dan ATK ditukar secara berpasangan agar total baseline tetap seimbang.
- Gacha membuat ID + seed unik per kartu dan tidak lagi memilih nama dari roster tetap. Daftar `/api/game/templates` tidak mengekspos roster kepada pemain. Koleksi, sintesis, workshop, tim, prototype hex, dan Campaign memakai `OwnedCard.genome`.
- Database hanya menyimpan 7 template internal (satu per bintang) untuk foreign key. 311 kartu lama preview sudah diberi genom, dipindah ke template internal, dan 60 identitas tetap dihapus. Progres bintang/level/XP/senjata tidak berubah.
- Gambar/ilustrasi tetap ditunda sampai seluruh konsep game final; UI hanya menampilkan teks, role, dan elemen.
- Bahasa generator memakai grammar lokal pada tahap ini (tanpa layanan/call AI eksternal). Model AI bahasa dapat dipasangkan kemudian setelah biaya, moderasi, cache, dan fallback final disetujui. Regresi: `scripts/hero-generator-regression.ts` (1.750 sampel lintas 1★–7★).

**Fase D.1 — Kematangan identitas hero (v0.22, keputusan owner; belum diimplementasikan):**
- Setiap hero wajib punya: nama, gelar, asal spesifik, profesi/peran lama, tujuan, ketakutan, kontradiksi, hubungan penting, benda pribadi, kebiasaan, cerita asal 3–5 kalimat, serangan dasar, skill, pasif, dan kutipan singkat.
- MVP paket budaya dimulai dari **Nusantara, Asia Timur, dan budaya orisinal Menara**. Asia Selatan, Asia Barat/Afrika Utara, dan Eropa menyusul; Afrika Sub-Sahara, Amerika, serta Oseania masuk setelah review budaya yang tepat tersedia.
- Siapkan 12 paket arketipe 6★ dan 7 paket era 7★; setiap 6★/7★ harus lolos kurasi narasi dan budaya. Kelangkaan tidak boleh meningkatkan statistik bebas; keistimewaan datang dari pola permainan dan konsekuensi, dengan minimal dua respons lawan.
- Nama tampil tidak boleh memakai suffix angka/hash, dan collision diselesaikan dengan nama/gelar alternatif dari paket yang sama—bukan pertukaran budaya acak atau kode.

**Lima contoh standar yang disetujui owner:**

| ★ | Nama & Gelar | Role/Elemen | Identitas mekanik |
|---|---|---|---|
| 1★ | **Budi Satria — Penjaga** | Guardian/Tanah | Perisai kecil untuk sekutu terdepan; mobilitas meningkat saat terlindung. Sederhana, tidak kuat sendiri. |
| 3★ | **Raka Sembada — Pemandu** | Support–Debuffer/Air | Mengubah jalur gerak dan mengurangi akurasi; efektif dengan status Air, tanpa damage atau heal besar. |
| 5★ | **Amara Pradani — Hakim Api** | Tactician/Api | Mengumpulkan “Hutang Debu” dari debuff tim lalu menghapusnya menjadi damage; butuh persiapan dan mengorbankan pertahanan. |
| 6★ | **Luh Sekar Jaya — Penjaga Hutan Abadi** | Guardian/Tanah | Damage yang dicegah menjadi Gema pantulan; sekali menahan sekutu dari gugur dengan kehilangan tempo. |
| 7★ | **Lin Hanyi — Penguasa Takdir Fajar** | Controller/Cahaya | Menandai efek masa depan; di bawah 50% HP masuk “Fase Tanpa Mahkota”, menukar ketahanan dengan timing serangan lebih cepat. |

Kelima karakter ini menjadi contoh arah, bukan roster tetap atau hero yang selalu dapat diperoleh. Sebelum implementasi, tim membuat bank nama/paket budaya, definisi skill berbasis mekanik engine yang ada, matriks counter, serta review konsistensi dan sensitivitas budaya.

**Setelah Fase D:** Dungeon (farming bahan herbal/bijih & XP untuk menutup tembok kesulitan Campaign), lalu Quest (harian/mingguan) dan Lantai 11+ dengan kombinasi objektif. Duel/PvP dievaluasi setelah Campaign terbukti.
