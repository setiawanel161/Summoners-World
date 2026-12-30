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
export function heroStats(template: { role: string; startStar: number }, star: number, level: number, weaponGrade?: number | null) {
  const role = HERO_ROLES[template.role as HeroRole];
  if (!role) throw new Error('Role karakter tidak dikenal.');
  const scale = ORIGIN_MULTIPLIERS[template.startStar] * (1 + GROWTH_PER_LEVEL * cumulativeLevels(template.startStar, star, level));
  return { hp: Math.round(role.hp * scale), atk: Math.round(role.atk * scale * weaponAtkMultiplier(weaponGrade)) };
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
