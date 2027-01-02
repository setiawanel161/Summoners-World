import type { HexPassive, HexSkillEffect } from './hex-battle';

export const ELEMENTS = ['Air', 'Api', 'Tanah', 'Angin', 'Kegelapan', 'Cahaya'] as const;
export type Element = (typeof ELEMENTS)[number];

export const HERO_ROLES = {
  Striker: { hp: 100, atk: 40, movement: 3, range: 1 },
  Ranger: { hp: 80, atk: 30, movement: 3, range: 4 },
  Mage: { hp: 80, atk: 20, movement: 3, range: 2 },
  Guardian: { hp: 160, atk: 20, movement: 2, range: 1 },
  Vanguard: { hp: 120, atk: 30, movement: 3, range: 1 },
  Support: { hp: 90, atk: 15, movement: 3, range: 3 },
} as const;
export type HeroRole = keyof typeof HERO_ROLES;

/** Internal star value for 7★ Prime. It is a stage of 7★, not an eighth star. */
export const PRIME_STAR = 8;
export const MIN_STAR = 1;
export const MAX_START_STAR = 7;

export const STAR_LEVEL_CAPS: Record<number, number> = { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100, 6: 150, 7: 250, [PRIME_STAR]: 250 };
export const GROWTH_PER_LEVEL = 0.01;

// Each starting star is stronger than the one below it by more than the extra cumulative levels
// the lower-origin hero could have earned, so higher origins stay ahead at the same star/level.
export const ORIGIN_MULTIPLIERS: Record<number, number> = (() => {
  const multipliers: Record<number, number> = { 1: 1 };
  for (let star = 2; star <= MAX_START_STAR; star += 1) {
    multipliers[star] = multipliers[star - 1] * (1 + GROWTH_PER_LEVEL * STAR_LEVEL_CAPS[star - 1]);
  }
  return multipliers;
})();

export const MAX_STAR_BY_START: Record<number, number> = { 1: 4, 2: 4, 3: 5, 4: 6, 5: 6, 6: 7, 7: PRIME_STAR };

export const STAR_GACHA_RATES: Array<{ star: number; rate: number; label: string }> = [
  { star: 1, rate: 0.4, label: '40%' },
  { star: 2, rate: 0.3, label: '30%' },
  { star: 3, rate: 0.2, label: '20%' },
  { star: 4, rate: 0.099, label: '9,9%' },
  { star: 5, rate: 0.00099, label: '0,099%' },
  { star: 6, rate: 0.000009, label: '0,0009%' },
  { star: 7, rate: 0.000001, label: '0,0001%' },
];

export const GACHA_COST = 100;
export const PACK_SIZE = 10;
export const PACK_COST = 900;
export const STARTER_PACKS = 5;
export const TEAM_SIZE = 8;

/** Base synthesis XP a consumed hero gives, by its starting star. */
export const FODDER_BASE_XP: Record<number, number> = { 1: 100, 2: 200, 3: 500, 4: 1500, 5: 5000, 6: 15000, 7: 50000 };
export const FODDER_INVESTED_XP_SHARE = 0.5;
export const SAME_ELEMENT_XP_BONUS = 0.2;
export const SYNTHESIS_GOLD_PER_XP = 0.1;
export const MAX_FODDER_PER_SYNTHESIS = 100;
/** Fodder at or above this starting star needs an explicit confirmation. */
export const CONFIRM_FODDER_STAR = 4;

export const HERB_INGREDIENTS = [
  { id: 'herb-1', tier: 1, name: 'Daun Embun', price: 50 },
  { id: 'herb-2', tier: 2, name: 'Akar Merah', price: 150 },
  { id: 'herb-3', tier: 3, name: 'Bunga Senja', price: 400 },
  { id: 'herb-4', tier: 4, name: 'Jamur Kristal', price: 1000 },
  { id: 'herb-5', tier: 5, name: 'Lumut Bulan', price: 3000 },
  { id: 'herb-6', tier: 6, name: 'Teratai Api', price: 8000 },
  { id: 'herb-7', tier: 7, name: 'Bunga Abadi', price: 20000 },
] as const;
/** Racikan Herbal ★N promotes a hero from N★ to the next star (★7 → 7★ Prime). */
export const POTION_GRADES = [1, 2, 3, 4, 5, 6, 7] as const;
export const POTION_BASE_RATES: Record<number, number> = { 1: 1, 2: 0.9, 3: 0.75, 4: 0.6, 5: 0.4, 6: 0.25, 7: 0.1 };
export const POTION_PITY_PER_FAILURE = 0.05;

export const FORGE_ORES = [
  { id: 'ore-1', tier: 1, name: 'Bijih Besi', price: 50 },
  { id: 'ore-2', tier: 2, name: 'Bijih Tembaga', price: 150 },
  { id: 'ore-3', tier: 3, name: 'Bijih Perak', price: 400 },
  { id: 'ore-4', tier: 4, name: 'Bijih Mithril', price: 1000 },
  { id: 'ore-5', tier: 5, name: 'Bijih Bintang', price: 3000 },
  { id: 'ore-6', tier: 6, name: 'Bijih Naga', price: 8000 },
  { id: 'ore-7', tier: 7, name: 'Bijih Surgawi', price: 20000 },
] as const;
/** Senjata ★N adds N × 5% ATK and can be equipped on heroes whose current star is at least N. */
export const WEAPON_GRADES = [1, 2, 3, 4, 5, 6, 7] as const;
export const WEAPON_ATK_BONUS_PER_GRADE = 0.05;

export const CONTINENTS = ['Asia', 'Eropa', 'Afrika', 'Amerika Utara', 'Amerika Selatan', 'Oseania'] as const;

export type HeroSkill = {
  name: string;
  kind: 'active' | 'passive';
  desc: string;
  /** Current star at which the skill becomes available; PRIME_STAR for the 7★ Prime passive. */
  unlockStar: number;
  combat: boolean;
  cooldown?: number;
  /** How an active combat skill behaves on the hex board. */
  battle?: HexSkillEffect;
  /** How a combat passive behaves on the hex board. */
  battlePassive?: HexPassive;
};

export type HeroTemplate = {
  id: string;
  name: string;
  title: string;
  continent: (typeof CONTINENTS)[number];
  startStar: number;
  role: HeroRole;
  element: Element;
  basicAttack: string;
  story: string;
  skills: HeroSkill[];
  statHpMultiplier?: number;
  statAtkMultiplier?: number;
};

const utility = (startStar: number, name: string, desc: string): HeroSkill[] =>
  [{ name, kind: 'passive', desc: `${desc} Tidak berpengaruh dalam pertarungan.`, unlockStar: startStar, combat: false }];
const passive = (unlockStar: number, name: string, desc: string, battlePassive: HexPassive): HeroSkill =>
  ({ name, kind: 'passive', desc, unlockStar, combat: true, battlePassive });
const active = (unlockStar: number, cooldown: number, name: string, desc: string, battle: HexSkillEffect): HeroSkill =>
  ({ name, kind: 'active', desc, unlockStar, combat: true, cooldown, battle });

export const HERO_TEMPLATES: HeroTemplate[] = [
  { id: 'hero-rin', name: 'Rin', title: 'Pengintai Muda', continent: 'Asia', startStar: 1, role: 'Striker', element: 'Angin',
    basicAttack: 'Sabetan Angin', story: 'Anak desa kaki menara yang diam-diam menghafal setiap jalan setapak di lantai pertama.',
    skills: utility(1, 'Semangat Belajar', '+5% XP tim setelah pertarungan.') },
  { id: 'hero-tobi', name: 'Tobi', title: 'Penjaga Gerbang Desa', continent: 'Afrika', startStar: 1, role: 'Guardian', element: 'Tanah',
    basicAttack: 'Dorongan Tameng', story: 'Penjaga gerbang yang lebih sering mengusir kambing daripada monster, tetapi tidak pernah mundur.',
    skills: utility(1, 'Kantong Tebal', '+5% gold setelah pertarungan.') },
  { id: 'hero-pia', name: 'Pia', title: 'Tabib Magang', continent: 'Oseania', startStar: 1, role: 'Support', element: 'Air',
    basicAttack: 'Percikan Embun', story: 'Murid tabib yang membawa terlalu banyak botol ramuan dan terlalu sedikit keberanian.',
    skills: utility(1, 'Ramuan Sisa', 'Peluang kecil mendapat bahan herbal tambahan setelah dungeon.') },
  { id: 'hero-ganda', name: 'Ganda', title: 'Pemburu Kampung', continent: 'Amerika Selatan', startStar: 1, role: 'Ranger', element: 'Api',
    basicAttack: 'Panah Berapi', story: 'Pemburu yang naik menara demi membayar utang keluarganya.',
    skills: utility(1, 'Mata Pemburu', '+5% peluang menemukan item setelah pertarungan.') },
  { id: 'hero-bram', name: 'Bram', title: 'Pandai Besi', continent: 'Eropa', startStar: 2, role: 'Guardian', element: 'Tanah',
    basicAttack: 'Ayunan Palu', story: 'Pandai besi yang menempa ulang perisainya setiap kali pulang dari menara.',
    skills: utility(2, 'Tawar-Menawar', 'Diskon 5% biaya naik level.') },
  { id: 'hero-sela', name: 'Sela', title: 'Penyihir Sumur', continent: 'Asia', startStar: 2, role: 'Mage', element: 'Air',
    basicAttack: 'Bola Air', story: 'Penyihir desa yang hanya menguasai satu mantra, tetapi melafalkannya dengan sempurna.',
    skills: utility(2, 'Catatan Mantra', '+5% XP karakter setelah pertarungan.') },
  { id: 'hero-joko', name: 'Joko', title: 'Kuli Pelabuhan', continent: 'Asia', startStar: 2, role: 'Vanguard', element: 'Api',
    basicAttack: 'Tinju Bara', story: 'Kuli pelabuhan yang mengangkat peti seberat dua orang dan kini mengangkat tombak.',
    skills: utility(2, 'Kerja Lembur', '+5% gold dari campaign.') },
  { id: 'hero-yuna', name: 'Yuna', title: 'Penyanyi Kuil', continent: 'Eropa', startStar: 2, role: 'Ranger', element: 'Cahaya',
    basicAttack: 'Nada Cahaya', story: 'Penyanyi kuil yang percaya lagunya dapat terdengar sampai puncak menara.',
    skills: utility(2, 'Lagu Penghibur', '+5% peluang bahan herbal langka jatuh di dungeon.') },
  { id: 'hero-kael', name: 'Kael', title: 'Pendekar Bara', continent: 'Asia', startStar: 3, role: 'Striker', element: 'Api',
    basicAttack: 'Tebasan Api', story: 'Pendekar pengembara yang pedangnya tidak pernah padam sejak desanya terbakar.',
    skills: [
      passive(3, 'Naluri Pemburu', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(3, 2, 'Tebasan Bara', '150% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.5 }),
      active(4, 3, 'Langkah Api', 'Maju hingga 2 hex ke samping target, lalu menyerang 100% ATK.', { kind: 'dash', move: 2, power: 1 }),
      active(5, 4, 'Badai Bara', '120% ATK ke semua lawan di sekitar Kael.', { kind: 'nova', radius: 1, power: 1.2 }),
    ] },
  { id: 'hero-liora', name: 'Liora', title: 'Pemanah Badai', continent: 'Eropa', startStar: 3, role: 'Ranger', element: 'Angin',
    basicAttack: 'Panah Angin', story: 'Pemanah dari menara angin yang mencari kakaknya di lantai teratas.',
    skills: [
      passive(3, 'Bidikan Tenang', '+1 jangkauan jika Liora tidak bergerak pada giliran itu.', 'steadyAim'),
      active(3, 2, 'Panah Badai', '120% ATK pada jarak hingga 5 dan mendorong target 1 hex.', { kind: 'strike', range: 5, power: 1.2, push: true }),
      active(4, 3, 'Hujan Panah', '80% ATK ke area radius 1 pada jarak hingga 4.', { kind: 'area', range: 4, radius: 1, power: 0.8, friendlyFire: false }),
      active(5, 4, 'Mata Elang', '200% ATK ke 1 target pada jarak hingga 4, mengabaikan semua penghalang.', { kind: 'strike', range: 4, power: 2, ignoreBlockers: true }),
    ] },
  { id: 'hero-darius', name: 'Darius', title: 'Ksatria Malam', continent: 'Amerika Utara', startStar: 3, role: 'Guardian', element: 'Kegelapan',
    basicAttack: 'Hantaman Gelap', story: 'Ksatria yang dibuang ordonya karena melindungi seorang penyihir gelap.',
    skills: [
      passive(3, 'Tekad Besi', 'Menerima damage 10% lebih kecil saat HP di atas 50%.', 'ironWill'),
      active(3, 3, 'Perisai Gelap', 'Mendapat perisai 20% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.2 }),
      active(4, 2, 'Hantaman Perisai', '100% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1, push: true }),
      active(5, 4, 'Benteng Malam', 'Kawan yang berdekatan menerima damage 20% lebih kecil selama 1 ronde.', { kind: 'ward', range: 0, radius: 1, reduction: 0.2, excludeSelf: true }),
    ] },
  { id: 'hero-talia', name: 'Talia', title: 'Penyihir Arus', continent: 'Oseania', startStar: 3, role: 'Mage', element: 'Air',
    basicAttack: 'Riak Air', story: 'Penyihir pelaut yang membaca arus seperti membaca buku.',
    skills: [
      passive(3, 'Arus Lambat', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(3, 2, 'Gelombang', '100% ATK ke area radius 1 pada jarak hingga 3; mengenai kawan.', { kind: 'area', range: 3, radius: 1, power: 1, friendlyFire: true }),
      active(4, 2, 'Tombak Air', '160% ATK ke 1 target pada jarak hingga 3.', { kind: 'strike', range: 3, power: 1.6 }),
      active(5, 4, 'Pusaran', '130% ATK ke area radius 1 pada jarak hingga 3; lawan yang terkena tidak bisa bergerak selama 1 ronde.', { kind: 'area', range: 3, radius: 1, power: 1.3, friendlyFire: false, root: true }),
    ] },
  { id: 'hero-nerissa', name: 'Nerissa', title: 'Pendeta Mata Air', continent: 'Afrika', startStar: 4, role: 'Support', element: 'Air',
    basicAttack: 'Tetes Suci', story: 'Pendeta yang menjaga satu-satunya mata air jernih di dalam menara.',
    skills: [
      passive(4, 'Aliran Kehidupan', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(4, 2, 'Arus Pemulih', 'Memulihkan 30% HP maksimum Nerissa ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.3 }),
      active(4, 3, 'Kabut Pelindung', 'Kawan dalam radius 1 dari target (jarak hingga 3) menerima damage 15% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 1, reduction: 0.15 }),
      active(5, 4, 'Gelombang Suci', 'Memulihkan 20% HP semua kawan dalam radius 2.', { kind: 'healArea', radius: 2, percent: 0.2 }),
    ] },
  { id: 'hero-seraphine', name: 'Seraphine', title: 'Penyihir Fajar', continent: 'Eropa', startStar: 5, role: 'Mage', element: 'Cahaya',
    basicAttack: 'Kilau Fajar', story: 'Penyihir istana yang meninggalkan takhtanya untuk menyalakan kembali cahaya menara.',
    skills: [
      passive(5, 'Cahaya Terfokus', 'Damage skill area +10%.', 'focusedLight'),
      active(5, 2, 'Ledakan Cahaya', '100% ATK ke area radius 1 pada jarak hingga 3; mengenai kawan.', { kind: 'area', range: 3, radius: 1, power: 1, friendlyFire: true }),
      active(5, 3, 'Sinar Penghakiman', '180% ATK ke semua unit (termasuk kawan) dalam garis lurus 3 hex dari Seraphine.', { kind: 'line', length: 3, power: 1.8 }),
      active(5, 5, 'Fajar Baru', '150% ATK ke area radius 2 pada jarak hingga 4; mengenai kawan.', { kind: 'area', range: 4, radius: 2, power: 1.5, friendlyFire: true }),
    ] },
  { id: 'hero-draven', name: 'Draven', title: 'Bayang Tanpa Nama', continent: 'Amerika Utara', startStar: 6, role: 'Vanguard', element: 'Kegelapan',
    basicAttack: 'Sayatan Bayang', story: 'Pembunuh tanpa wajah yang mengaku pernah mencapai puncak menara—dan kembali.',
    skills: [
      passive(6, 'Selubung Malam', 'Kebal terhadap serangan pertama setiap ronde.', 'nightVeil'),
      active(6, 3, 'Langkah Bayang', 'Melompat hingga 3 hex melewati unit ke samping target, lalu menyerang 120% ATK.', { kind: 'dash', move: 3, power: 1.2, jump: true }),
      active(6, 2, 'Tikaman Senyap', '170% ATK ke lawan berdekatan; +50% jika target tidak berdekatan dengan kawannya.', { kind: 'strike', range: 1, power: 1.7, isolatedBonus: 0.5 }),
      active(6, 5, 'Malam Abadi', 'Lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.', { kind: 'silence', radius: 2 }),
    ] },
  { id: 'hero-aurelia', name: 'Aurelia', title: 'Ratu Api Abadi', continent: 'Amerika Selatan', startStar: 7, role: 'Guardian', element: 'Api',
    basicAttack: 'Hantaman Phoenix', story: 'Ratu kuno yang tersegel di jantung menara dan terbangun ketika menara mulai runtuh.',
    skills: [
      passive(7, 'Mahkota Bara', 'Penyerang jarak dekat menerima damage balik 10% ATK Aurelia.', 'emberCrown'),
      active(7, 3, 'Perisai Bara', 'Mendapat perisai 30% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.3 }),
      active(7, 4, 'Dinding Api', 'Membuat 3 hex api pada jarak hingga 3 selama 2 ronde; lawan yang berhenti atau terdorong ke hex api menerima 50% ATK.', { kind: 'firewall', range: 3, power: 0.5, rounds: 2 }),
      active(7, 5, 'Amukan Phoenix', '200% ATK ke semua lawan di sekitar Aurelia.', { kind: 'nova', radius: 1, power: 2 }),
      passive(PRIME_STAR, 'Kelahiran Kembali', 'Sekali per pertarungan, bangkit dengan 30% HP saat kalah.', 'rebirth'),
    ] },
  // 1★ — rekan cerita
  { id: 'hero-dimas', name: 'Dimas', title: 'Prajurit Ronda', continent: 'Asia', startStar: 1, role: 'Vanguard', element: 'Cahaya',
    basicAttack: 'Pukulan Lentera', story: 'Peronda malam yang selalu membawa lentera, bahkan di siang hari.',
    skills: utility(1, 'Jaga Malam', '+5% gold dari campaign.') },
  { id: 'hero-mira', name: 'Mira', title: 'Murid Perpustakaan', continent: 'Eropa', startStar: 1, role: 'Mage', element: 'Angin',
    basicAttack: 'Halaman Terbang', story: 'Penjaga perpustakaan yang belajar sihir dari buku yang seharusnya tidak ia baca.',
    skills: utility(1, 'Kutu Buku', '+5% XP karakter setelah pertarungan.') },
  { id: 'hero-oki', name: 'Oki', title: 'Pencopet Pasar', continent: 'Oseania', startStar: 1, role: 'Striker', element: 'Kegelapan',
    basicAttack: 'Tusukan Cepat', story: 'Pencopet kecil yang naik menara setelah mencopet peta milik orang yang salah.',
    skills: utility(1, 'Tangan Ringan', '+5% peluang menemukan item setelah pertarungan.') },
  { id: 'hero-sari', name: 'Sari', title: 'Petani Herbal', continent: 'Asia', startStar: 1, role: 'Support', element: 'Tanah',
    basicAttack: 'Lemparan Bibit', story: 'Petani yang mengenali setiap daun obat di ladang kaki menara.',
    skills: utility(1, 'Tangan Hijau', 'Peluang kecil mendapat bahan herbal tambahan setelah dungeon.') },
  { id: 'hero-lukas', name: 'Lukas', title: 'Nelayan Kekar', continent: 'Eropa', startStar: 1, role: 'Guardian', element: 'Air',
    basicAttack: 'Hantaman Dayung', story: 'Nelayan yang memakai tutup tong ikan sebagai perisai pertamanya.',
    skills: utility(1, 'Tangkapan Besar', '+5% gold setelah pertarungan.') },
  { id: 'hero-nala', name: 'Nala', title: 'Penggembala', continent: 'Afrika', startStar: 1, role: 'Ranger', element: 'Tanah',
    basicAttack: 'Batu Ketapel', story: 'Penggembala yang mampu menjatuhkan buah dari pohon tertinggi dengan ketapel.',
    skills: utility(1, 'Mata Tajam', '+5% peluang bijih tempa jatuh di dungeon.') },
  // 2★ — rekan cerita
  { id: 'hero-bima', name: 'Bima', title: 'Pegulat Desa', continent: 'Asia', startStar: 2, role: 'Striker', element: 'Tanah',
    basicAttack: 'Bantingan Bumi', story: 'Juara gulat tujuh desa yang ingin menguji tenaganya pada monster menara.',
    skills: utility(2, 'Juara Kampung', '+5% gold dari campaign.') },
  { id: 'hero-esme', name: 'Esme', title: 'Biarawati Muda', continent: 'Amerika Selatan', startStar: 2, role: 'Support', element: 'Cahaya',
    basicAttack: 'Doa Bercahaya', story: 'Biarawati yang kabur dari biara untuk merawat korban menara.',
    skills: utility(2, 'Berkah Kecil', '+5% XP tim setelah pertarungan.') },
  { id: 'hero-hugo', name: 'Hugo', title: 'Kurir Kuda', continent: 'Amerika Utara', startStar: 2, role: 'Vanguard', element: 'Angin',
    basicAttack: 'Terjangan Kurir', story: 'Kurir yang tidak pernah terlambat mengantar surat, bahkan ke lantai menara.',
    skills: utility(2, 'Jalan Pintas', 'Diskon 5% biaya sintesis.') },
  { id: 'hero-kira', name: 'Kira', title: 'Peramal Jalanan', continent: 'Asia', startStar: 2, role: 'Mage', element: 'Kegelapan',
    basicAttack: 'Kartu Bayang', story: 'Peramal yang ramalannya selalu benar, tetapi selalu terlambat satu hari.',
    skills: utility(2, 'Firasat', '+5% peluang bahan herbal langka jatuh di dungeon.') },
  { id: 'hero-rafa', name: 'Rafa', title: 'Pemancing Tombak', continent: 'Amerika Selatan', startStar: 2, role: 'Ranger', element: 'Air',
    basicAttack: 'Tombak Sungai', story: 'Pemancing sungai yang mampu menombak ikan dari jarak dua puluh langkah.',
    skills: utility(2, 'Umpan Jitu', '+5% peluang menemukan item setelah pertarungan.') },
  { id: 'hero-zuri', name: 'Zuri', title: 'Pelari Sabana', continent: 'Afrika', startStar: 2, role: 'Striker', element: 'Angin',
    basicAttack: 'Tendangan Angin', story: 'Pelari tercepat sabana yang ingin berlomba dengan angin di puncak menara.',
    skills: utility(2, 'Napas Panjang', '+5% XP karakter setelah pertarungan.') },
  // 3★
  { id: 'hero-arjuna', name: 'Arjuna', title: 'Pemanah Fajar', continent: 'Asia', startStar: 3, role: 'Ranger', element: 'Cahaya',
    basicAttack: 'Panah Fajar', story: 'Pemanah istana yang bersumpah tidak akan meleset sebelum menemukan gurunya.',
    skills: [
      passive(3, 'Fokus Fajar', '+1 jangkauan jika Arjuna tidak bergerak pada giliran itu.', 'steadyAim'),
      active(3, 2, 'Panah Terang', '140% ATK ke 1 target pada jarak hingga 4.', { kind: 'strike', range: 4, power: 1.4 }),
      active(4, 3, 'Panah Tembus', '170% ATK ke 1 target pada jarak hingga 4, mengabaikan semua penghalang.', { kind: 'strike', range: 4, power: 1.7, ignoreBlockers: true }),
      active(5, 4, 'Hujan Fajar', '90% ATK ke area radius 1 pada jarak hingga 4.', { kind: 'area', range: 4, radius: 1, power: 0.9, friendlyFire: false }),
    ] },
  { id: 'hero-brenna', name: 'Brenna', title: 'Perisai Tebing', continent: 'Eropa', startStar: 3, role: 'Guardian', element: 'Angin',
    basicAttack: 'Hempasan Tameng', story: 'Penjaga tebing berangin yang pernah menahan longsor dengan perisainya.',
    skills: [
      passive(3, 'Kaki Kokoh', 'Menerima damage 10% lebih kecil saat HP di atas 50%.', 'ironWill'),
      active(3, 2, 'Dorongan Badai', '100% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1, push: true }),
      active(4, 3, 'Tameng Angin', 'Mendapat perisai 20% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.2 }),
      active(5, 4, 'Tembok Tebing', 'Kawan yang berdekatan menerima damage 15% lebih kecil selama 1 ronde.', { kind: 'ward', range: 0, radius: 1, reduction: 0.15, excludeSelf: true }),
    ] },
  { id: 'hero-caspian', name: 'Caspian', title: 'Penyihir Kabut', continent: 'Eropa', startStar: 3, role: 'Mage', element: 'Kegelapan',
    basicAttack: 'Kabut Hitam', story: 'Sarjana sihir yang diusir akademi karena meneliti bayangan menara.',
    skills: [
      passive(3, 'Kabut Pekat', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(3, 2, 'Bola Bayang', '150% ATK ke 1 target pada jarak hingga 3.', { kind: 'strike', range: 3, power: 1.5 }),
      active(4, 3, 'Ledakan Kabut', '100% ATK ke area radius 1 pada jarak hingga 3; mengenai kawan.', { kind: 'area', range: 3, radius: 1, power: 1, friendlyFire: true }),
      active(5, 5, 'Bisu Malam', 'Lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.', { kind: 'silence', radius: 2 }),
    ] },
  { id: 'hero-dewi', name: 'Dewi', title: 'Dukun Sawah', continent: 'Asia', startStar: 3, role: 'Support', element: 'Tanah',
    basicAttack: 'Taburan Tanah', story: 'Dukun sawah yang dipercaya desa untuk menyembuhkan luka akibat menara.',
    skills: [
      passive(3, 'Akar Penyembuh', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(3, 2, 'Ramuan Tanah', 'Memulihkan 25% HP maksimum Dewi ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.25 }),
      active(4, 3, 'Pagar Lumpur', 'Kawan dalam radius 1 dari target (jarak hingga 3) menerima damage 10% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 1, reduction: 0.1 }),
      active(5, 4, 'Panen Raya', 'Memulihkan 15% HP semua kawan dalam radius 2.', { kind: 'healArea', radius: 2, percent: 0.15 }),
    ] },
  { id: 'hero-emeka', name: 'Emeka', title: 'Pemburu Gading', continent: 'Afrika', startStar: 3, role: 'Vanguard', element: 'Tanah',
    basicAttack: 'Tombak Gading', story: 'Pemburu yang bersumpah melindungi kawanan gajah dari monster menara.',
    skills: [
      passive(3, 'Naluri Pemburu', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(3, 2, 'Tusukan Gading', '140% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.4 }),
      active(4, 3, 'Serbuan Kawanan', 'Maju hingga 2 hex ke samping target, lalu menyerang 110% ATK.', { kind: 'dash', move: 2, power: 1.1 }),
      active(5, 4, 'Gempa Kecil', '110% ATK ke semua lawan di sekitar Emeka.', { kind: 'nova', radius: 1, power: 1.1 }),
    ] },
  { id: 'hero-freya', name: 'Freya', title: 'Pedang Fjord', continent: 'Eropa', startStar: 3, role: 'Striker', element: 'Air',
    basicAttack: 'Tebasan Fjord', story: 'Pendekar utara yang berlayar ke menara setelah kapal klannya tenggelam.',
    skills: [
      passive(3, 'Dingin Fjord', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(3, 2, 'Tebasan Es', '150% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.5 }),
      active(4, 3, 'Ombak Pedang', '130% ATK ke semua unit (termasuk kawan) dalam garis lurus 2 hex dari Freya.', { kind: 'line', length: 2, power: 1.3 }),
      active(5, 4, 'Pusaran Fjord', '120% ATK ke semua lawan di sekitar Freya.', { kind: 'nova', radius: 1, power: 1.2 }),
    ] },
  { id: 'hero-hiro', name: 'Hiro', title: 'Ninja Tanpa Klan', continent: 'Asia', startStar: 3, role: 'Striker', element: 'Kegelapan',
    basicAttack: 'Kunai Bayang', story: 'Ninja yang klannya lenyap dalam semalam di lantai ketujuh menara.',
    skills: [
      passive(3, 'Mata Pembunuh', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(3, 2, 'Tikaman Sunyi', '140% ATK ke lawan berdekatan; +40% jika target tidak berdekatan dengan kawannya.', { kind: 'strike', range: 1, power: 1.4, isolatedBonus: 0.4 }),
      active(4, 3, 'Langkah Bayang', 'Melompat hingga 2 hex melewati unit ke samping target, lalu menyerang 110% ATK.', { kind: 'dash', move: 2, power: 1.1, jump: true }),
      active(5, 4, 'Seribu Kunai', '180% ATK ke 1 target pada jarak hingga 2.', { kind: 'strike', range: 2, power: 1.8 }),
    ] },
  { id: 'hero-ines', name: 'Ines', title: 'Penari Angin', continent: 'Amerika Selatan', startStar: 3, role: 'Support', element: 'Angin',
    basicAttack: 'Kipas Angin', story: 'Penari festival yang tariannya konon dapat memanggil angin sejuk.',
    skills: [
      passive(3, 'Irama Sejuk', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(3, 2, 'Angin Sejuk', 'Memulihkan 25% HP maksimum Ines ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.25 }),
      active(4, 3, 'Tarian Kabut', 'Kawan dalam radius 1 dari target (jarak hingga 3) menerima damage 15% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 1, reduction: 0.15 }),
      active(5, 4, 'Tornado Kecil', '80% ATK ke area radius 1 pada jarak hingga 3; lawan yang terkena tidak bisa bergerak selama 1 ronde.', { kind: 'area', range: 3, radius: 1, power: 0.8, friendlyFire: false, root: true }),
    ] },
  { id: 'hero-kato', name: 'Kato', title: 'Penjaga Gunung Api', continent: 'Oseania', startStar: 3, role: 'Vanguard', element: 'Api',
    basicAttack: 'Kapak Lava', story: 'Penjaga kawah yang turun gunung ketika lava mulai mengalir ke arah menara.',
    skills: [
      passive(3, 'Kulit Lava', 'Penyerang jarak dekat menerima damage balik 10% ATK Kato.', 'emberCrown'),
      active(3, 2, 'Kapak Membara', '140% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.4, push: true }),
      active(4, 3, 'Letusan', '110% ATK ke semua lawan di sekitar Kato.', { kind: 'nova', radius: 1, power: 1.1 }),
      active(5, 4, 'Aliran Lava', 'Membuat 3 hex api pada jarak hingga 2 selama 2 ronde; lawan yang berhenti atau terdorong ke hex api menerima 40% ATK.', { kind: 'firewall', range: 2, power: 0.4, rounds: 2 }),
    ] },
  { id: 'hero-mara', name: 'Mara', title: 'Penyihir Padang', continent: 'Amerika Utara', startStar: 3, role: 'Mage', element: 'Cahaya',
    basicAttack: 'Sinar Padang', story: 'Penyihir pengembara yang membaca masa depan dari cahaya bintang.',
    skills: [
      passive(3, 'Cahaya Terarah', 'Damage skill area +10%.', 'focusedLight'),
      active(3, 2, 'Sinar Bintang', '150% ATK ke 1 target pada jarak hingga 3.', { kind: 'strike', range: 3, power: 1.5 }),
      active(4, 3, 'Garis Cahaya', '150% ATK ke semua unit (termasuk kawan) dalam garis lurus 3 hex dari Mara.', { kind: 'line', length: 3, power: 1.5 }),
      active(5, 4, 'Hujan Bintang', '110% ATK ke area radius 1 pada jarak hingga 3.', { kind: 'area', range: 3, radius: 1, power: 1.1, friendlyFire: false }),
    ] },
  // 4★
  { id: 'hero-ayasha', name: 'Ayasha', title: 'Pemburu Kanyon', continent: 'Amerika Utara', startStar: 4, role: 'Ranger', element: 'Tanah',
    basicAttack: 'Panah Batu', story: 'Pemburu kanyon yang mengikuti jejak binatang langka sampai ke dalam menara.',
    skills: [
      passive(4, 'Napas Tenang', '+1 jangkauan jika Ayasha tidak bergerak pada giliran itu.', 'steadyAim'),
      active(4, 2, 'Panah Bumi', '130% ATK pada jarak hingga 5 dan mendorong target 1 hex.', { kind: 'strike', range: 5, power: 1.3, push: true }),
      active(4, 3, 'Jerat Kanyon', '90% ATK ke area radius 1 pada jarak hingga 4; lawan yang terkena tidak bisa bergerak selama 1 ronde.', { kind: 'area', range: 4, radius: 1, power: 0.9, friendlyFire: false, root: true }),
      active(5, 4, 'Panah Longsor', '200% ATK ke 1 target pada jarak hingga 4, mengabaikan semua penghalang.', { kind: 'strike', range: 4, power: 2, ignoreBlockers: true }),
    ] },
  { id: 'hero-bastian', name: 'Bastian', title: 'Paladin Menara', continent: 'Eropa', startStar: 4, role: 'Guardian', element: 'Cahaya',
    basicAttack: 'Palu Suci', story: 'Paladin yang bertugas menjaga gerbang menara sampai gerbang itu runtuh.',
    skills: [
      passive(4, 'Sumpah Paladin', 'Menerima damage 10% lebih kecil saat HP di atas 50%.', 'ironWill'),
      active(4, 3, 'Perisai Suci', 'Mendapat perisai 25% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.25 }),
      active(4, 3, 'Aura Pelindung', 'Kawan yang berdekatan menerima damage 20% lebih kecil selama 1 ronde.', { kind: 'ward', range: 0, radius: 1, reduction: 0.2, excludeSelf: true }),
      active(5, 4, 'Palu Penghakiman', '150% ATK ke semua lawan di sekitar Bastian.', { kind: 'nova', radius: 1, power: 1.5 }),
    ] },
  { id: 'hero-citlali', name: 'Citlali', title: 'Pendeta Matahari', continent: 'Amerika Selatan', startStar: 4, role: 'Support', element: 'Api',
    basicAttack: 'Bara Matahari', story: 'Pendeta kuil matahari yang membawa api suci untuk menghangatkan lantai menara yang membeku.',
    skills: [
      passive(4, 'Hangat Matahari', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(4, 2, 'Api Pemulih', 'Memulihkan 30% HP maksimum Citlali ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.3 }),
      active(4, 4, 'Cincin Api', 'Membuat 3 hex api pada jarak hingga 3 selama 2 ronde; lawan yang berhenti atau terdorong ke hex api menerima 50% ATK.', { kind: 'firewall', range: 3, power: 0.5, rounds: 2 }),
      active(5, 4, 'Fajar Kuil', 'Memulihkan 20% HP semua kawan dalam radius 2.', { kind: 'healArea', radius: 2, percent: 0.2 }),
    ] },
  { id: 'hero-dante', name: 'Dante', title: 'Duelis Bara', continent: 'Eropa', startStar: 4, role: 'Striker', element: 'Api',
    basicAttack: 'Tusukan Bara', story: 'Duelis yang tidak pernah kalah, kecuali sekali—di lantai menara yang tak ia ingat.',
    skills: [
      passive(4, 'Haus Duel', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(4, 2, 'Tusukan Duel', '160% ATK ke lawan berdekatan; +40% jika target tidak berdekatan dengan kawannya.', { kind: 'strike', range: 1, power: 1.6, isolatedBonus: 0.4 }),
      active(4, 3, 'Langkah Duelis', 'Maju hingga 3 hex ke samping target, lalu menyerang 110% ATK.', { kind: 'dash', move: 3, power: 1.1 }),
      active(5, 4, 'Tarian Bara', '140% ATK ke semua lawan di sekitar Dante.', { kind: 'nova', radius: 1, power: 1.4 }),
    ] },
  { id: 'hero-kaia', name: 'Kaia', title: 'Pemburu Karang', continent: 'Oseania', startStar: 4, role: 'Ranger', element: 'Air',
    basicAttack: 'Harpun Karang', story: 'Penyelam karang yang menggunakan harpun untuk berburu monster laut menara.',
    skills: [
      passive(4, 'Arus Tenang', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(4, 2, 'Harpun Tarik', '140% ATK ke 1 target pada jarak hingga 5.', { kind: 'strike', range: 5, power: 1.4 }),
      active(4, 3, 'Hujan Harpun', '90% ATK ke area radius 1 pada jarak hingga 4.', { kind: 'area', range: 4, radius: 1, power: 0.9, friendlyFire: false }),
      active(5, 4, 'Ombak Pasang', '160% ATK ke semua unit (termasuk kawan) dalam garis lurus 4 hex dari Kaia.', { kind: 'line', length: 4, power: 1.6 }),
    ] },
  { id: 'hero-malik', name: 'Malik', title: 'Pengelana Gurun', continent: 'Afrika', startStar: 4, role: 'Vanguard', element: 'Kegelapan',
    basicAttack: 'Sabetan Pasir Hitam', story: 'Pengelana gurun yang mengejar badai hitam dari oasis yang hilang.',
    skills: [
      passive(4, 'Selubung Pasir', 'Kebal terhadap serangan pertama setiap ronde.', 'nightVeil'),
      active(4, 2, 'Sabetan Gurun', '150% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.5 }),
      active(4, 3, 'Lompatan Fatamorgana', 'Melompat hingga 3 hex melewati unit ke samping target, lalu menyerang 100% ATK.', { kind: 'dash', move: 3, power: 1, jump: true }),
      active(5, 5, 'Badai Hitam', 'Lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.', { kind: 'silence', radius: 2 }),
    ] },
  { id: 'hero-orin', name: 'Orin', title: 'Penyihir Awan', continent: 'Oseania', startStar: 4, role: 'Mage', element: 'Angin',
    basicAttack: 'Petir Kecil', story: 'Penyihir pulau yang mempelajari awan badai dari atas tiang kapal.',
    skills: [
      passive(4, 'Awan Fokus', 'Damage skill area +10%.', 'focusedLight'),
      active(4, 2, 'Sambaran Petir', '100% ATK ke area radius 1 pada jarak hingga 3; mengenai kawan.', { kind: 'area', range: 3, radius: 1, power: 1, friendlyFire: true }),
      active(4, 3, 'Tombak Petir', '170% ATK ke 1 target pada jarak hingga 3.', { kind: 'strike', range: 3, power: 1.7 }),
      active(5, 5, 'Badai Awan', '130% ATK ke area radius 2 pada jarak hingga 4; mengenai kawan.', { kind: 'area', range: 4, radius: 2, power: 1.3, friendlyFire: true }),
    ] },
  { id: 'hero-sora', name: 'Sora', title: 'Miko Langit', continent: 'Asia', startStar: 4, role: 'Support', element: 'Cahaya',
    basicAttack: 'Jimat Cahaya', story: 'Miko kuil langit yang menjaga lonceng yang berbunyi setiap kali menara berubah.',
    skills: [
      passive(4, 'Lonceng Kuil', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(4, 2, 'Jimat Pemulih', 'Memulihkan 30% HP maksimum Sora ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.3 }),
      active(4, 4, 'Lonceng Sunyi', 'Lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.', { kind: 'silence', radius: 2 }),
      active(5, 3, 'Tirai Langit', 'Kawan dalam radius 1 dari target (jarak hingga 3) menerima damage 20% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 1, reduction: 0.2 }),
    ] },
  { id: 'hero-thorne', name: 'Thorne', title: 'Ksatria Duri', continent: 'Amerika Utara', startStar: 4, role: 'Guardian', element: 'Kegelapan',
    basicAttack: 'Tameng Duri', story: 'Ksatria terkutuk yang zirahnya ditumbuhi duri dari hutan gelap menara.',
    skills: [
      passive(4, 'Zirah Duri', 'Penyerang jarak dekat menerima damage balik 10% ATK Thorne.', 'emberCrown'),
      active(4, 3, 'Perisai Duri', 'Mendapat perisai 25% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.25 }),
      active(4, 2, 'Hempasan Duri', '110% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.1, push: true }),
      active(5, 4, 'Hutan Duri', '130% ATK ke semua lawan di sekitar Thorne.', { kind: 'nova', radius: 1, power: 1.3 }),
    ] },
  { id: 'hero-vesna', name: 'Vesna', title: 'Pedang Musim Semi', continent: 'Eropa', startStar: 4, role: 'Striker', element: 'Angin',
    basicAttack: 'Tebasan Kelopak', story: 'Pendekar wanita yang mengejar badai musim semi yang membawa pergi adiknya.',
    skills: [
      passive(4, 'Angin Musim', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(4, 2, 'Tebasan Angin', '160% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.6 }),
      active(4, 3, 'Lompatan Kelopak', 'Melompat hingga 3 hex melewati unit ke samping target, lalu menyerang 110% ATK.', { kind: 'dash', move: 3, power: 1.1, jump: true }),
      active(5, 4, 'Badai Kelopak', '150% ATK ke semua unit (termasuk kawan) dalam garis lurus 3 hex dari Vesna.', { kind: 'line', length: 3, power: 1.5 }),
    ] },
  { id: 'hero-yara', name: 'Yara', title: 'Pejuang Sungai', continent: 'Amerika Selatan', startStar: 4, role: 'Vanguard', element: 'Air',
    basicAttack: 'Tombak Arus', story: 'Pejuang suku sungai yang menjaga hulu dari racun yang mengalir dari menara.',
    skills: [
      passive(4, 'Arus Deras', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(4, 2, 'Tombak Sungai', '140% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.4, push: true }),
      active(4, 3, 'Terjangan Arus', 'Maju hingga 2 hex ke samping target, lalu menyerang 120% ATK.', { kind: 'dash', move: 2, power: 1.2 }),
      active(5, 4, 'Pusaran Sungai', '120% ATK ke semua lawan di sekitar Yara.', { kind: 'nova', radius: 1, power: 1.2 }),
    ] },
  // 5★
  { id: 'hero-amani', name: 'Amani', title: 'Dukun Gerhana', continent: 'Afrika', startStar: 5, role: 'Support', element: 'Kegelapan',
    basicAttack: 'Bisikan Gerhana', story: 'Dukun yang lahir saat gerhana dan dapat mendengar suara dari lantai terdalam menara.',
    skills: [
      passive(5, 'Tirai Gerhana', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(5, 2, 'Sentuhan Gerhana', 'Memulihkan 35% HP maksimum Amani ke 1 kawan pada jarak hingga 3.', { kind: 'heal', range: 3, percent: 0.35 }),
      active(5, 4, 'Kutukan Sunyi', 'Lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.', { kind: 'silence', radius: 2 }),
      active(5, 4, 'Selubung Bayang', 'Kawan dalam radius 1 dari target (jarak hingga 3) menerima damage 20% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 1, reduction: 0.2 }),
    ] },
  { id: 'hero-leif', name: 'Leif', title: 'Raksasa Hutan', continent: 'Eropa', startStar: 5, role: 'Guardian', element: 'Tanah',
    basicAttack: 'Hantaman Batang', story: 'Penjaga hutan purba setinggi pohon yang bangun ketika akar menara menembus hutannya.',
    skills: [
      passive(5, 'Kulit Kayu', 'Menerima damage 10% lebih kecil saat HP di atas 50%.', 'ironWill'),
      active(5, 3, 'Kulit Batu', 'Mendapat perisai 30% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.3 }),
      active(5, 2, 'Hantaman Akar', '130% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.3, push: true }),
      active(5, 4, 'Hutan Pelindung', 'Kawan yang berdekatan menerima damage 25% lebih kecil selama 1 ronde.', { kind: 'ward', range: 0, radius: 1, reduction: 0.25, excludeSelf: true }),
    ] },
  { id: 'hero-rhea', name: 'Rhea', title: 'Pemanah Phoenix', continent: 'Amerika Utara', startStar: 5, role: 'Ranger', element: 'Api',
    basicAttack: 'Panah Phoenix', story: 'Pemanah yang busurnya dibuat dari bulu phoenix yang jatuh dari puncak menara.',
    skills: [
      passive(5, 'Mata Phoenix', '+1 jangkauan jika Rhea tidak bergerak pada giliran itu.', 'steadyAim'),
      active(5, 2, 'Panah Api', '160% ATK ke 1 target pada jarak hingga 5.', { kind: 'strike', range: 5, power: 1.6 }),
      active(5, 4, 'Hujan Bara', '110% ATK ke area radius 1 pada jarak hingga 5.', { kind: 'area', range: 5, radius: 1, power: 1.1, friendlyFire: false }),
      active(5, 4, 'Panah Matahari', '220% ATK ke 1 target pada jarak hingga 4, mengabaikan semua penghalang.', { kind: 'strike', range: 4, power: 2.2, ignoreBlockers: true }),
    ] },
  { id: 'hero-soren', name: 'Soren', title: 'Pedang Cahaya', continent: 'Eropa', startStar: 5, role: 'Striker', element: 'Cahaya',
    basicAttack: 'Tebasan Cahaya', story: 'Ksatria muda yang memegang pedang cahaya peninggalan penjaga menara pertama.',
    skills: [
      passive(5, 'Pedang Adil', '+10% damage ke lawan dengan HP di bawah 50%.', 'executioner'),
      active(5, 2, 'Tebasan Fajar', '180% ATK ke 1 lawan yang berdekatan.', { kind: 'strike', range: 1, power: 1.8 }),
      active(5, 3, 'Kilat Cahaya', 'Maju hingga 3 hex ke samping target, lalu menyerang 130% ATK.', { kind: 'dash', move: 3, power: 1.3 }),
      active(5, 4, 'Cahaya Penghakiman', '170% ATK ke semua unit (termasuk kawan) dalam garis lurus 3 hex dari Soren.', { kind: 'line', length: 3, power: 1.7 }),
    ] },
  { id: 'hero-tamatea', name: 'Tamatea', title: 'Pejuang Haka', continent: 'Oseania', startStar: 5, role: 'Vanguard', element: 'Tanah',
    basicAttack: 'Hentakan Haka', story: 'Pejuang pulau yang tarian perangnya dapat mengguncang lantai menara.',
    skills: [
      passive(5, 'Semangat Haka', 'Penyerang jarak dekat menerima damage balik 10% ATK Tamatea.', 'emberCrown'),
      active(5, 2, 'Pukulan Bumi', '150% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.5, push: true }),
      active(5, 3, 'Terjangan Haka', 'Maju hingga 3 hex ke samping target, lalu menyerang 120% ATK.', { kind: 'dash', move: 3, power: 1.2 }),
      active(5, 4, 'Guncangan Haka', '150% ATK ke semua lawan di sekitar Tamatea.', { kind: 'nova', radius: 1, power: 1.5 }),
    ] },
  { id: 'hero-ishani', name: 'Ishani', title: 'Penyihir Agni', continent: 'Asia', startStar: 5, role: 'Mage', element: 'Api',
    basicAttack: 'Percik Agni', story: 'Penyihir kuil api yang mencari bara pertama yang menyalakan menara.',
    skills: [
      passive(5, 'Api Terpusat', 'Damage skill area +10%.', 'focusedLight'),
      active(5, 2, 'Bola Agni', '110% ATK ke area radius 1 pada jarak hingga 3; mengenai kawan.', { kind: 'area', range: 3, radius: 1, power: 1.1, friendlyFire: true }),
      active(5, 4, 'Dinding Agni', 'Membuat 3 hex api pada jarak hingga 3 selama 2 ronde; lawan yang berhenti atau terdorong ke hex api menerima 60% ATK.', { kind: 'firewall', range: 3, power: 0.6, rounds: 2 }),
      active(5, 5, 'Neraka Kecil', '140% ATK ke area radius 2 pada jarak hingga 4; mengenai kawan.', { kind: 'area', range: 4, radius: 2, power: 1.4, friendlyFire: true }),
    ] },
  // 6★
  { id: 'hero-kazimir', name: 'Kazimir', title: 'Archmage Kelam', continent: 'Eropa', startStar: 6, role: 'Mage', element: 'Kegelapan',
    basicAttack: 'Pecahan Kelam', story: 'Archmage yang menjual namanya kepada menara untuk mendapatkan kekuatan terlarang.',
    skills: [
      passive(6, 'Pikiran Kelam', 'Damage skill area +10%.', 'focusedLight'),
      active(6, 2, 'Tombak Kelam', '190% ATK ke 1 target pada jarak hingga 3.', { kind: 'strike', range: 3, power: 1.9 }),
      active(6, 4, 'Jurang Bayang', '130% ATK ke area radius 1 pada jarak hingga 3; lawan yang terkena tidak bisa bergerak selama 1 ronde.', { kind: 'area', range: 3, radius: 1, power: 1.3, friendlyFire: false, root: true }),
      active(6, 5, 'Gerhana Total', '160% ATK ke area radius 2 pada jarak hingga 4; mengenai kawan.', { kind: 'area', range: 4, radius: 2, power: 1.6, friendlyFire: true }),
    ] },
  { id: 'hero-valen', name: 'Valen', title: 'Tombak Badai', continent: 'Amerika Selatan', startStar: 6, role: 'Vanguard', element: 'Angin',
    basicAttack: 'Tusukan Badai', story: 'Komandan pasukan pegunungan yang bertarung sendirian setelah pasukannya hilang di menara.',
    skills: [
      passive(6, 'Mata Badai', 'Kebal terhadap serangan pertama setiap ronde.', 'nightVeil'),
      active(6, 2, 'Tombak Petir', '170% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.7, push: true }),
      active(6, 3, 'Sambaran Badai', 'Melompat hingga 3 hex melewati unit ke samping target, lalu menyerang 140% ATK.', { kind: 'dash', move: 3, power: 1.4, jump: true }),
      active(6, 4, 'Angin Puyuh', '170% ATK ke semua lawan di sekitar Valen.', { kind: 'nova', radius: 1, power: 1.7 }),
    ] },
  { id: 'hero-astrid', name: 'Astrid', title: 'Pemanah Es Abadi', continent: 'Eropa', startStar: 6, role: 'Ranger', element: 'Air',
    basicAttack: 'Panah Es', story: 'Pemanah legendaris yang tersegel dalam es selama seratus tahun di lantai beku menara.',
    skills: [
      passive(6, 'Dingin Abadi', 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.', 'slowingStrike'),
      active(6, 2, 'Panah Beku', '170% ATK pada jarak hingga 5 dan mendorong target 1 hex.', { kind: 'strike', range: 5, power: 1.7, push: true }),
      active(6, 4, 'Badai Salju', '120% ATK ke area radius 1 pada jarak hingga 5; lawan yang terkena tidak bisa bergerak selama 1 ronde.', { kind: 'area', range: 5, radius: 1, power: 1.2, friendlyFire: false, root: true }),
      active(6, 4, 'Panah Kristal', '240% ATK ke 1 target pada jarak hingga 5, mengabaikan semua penghalang.', { kind: 'strike', range: 5, power: 2.4, ignoreBlockers: true }),
    ] },
  // 7★
  { id: 'hero-solenne', name: 'Solenne', title: 'Santa Cahaya Abadi', continent: 'Afrika', startStar: 7, role: 'Support', element: 'Cahaya',
    basicAttack: 'Sentuhan Surgawi', story: 'Santa kuno yang cahayanya dulu menjadi mercusuar bagi semua pendaki menara.',
    skills: [
      passive(7, 'Cahaya Kehidupan', 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.', 'lifeFlow'),
      active(7, 2, 'Mukjizat', 'Memulihkan 45% HP maksimum Solenne ke 1 kawan pada jarak hingga 4.', { kind: 'heal', range: 4, percent: 0.45 }),
      active(7, 4, 'Kubah Cahaya', 'Kawan dalam radius 2 dari target (jarak hingga 3) menerima damage 25% lebih kecil selama 1 ronde.', { kind: 'ward', range: 3, radius: 2, reduction: 0.25 }),
      active(7, 5, 'Fajar Abadi', 'Memulihkan 30% HP semua kawan dalam radius 2.', { kind: 'healArea', radius: 2, percent: 0.3 }),
      passive(PRIME_STAR, 'Kebangkitan Suci', 'Sekali per pertarungan, bangkit dengan 30% HP saat kalah.', 'rebirth'),
    ] },
  { id: 'hero-gorath', name: 'Gorath', title: 'Raja Gunung Api', continent: 'Afrika', startStar: 7, role: 'Guardian', element: 'Api',
    basicAttack: 'Tinju Magma', story: 'Raja raksasa yang tidur di dalam gunung api dan bangun untuk menagih utang menara.',
    skills: [
      passive(7, 'Tubuh Magma', 'Menerima damage 10% lebih kecil saat HP di atas 50%.', 'ironWill'),
      active(7, 3, 'Kulit Obsidian', 'Mendapat perisai 35% HP maksimum selama 1 ronde.', { kind: 'shield', percent: 0.35 }),
      active(7, 2, 'Tinju Gunung', '160% ATK dan mendorong lawan 1 hex.', { kind: 'strike', range: 1, power: 1.6, push: true }),
      active(7, 5, 'Letusan Agung', '200% ATK ke semua lawan dalam radius 2 dari Gorath.', { kind: 'nova', radius: 2, power: 2 }),
      passive(PRIME_STAR, 'Jantung Gunung', 'Sekali per pertarungan, bangkit dengan 30% HP saat kalah.', 'rebirth'),
    ] },
];

export function getHeroTemplate(id: string) {
  return HERO_TEMPLATES.find(template => template.id === id);
}

export function heroBaseStats(template: Pick<HeroTemplate, 'role' | 'startStar'>) {
  const role = HERO_ROLES[template.role];
  const multiplier = ORIGIN_MULTIPLIERS[template.startStar];
  return { hp: Math.round(role.hp * multiplier), atk: Math.round(role.atk * multiplier), movement: role.movement, range: role.range };
}

export function isValidProgress(startStar: number, star: number, level: number) {
  return Number.isInteger(startStar) && Number.isInteger(star) && Number.isInteger(level) &&
    startStar >= MIN_STAR && startStar <= MAX_START_STAR && star >= startStar && star <= MAX_STAR_BY_START[startStar] &&
    level >= 1 && level <= STAR_LEVEL_CAPS[star];
}

/** Levels earned across every star from the starting star; stats carry over when a promotion resets level to 1. */
export function cumulativeLevels(startStar: number, star: number, level: number) {
  if (!isValidProgress(startStar, star, level)) throw new Error('Progres karakter tidak valid.');
  let total = level - 1;
  for (let tier = startStar; tier < star; tier += 1) total += STAR_LEVEL_CAPS[tier] - 1;
  return total;
}

/** Rounds once at the end so a higher starting star never loses to rounding at the same star and level. */
export function heroStats(
  template: { role: string; startStar: number; statHpMultiplier?: number; statAtkMultiplier?: number },
  star: number,
  level: number,
  weaponGrade?: number | null,
) {
  const role = HERO_ROLES[template.role as HeroRole];
  if (!role) throw new Error('Role karakter tidak dikenal.');
  const scale = ORIGIN_MULTIPLIERS[template.startStar] * (1 + GROWTH_PER_LEVEL * cumulativeLevels(template.startStar, star, level));
  return {
    hp: Math.round(role.hp * scale * (template.statHpMultiplier ?? 1)),
    atk: Math.round(role.atk * scale * weaponAtkMultiplier(weaponGrade) * (template.statAtkMultiplier ?? 1)),
  };
}

export function xpToNextLevel(star: number, level: number) {
  return 20 * star * level;
}

/** Total XP ever put into a hero, used to refund part of it when the hero is consumed. */
export function investedXp(startStar: number, star: number, level: number, xp: number) {
  if (!isValidProgress(startStar, star, level)) throw new Error('Progres karakter tidak valid.');
  let total = xp;
  for (let s = startStar; s <= star; s += 1) {
    const top = s === star ? level : STAR_LEVEL_CAPS[s];
    for (let l = 1; l < top; l += 1) total += xpToNextLevel(s, l);
  }
  return total;
}

export function fodderXp(fodder: { startStar: number; star: number; level: number; xp: number; element: string }, targetElement: string) {
  const raw = FODDER_BASE_XP[fodder.startStar] + FODDER_INVESTED_XP_SHARE * investedXp(fodder.startStar, fodder.star, fodder.level, fodder.xp);
  return Math.floor(raw * (fodder.element === targetElement ? 1 + SAME_ELEMENT_XP_BONUS : 1));
}

/** Applies XP up to the current star's level cap; XP beyond the cap is wasted. */
export function applyXp(star: number, level: number, xp: number, gain: number) {
  const cap = STAR_LEVEL_CAPS[star];
  let pool = xp + gain;
  while (level < cap && pool >= xpToNextLevel(star, level)) {
    pool -= xpToNextLevel(star, level);
    level += 1;
  }
  if (level < cap) return { level, xp: pool, applied: gain, wasted: 0 };
  const wasted = Math.min(gain, pool);
  return { level: cap, xp: 0, applied: gain - wasted, wasted };
}

export function synthesisGoldCost(appliedXp: number) {
  return Math.ceil(appliedXp * SYNTHESIS_GOLD_PER_XP);
}

export function potionId(grade: number) {
  return `potion-${grade}`;
}

export function potionRecipe(grade: number) {
  const ingredients = [{ id: `herb-${grade}`, quantity: 3 }];
  if (grade >= 2) ingredients.push({ id: `herb-${grade - 1}`, quantity: 2 });
  return { ingredients, gold: 100 * grade * grade };
}

export function potionSuccessRate(grade: number, failures: number) {
  return Math.min(1, POTION_BASE_RATES[grade] + POTION_PITY_PER_FAILURE * Math.max(0, failures));
}

export function weaponId(grade: number) {
  return `weapon-${grade}`;
}

export function weaponRecipe(grade: number) {
  const ingredients = [{ id: `ore-${grade}`, quantity: 3 }];
  if (grade >= 2) ingredients.push({ id: `ore-${grade - 1}`, quantity: 2 });
  return { ingredients, gold: 100 * grade * grade };
}

/** Forging uses the same success rates and pity as potions, tracked under `weapon-N` keys. */
export function weaponSuccessRate(grade: number, failures: number) {
  return potionSuccessRate(grade, failures);
}

export function weaponAtkMultiplier(weaponGrade?: number | null) {
  return 1 + WEAPON_ATK_BONUS_PER_GRADE * (weaponGrade ?? 0);
}

export function canEquipWeapon(star: number, grade: number) {
  return WEAPON_GRADES.includes(grade as (typeof WEAPON_GRADES)[number]) && grade <= Math.min(star, MAX_START_STAR);
}

export function itemName(itemId: string) {
  const material = [...HERB_INGREDIENTS, ...FORGE_ORES].find(h => h.id === itemId);
  if (material) return material.name;
  const [kind, grade] = itemId.split('-');
  if (kind === 'weapon') return `Senjata Tempa ★${grade}`;
  return `Racikan Herbal ★${grade}`;
}

/** Level requirement only; promotion also consumes one Racikan Herbal ★(current star, 7 for Prime). */
export function canPromote(startStar: number, star: number, level: number) {
  return star < MAX_STAR_BY_START[startStar] && level >= STAR_LEVEL_CAPS[star];
}

export function isSkillUnlocked(skill: Pick<HeroSkill, 'unlockStar'>, star: number) {
  return skill.unlockStar <= star;
}

export function starLabel(star: number) {
  return star === PRIME_STAR ? '7★ Prime' : `${star}★`;
}

export function rollStartStar(random = Math.random()) {
  let cumulative = 0;
  for (const { star, rate } of STAR_GACHA_RATES) {
    cumulative += rate;
    if (random < cumulative) return star;
  }
  return 1;
}

export function getStarColor(star: number): string {
  if (star >= 7) return 'text-rose-400';
  if (star === 6) return 'text-orange-400';
  if (star === 5) return 'text-yellow-400';
  if (star === 4) return 'text-purple-400';
  if (star === 3) return 'text-sky-400';
  if (star === 2) return 'text-emerald-400';
  return 'text-zinc-400';
}
