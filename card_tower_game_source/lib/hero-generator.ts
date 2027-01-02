import {
  CONTINENTS,
  ELEMENTS,
  HERO_ROLES,
  HERO_TEMPLATES,
  MAX_STAR_BY_START,
  MAX_START_STAR,
  type Element,
  type HeroRole,
  type HeroSkill,
  type HeroTemplate,
} from './game-data';
import type { HexPassive, HexSkillEffect } from './hex-battle';

export const HERO_GENOME_VERSION = 1;

export function internalGeneratorTemplateId(startStar: number): string {
  return `generated-star-${startStar}`;
}

export function internalGeneratorTemplate(startStar: number): HeroTemplate {
  if (!Number.isInteger(startStar) || startStar < 1 || startStar > MAX_START_STAR) {
    throw new Error('Bintang template generator tidak valid.');
  }
  return {
    id: internalGeneratorTemplateId(startStar),
    name: `Hero Unik ${startStar}★`,
    title: 'Generator Internal',
    continent: 'Asia',
    startStar,
    role: 'Striker',
    element: 'Api',
    basicAttack: 'Serangan Menara',
    story: 'Identitas nyata disimpan pada genom kartu.',
    skills: [],
  };
}

export interface HeroGenome {
  version: typeof HERO_GENOME_VERSION;
  origin: 'generated' | 'legacy';
  seed: string;
  name: string;
  title: string;
  continent: (typeof CONTINENTS)[number];
  startStar: number;
  role: HeroRole;
  element: Element;
  basicAttack: string;
  story: string;
  skills: HeroSkill[];
  statProfile: { hp: number; atk: number };
  buildPower: number;
}

export const HERO_STAR_BUDGETS: Record<number, { points: number; activeSlots: number; passiveSlots: number; maxTier: number; variance: number }> = {
  1: { points: 4, activeSlots: 1, passiveSlots: 0, maxTier: 1, variance: 0.04 },
  2: { points: 7, activeSlots: 1, passiveSlots: 1, maxTier: 1, variance: 0.05 },
  3: { points: 13, activeSlots: 2, passiveSlots: 1, maxTier: 2, variance: 0.06 },
  4: { points: 16, activeSlots: 2, passiveSlots: 1, maxTier: 2, variance: 0.07 },
  5: { points: 22, activeSlots: 3, passiveSlots: 1, maxTier: 3, variance: 0.08 },
  6: { points: 29, activeSlots: 3, passiveSlots: 2, maxTier: 3, variance: 0.09 },
  7: { points: 38, activeSlots: 3, passiveSlots: 2, maxTier: 4, variance: 0.10 },
};

type ActiveComponent = {
  id: string;
  tier: number;
  cost: number;
  roles: HeroRole[];
  names: string[];
  cooldown: number;
  effect: HexSkillEffect;
  description: string;
};

type PassiveComponent = {
  id: string;
  tier: number;
  cost: number;
  roles: HeroRole[];
  names: string[];
  passive: HexPassive;
  description: string;
};

const ACTIVE_COMPONENTS: ActiveComponent[] = [
  { id: 'quick-strike', tier: 1, cost: 3, roles: ['Striker', 'Vanguard', 'Guardian', 'Ranger', 'Mage', 'Support'], names: ['Serangan Mantap', 'Tebasan Sigil', 'Hantaman Fajar'], cooldown: 2, effect: { kind: 'strike', range: 1, power: 1.2 }, description: 'Serangan 120% ATK ke lawan yang berdekatan.' },
  { id: 'long-shot', tier: 1, cost: 3, roles: ['Ranger', 'Mage', 'Support'], names: ['Anak Panah Rona', 'Titik Cahaya', 'Bidikan Rasi'], cooldown: 2, effect: { kind: 'strike', range: 3, power: 1.15 }, description: 'Serangan 115% ATK pada jarak hingga 3.' },
  { id: 'guard', tier: 1, cost: 3, roles: ['Guardian', 'Vanguard', 'Support'], names: ['Pelindung Kecil', 'Tekad Berdiri', 'Perisai Rona'], cooldown: 3, effect: { kind: 'shield', percent: 0.15 }, description: 'Mendapat perisai 15% HP maksimum selama 1 ronde.' },
  { id: 'mend', tier: 1, cost: 3, roles: ['Support', 'Mage'], names: ['Percikan Pulih', 'Bisikan Akar', 'Embun Penawar'], cooldown: 3, effect: { kind: 'heal', range: 2, percent: 0.2 }, description: 'Memulihkan 20% HP maksimum ke satu kawan pada jarak hingga 2.' },
  { id: 'push-strike', tier: 2, cost: 5, roles: ['Guardian', 'Vanguard', 'Striker', 'Ranger'], names: ['Dorongan Badai', 'Tumbuk Gelombang', 'Tolak Bayan'], cooldown: 3, effect: { kind: 'strike', range: 1, power: 1.35, push: true }, description: 'Serangan 135% ATK yang mendorong target 1 hex.' },
  { id: 'small-blast', tier: 2, cost: 5, roles: ['Mage', 'Ranger', 'Striker'], names: ['Ledak Rona', 'Letupan Sigil', 'Riuh Bintang'], cooldown: 3, effect: { kind: 'area', range: 3, radius: 1, power: 0.85, friendlyFire: false }, description: 'Serangan 85% ATK pada area radius 1 tanpa friendly fire.' },
  { id: 'wide-mend', tier: 2, cost: 5, roles: ['Support', 'Mage'], names: ['Lingkaran Pulih', 'Jubah Embun', 'Nyanyian Akar'], cooldown: 4, effect: { kind: 'healArea', radius: 2, percent: 0.15 }, description: 'Memulihkan 15% HP semua kawan dalam radius 2.' },
  { id: 'lunge', tier: 2, cost: 5, roles: ['Striker', 'Vanguard', 'Ranger'], names: ['Jejak Kilat', 'Luncur Sigil', 'Langkah Tebing'], cooldown: 3, effect: { kind: 'dash', move: 2, power: 1.1 }, description: 'Maju hingga 2 hex menuju sisi target lalu menyerang 110% ATK.' },
  { id: 'ward', tier: 3, cost: 7, roles: ['Guardian', 'Support'], names: ['Benteng Rona', 'Lingkar Tekad', 'Jaga Senja'], cooldown: 4, effect: { kind: 'ward', range: 2, radius: 1, reduction: 0.2 }, description: 'Kawan dalam radius 1 menerima damage 20% lebih kecil selama 1 ronde.' },
  { id: 'silence', tier: 3, cost: 7, roles: ['Mage', 'Support', 'Vanguard'], names: ['Hening Tanda', 'Tutupan Suara', 'Malam Sunyi'], cooldown: 5, effect: { kind: 'silence', radius: 2 }, description: 'Membuat lawan dalam radius 2 tidak dapat memakai skill selama 1 ronde.' },
  { id: 'nova', tier: 3, cost: 7, roles: ['Striker', 'Vanguard', 'Mage', 'Guardian'], names: ['Gelombang Bintang', 'Letusan Rona', 'Pusaran Tekad'], cooldown: 4, effect: { kind: 'nova', radius: 1, power: 1.35 }, description: 'Serangan 135% ATK ke semua lawan di sekitar.' },
  { id: 'telegraph', tier: 4, cost: 10, roles: ['Mage', 'Ranger', 'Guardian'], names: ['Vonis Menara', 'Langit Terpecah', 'Bulan Jatuh'], cooldown: 5, effect: { kind: 'telegraph', range: 4, radius: 1, power: 1.4 }, description: 'Menandai area radius 1; 140% ATK jatuh pada fase berikutnya.' },
  { id: 'firewall', tier: 4, cost: 10, roles: ['Mage', 'Guardian', 'Vanguard'], names: ['Dinding Rona', 'Pagar Bintang', 'Api Beku'], cooldown: 5, effect: { kind: 'firewall', range: 3, power: 0.55, rounds: 2 }, description: 'Membuat tiga hex berbahaya selama 2 ronde; tiap masuk menerima 55% ATK.' },
];

const PASSIVE_COMPONENTS: PassiveComponent[] = [
  { id: 'iron', tier: 1, cost: 2, roles: ['Guardian', 'Vanguard', 'Support'], names: ['Tekad Berakar', 'Baja Tenang', 'Kuat Menara'], passive: 'ironWill', description: 'Menerima damage 10% lebih kecil saat HP di atas 50%.' },
  { id: 'aim', tier: 1, cost: 2, roles: ['Ranger', 'Striker'], names: ['Bidikan Diam', 'Napas Jarak', 'Fokus Rona'], passive: 'steadyAim', description: '+1 jangkauan bila unit tidak bergerak pada giliran itu.' },
  { id: 'slow', tier: 1, cost: 2, roles: ['Mage', 'Support', 'Ranger'], names: ['Jejak Dingin', 'Untaian Akar', 'Arus Lambat'], passive: 'slowingStrike', description: 'Serangan dasar mengurangi gerak target 1 selama 1 ronde.' },
  { id: 'flow', tier: 2, cost: 4, roles: ['Support', 'Guardian'], names: ['Aliran Hidup', 'Napas Mata Air', 'Ritme Pulih'], passive: 'lifeFlow', description: 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase.' },
  { id: 'finish', tier: 2, cost: 4, roles: ['Striker', 'Vanguard', 'Ranger'], names: ['Mata Pemburu', 'Naluri Akhir', 'Tekad Pemungkas'], passive: 'executioner', description: '+10% damage ke lawan dengan HP di bawah 50%.' },
  { id: 'light', tier: 2, cost: 4, roles: ['Mage', 'Support'], names: ['Cahaya Fokus', 'Rona Terkunci', 'Pijar Tenang'], passive: 'focusedLight', description: 'Damage skill area +10%.' },
  { id: 'thorn', tier: 3, cost: 6, roles: ['Guardian', 'Vanguard'], names: ['Mahkota Duri', 'Pelindung Membara', 'Balas Rona'], passive: 'emberCrown', description: 'Penyerang jarak dekat menerima damage balik 10% ATK.' },
  { id: 'veil', tier: 4, cost: 8, roles: ['Ranger', 'Striker', 'Mage', 'Vanguard'], names: ['Selubung Senja', 'Jubah Bayang', 'Kain Rahasia'], passive: 'nightVeil', description: 'Kebal terhadap serangan pertama setiap ronde.' },
];

const GIVEN_NAMES = ['Ari', 'Bela', 'Caro', 'Dara', 'Esha', 'Faro', 'Gita', 'Hana', 'Ilya', 'Jora', 'Kian', 'Lina', 'Mika', 'Nara', 'Orin', 'Pela', 'Qila', 'Rava', 'Sena', 'Tara', 'Umar', 'Vira', 'Wira', 'Yara', 'Zeno'];
const EPITHETS = ['Penjaga', 'Pengembara', 'Peramal', 'Penyulam', 'Penari', 'Pemburu', 'Pemantau', 'Penuntun', 'Perintis', 'Pewarung'] as const;
const ORIGIN_STORIES = [
  'datang dari desa di bawah menara dengan janji yang tidak pernah ditulis',
  'terbangun ketika namanya dipanggil dari ruang kosong',
  'mencari seseorang yang dihapus dari ingatan warga menara',
  'mengumpulkan serpihan peta menuju lantai yang tidak terdaftar',
  'percaya setiap kekalahan adalah pesan dari menara',
  'naik menara untuk mengubah satu kejadian di masa lalu',
];

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
  return value;
}

function rng(seed: string): () => number {
  let state = hash(seed) || 1;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(values: readonly T[], random: () => number): T {
  if (!values.length) throw new Error('Tidak ada komponen generator yang tersedia.');
  return values[Math.floor(random() * values.length)]!;
}

function uniqueSelections<T>(source: readonly T[], count: number, fits: (item: T) => boolean, random: () => number): T[] {
  const pool = source.filter(fits);
  const result: T[] = [];
  while (result.length < count && pool.length) result.push(pool.splice(Math.floor(random() * pool.length), 1)[0]!);
  return result;
}

function elementAttack(element: Element, role: HeroRole): string {
  const labels: Record<Element, string> = {
    Air: 'Percik', Api: 'Bara', Tanah: 'Pecahan', Angin: 'Sayatan', Kegelapan: 'Bayang', Cahaya: 'Kilau',
  };
  const actions: Record<HeroRole, string> = {
    Striker: 'Tebasan', Ranger: 'Bidikan', Mage: 'Sihir', Guardian: 'Tameng', Vanguard: 'Tusuk', Support: 'Pancar',
  };
  return `${actions[role]} ${labels[element]}`;
}

export function generateHeroGenome(seed: string, startStar: number): HeroGenome {
  if (!Number.isInteger(startStar) || startStar < 1 || startStar > MAX_START_STAR) throw new Error('Bintang awal tidak valid.');
  const random = rng(`${seed}:${startStar}`);
  const role = pick(Object.keys(HERO_ROLES) as HeroRole[], random);
  const element = pick(ELEMENTS, random);
  const continent = pick(CONTINENTS, random);
  const budget = HERO_STAR_BUDGETS[startStar];
  const codename = pick(GIVEN_NAMES, random);
  const uniqueCode = `${hash(seed).toString(36)}${hash(`hero:${seed}`).toString(36)}`.slice(0, 7).toUpperCase();
  const name = `${codename} ${uniqueCode}`;
  const title = `${pick(EPITHETS, random)} ${element}`;

  const passives = uniqueSelections(PASSIVE_COMPONENTS, budget.passiveSlots,
    component => component.tier <= budget.maxTier && component.cost <= budget.points && component.roles.includes(role), random);
  let remaining = budget.points - passives.reduce((sum, component) => sum + component.cost, 0);
  const activePool = [...ACTIVE_COMPONENTS].filter(component =>
    component.tier <= budget.maxTier && component.cost <= budget.points && component.roles.includes(role));
  const actives: ActiveComponent[] = [];
  while (actives.length < budget.activeSlots) {
    const slotsLeft = budget.activeSlots - actives.length - 1;
    const candidates = activePool.filter(component => {
      if (component.cost > remaining || actives.includes(component)) return false;
      const cheaper = activePool
        .filter(other => !actives.includes(other) && other !== component)
        .map(other => other.cost)
        .sort((a, b) => a - b)
        .slice(0, slotsLeft);
      return cheaper.length >= slotsLeft && component.cost + cheaper.reduce((sum, cost) => sum + cost, 0) <= remaining;
    });
    if (!candidates.length) {
      const fallback = activePool.find(component => component.cost <= remaining && !actives.includes(component));
      if (!fallback) throw new Error(`Anggaran skill bintang ${startStar} tidak dapat dipenuhi.`);
      actives.push(fallback);
      remaining -= fallback.cost;
      continue;
    }
    const chosen = pick(candidates, random);
    actives.push(chosen);
    remaining -= chosen.cost;
  }

  const maxUnlock = MAX_STAR_BY_START[startStar];
  const skills: HeroSkill[] = [];
  const usedNames = new Set<string>();
  for (const component of passives) {
    let skillName = pick(component.names, random);
    if (usedNames.has(skillName)) skillName = `${skillName} ${uniqueCode}`;
    usedNames.add(skillName);
    skills.push({ kind: 'passive', name: skillName, desc: component.description, unlockStar: startStar, combat: true, battlePassive: component.passive });
  }
  for (let index = 0; index < actives.length; index += 1) {
    const component = actives[index]!;
    let skillName = pick(component.names, random);
    if (usedNames.has(skillName)) skillName = `${skillName} ${index + 1}`;
    usedNames.add(skillName);
    const unlockStar = Math.min(maxUnlock, startStar + index);
    skills.push({ kind: 'active', name: skillName, desc: component.description, unlockStar, combat: true, cooldown: component.cooldown, battle: component.effect });
  }
  const statShift = (random() * 2 - 1) * budget.variance;
  const statProfile = { hp: 1 + statShift, atk: 1 - statShift };
  const buildPower = 1 - remaining / Math.max(1, budget.points);

  const genome: HeroGenome = {
    version: HERO_GENOME_VERSION,
    origin: 'generated',
    seed,
    name,
    title,
    continent,
    startStar,
    role,
    element,
    basicAttack: elementAttack(element, role),
    story: `${name}, ${title.toLowerCase()} dari ${continent}, ${pick(ORIGIN_STORIES, random)}.`,
    skills,
    statProfile,
    buildPower,
  };
  assertHeroGenome(genome);
  return genome;
}

export function assertHeroGenome(genome: HeroGenome): void {
  const expected = HERO_STAR_BUDGETS[genome.startStar];
  if (!expected) throw new Error('Bintang generator tidak valid.');
  if (genome.version !== HERO_GENOME_VERSION) throw new Error('Versi genom hero tidak didukung.');
  if (!genome.seed || !genome.name || genome.skills.some(skill => !skill.name || !skill.desc)) throw new Error('Identitas hero tidak lengkap.');
  if (!Object.prototype.hasOwnProperty.call(HERO_ROLES, genome.role) || !ELEMENTS.includes(genome.element)) throw new Error('Role/elemen hero tidak valid.');
  if (genome.origin !== 'legacy' && genome.origin !== 'generated') throw new Error('Asal genom hero tidak valid.');
  const active = genome.skills.filter(skill => skill.kind === 'active').length;
  const passive = genome.skills.filter(skill => skill.kind === 'passive').length;
  if (genome.origin === 'generated' && (active !== expected.activeSlots || passive > expected.passiveSlots)) {
    throw new Error('Slot skill hero melebihi anggaran bintang.');
  }
  if (genome.skills.some(skill => skill.unlockStar < genome.startStar || skill.unlockStar > MAX_STAR_BY_START[genome.startStar])) throw new Error('Unlock skill hero tidak valid.');
  if (genome.statProfile.hp < 1 - expected.variance - 1e-9 || genome.statProfile.hp > 1 + expected.variance + 1e-9 ||
      Math.abs(genome.statProfile.hp + genome.statProfile.atk - 2) > 1e-9) throw new Error('Variasi stat hero tidak valid.');
}

export function parseHeroGenome(raw: unknown): HeroGenome | null {
  if (!raw || typeof raw !== 'object') return null;
  try {
    assertHeroGenome(raw as HeroGenome);
    return raw as HeroGenome;
  } catch {
    return null;
  }
}

export function legacyHeroGenome(template: HeroTemplate, seed: string): HeroGenome {
  const suffix = seed.replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase();
  const genome: HeroGenome = {
    version: HERO_GENOME_VERSION,
    origin: 'legacy',
    seed,
    name: `${template.name} ${suffix}`,
    title: template.title,
    continent: template.continent,
    startStar: template.startStar,
    role: template.role,
    element: template.element,
    basicAttack: template.basicAttack,
    story: template.story,
    skills: template.skills,
    statProfile: { hp: 1, atk: 1 },
    buildPower: 1,
  };
  // Legacy heroes intentionally retain their earned combat identity during migration.
  return genome;
}

export function genomeToTemplate(genome: HeroGenome, templateId: string): HeroTemplate {
  return {
    id: templateId,
    name: genome.name,
    title: genome.title,
    continent: genome.continent,
    startStar: genome.startStar,
    role: genome.role,
    element: genome.element,
    basicAttack: genome.basicAttack,
    story: genome.story,
    skills: genome.skills,
    statHpMultiplier: genome.statProfile.hp,
    statAtkMultiplier: genome.statProfile.atk,
  };
}

export function resolveHeroTemplate(card: { templateId: string; genome?: unknown }, fallback?: HeroTemplate | null): HeroTemplate {
  const genome = parseHeroGenome(card.genome);
  if (genome) return genomeToTemplate(genome, card.templateId);
  const template = fallback ?? HERO_TEMPLATES.find(candidate => candidate.id === card.templateId);
  if (!template) throw new Error('Hero tidak dikenal.');
  return template;
}
