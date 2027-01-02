import { HERO_ROLES } from './game-data';
import {
  DEFAULT_PLAYER_FORMATION,
  applyHexAction,
  createHexBattle,
  getHexBoard,
  hexDistance,
  isDeploymentHex,
  sameHex,
  type HexAction,
  type HexBattleState,
  type HexCell,
  type HexPassive,
  type HexRole,
  type HexSkill,
  type HexUnitSpec,
} from './hex-battle';

export type CampaignObjective = 'crystal' | 'eliminate' | 'escort' | 'boss';

export interface CampaignReward {
  /** Awarded only on the first clear of this stage. */
  firstClearGems: number;
  /** Awarded to every hero that cleared the stage. */
  xp: number;
  /** Gold coins awarded on every clear (halved on repeat clears). */
  coins: number;
}

export interface CampaignEscort {
  courier: HexUnitSpec;
  start: HexCell;
  goal: HexCell;
}

export interface CampaignStage {
  id: string;
  floor: number;
  stageNumber: number;
  floorName: string;
  name: string;
  briefing: string;
  objective: CampaignObjective;
  /** Exact number of heroes the player brings (6–12 depending on the mission). */
  partySize: number;
  maxRounds: number;
  /** Enemy strength relative to a fresh 1★ hero of the same role (100 = equal). */
  enemyPower: number;
  obstacles: HexCell[];
  enemies: HexUnitSpec[];
  enemyFormation: HexCell[];
  escort?: CampaignEscort;
  crystalHp?: number;
  rewards: CampaignReward;
  isBoss: boolean;
}

export interface CampaignStageProgress {
  clearCount: number;
  bestRounds: number;
  firstClearedAt: string;
}

export interface CampaignSaveData {
  clears: Record<string, CampaignStageProgress>;
}

export const CAMPAIGN_FLOOR_COUNT = 10;
export const CAMPAIGN_STAGES_PER_FLOOR = 5;
export const CAMPAIGN_MAX_ACTIONS = 6000;

const STAGE_ROUNDS: Record<CampaignObjective, number> = { eliminate: 20, crystal: 24, escort: 18, boss: 30 };
const COURIER_START: HexCell = { q: -4, r: 2 };
/** Goals sit deep on the enemy side; defenders deploy around them. */
const ESCORT_GOALS: HexCell[] = [{ q: 4, r: -4 }, { q: 3, r: 2 }, { q: 5, r: -2 }, { q: 4, r: 1 }];

const OBSTACLE_LAYOUTS: HexCell[][] = [
  [{ q: 0, r: 0 }],
  [{ q: -1, r: 0 }, { q: 1, r: 0 }, { q: 0, r: -1 }, { q: 0, r: 1 }],
  [{ q: -2, r: 0 }, { q: 2, r: 0 }],
  [{ q: -1, r: -1 }, { q: 1, r: 1 }],
  [{ q: -2, r: 1 }, { q: 2, r: -1 }],
  [{ q: 0, r: -2 }, { q: 0, r: 2 }, { q: -1, r: 1 }, { q: 1, r: -1 }],
  [{ q: -1, r: -2 }, { q: 1, r: 2 }, { q: 0, r: 0 }],
  [{ q: 1, r: -3 }, { q: -1, r: 3 }, { q: 0, r: 0 }, { q: 2, r: -2 }, { q: -2, r: 2 }],
];

/** Enemy deployment order: melee fill the front column first, ranged units the back columns. */
const FRONT_CELLS: HexCell[] = [
  { q: 3, r: -1 }, { q: 3, r: -2 }, { q: 3, r: 0 }, { q: 3, r: -3 }, { q: 3, r: 1 }, { q: 3, r: -4 }, { q: 3, r: 2 }, { q: 3, r: -5 },
];
const BACK_CELLS: HexCell[] = [
  { q: 4, r: -2 }, { q: 4, r: -1 }, { q: 4, r: -3 }, { q: 5, r: -2 }, { q: 5, r: -3 }, { q: 4, r: 1 },
  { q: 4, r: -4 }, { q: 5, r: -1 }, { q: 5, r: -4 }, { q: 5, r: 0 }, { q: 4, r: -5 }, { q: 5, r: -5 },
];
const MELEE_ROLES: readonly HexRole[] = ['Vanguard', 'Guardian', 'Striker'];

const ROLE_NOUN: Record<HexRole, string> = {
  Vanguard: 'Prajurit', Guardian: 'Perisai', Striker: 'Pemburu', Ranger: 'Pemanah', Mage: 'Penyihir', Support: 'Tabib',
};

const ROLE_SKILL: Record<HexRole, HexSkill> = {
  Vanguard: { id: 'e-hantam', name: 'Hantaman Perisai', desc: 'Pukulan kuat yang mendorong target.', cooldown: 3, effect: { kind: 'strike', range: 1, power: 1.3, push: true } },
  Guardian: { id: 'e-benteng', name: 'Benteng Diri', desc: 'Perisai 25% HP maksimum.', cooldown: 3, effect: { kind: 'shield', percent: 0.25 } },
  Striker: { id: 'e-terkam', name: 'Terkaman', desc: 'Melesat 2 hex lalu menyerang.', cooldown: 3, effect: { kind: 'dash', move: 2, power: 1.25 } },
  Ranger: { id: 'e-bidik', name: 'Bidikan Jauh', desc: 'Tembakan jarak 5 hex.', cooldown: 3, effect: { kind: 'strike', range: 5, power: 1.2 } },
  Mage: { id: 'e-ledak', name: 'Ledakan Sihir', desc: 'Area radius 1 dalam jarak 3.', cooldown: 3, effect: { kind: 'area', range: 3, radius: 1, power: 0.9, friendlyFire: false } },
  Support: { id: 'e-pulih', name: 'Pemulihan', desc: 'Memulihkan kawan dalam jarak 3.', cooldown: 2, effect: { kind: 'heal', range: 3, percent: 0.25 } },
};

const ROLE_PASSIVE: Record<HexRole, HexPassive> = {
  Vanguard: 'slowingStrike', Guardian: 'ironWill', Striker: 'executioner', Ranger: 'steadyAim', Mage: 'focusedLight', Support: 'lifeFlow',
};

const OBJECTIVE_ROLES: Record<Exclude<CampaignObjective, 'boss'>, HexRole[]> = {
  eliminate: ['Vanguard', 'Striker', 'Ranger', 'Mage', 'Guardian', 'Support', 'Striker', 'Ranger', 'Vanguard', 'Mage', 'Guardian', 'Striker'],
  crystal: ['Guardian', 'Vanguard', 'Ranger', 'Mage', 'Guardian', 'Striker', 'Support', 'Ranger', 'Vanguard', 'Mage', 'Striker', 'Guardian'],
  escort: ['Striker', 'Striker', 'Ranger', 'Vanguard', 'Mage', 'Striker', 'Ranger', 'Support', 'Vanguard', 'Mage', 'Striker', 'Ranger'],
};
const BOSS_GUARD_ROLES: HexRole[] = ['Vanguard', 'Ranger', 'Mage', 'Support', 'Guardian', 'Striker', 'Ranger', 'Mage', 'Vanguard', 'Support', 'Striker'];

interface BossDef {
  name: string;
  role: HexRole;
  element: string;
  hpMod: number;
  atkMod: number;
  passives: HexPassive[];
  skills: HexSkill[];
  phaseMessage: string;
  phaseAtk: number;
  summonRole: HexRole;
  summonName: string;
  summonCount: number;
  briefing: string;
}

interface FloorTheme {
  name: string;
  suffix: string;
  elements: [string, string];
  objectives: [Exclude<CampaignObjective, 'boss'>, Exclude<CampaignObjective, 'boss'>, Exclude<CampaignObjective, 'boss'>, Exclude<CampaignObjective, 'boss'>];
  stageNames: [string, string, string, string];
  boss: BossDef;
}

const quake = (name: string, radius: number, range: number, power: number, cooldown = 2): HexSkill => ({
  id: `boss-${name.toLowerCase().replace(/\s+/g, '-')}`,
  name,
  desc: `Menandai area radius ${radius}; menghantam pada giliran boss berikutnya.`,
  cooldown,
  effect: { kind: 'telegraph', range, radius, power },
});

const FLOORS: FloorTheme[] = [
  {
    name: 'Gerbang Menara', suffix: 'Menara', elements: ['Tanah', 'Angin'],
    objectives: ['eliminate', 'crystal', 'escort', 'eliminate'],
    stageNames: ['Gerbang Luar Menara', 'Koridor Kristal', 'Lorong Pengawalan', 'Barisan Terpadu'],
    boss: {
      name: 'Golem Kristal', role: 'Guardian', element: 'Tanah', hpMod: 1, atkMod: 1, passives: ['ironWill'],
      skills: [quake('Guncangan Kristal', 1, 3, 1.6)],
      phaseMessage: 'retak dan memanggil pengawal', phaseAtk: 0.2, summonRole: 'Vanguard', summonName: 'Pengawal Golem', summonCount: 2,
      briefing: 'Boss pertama Menara Hex. Hindari hex bertanda peringatan—Guncangan Kristal menghantam pada giliran berikutnya.',
    },
  },
  {
    name: 'Rawa Kabut', suffix: 'Rawa', elements: ['Air', 'Kegelapan'],
    objectives: ['crystal', 'eliminate', 'escort', 'crystal'],
    stageNames: ['Tepian Rawa', 'Altar Lumut', 'Jembatan Akar', 'Sarang Lintah'],
    boss: {
      name: 'Ratu Lintah Rawa', role: 'Mage', element: 'Air', hpMod: 0.95, atkMod: 1, passives: ['lifeFlow'],
      skills: [quake('Gelombang Rawa', 1, 4, 1.5), { id: 'boss-hisap', name: 'Hisap Darah', desc: 'Memulihkan kawan.', cooldown: 3, effect: { kind: 'heal', range: 3, percent: 0.12 } }],
      phaseMessage: 'memanggil lintah dari lumpur', phaseAtk: 0.2, summonRole: 'Striker', summonName: 'Lintah Rawa', summonCount: 2,
      briefing: 'Sang Ratu menyembuhkan pasukannya. Fokuskan serangan dan jangan berdiri di area gelombang.',
    },
  },
  {
    name: 'Hutan Bara', suffix: 'Bara', elements: ['Api', 'Tanah'],
    objectives: ['escort', 'eliminate', 'crystal', 'eliminate'],
    stageNames: ['Jalur Abu', 'Kuil Bara', 'Ladang Arang', 'Perkemahan Pemburu'],
    boss: {
      name: 'Serigala Bara', role: 'Striker', element: 'Api', hpMod: 0.8, atkMod: 1.25, passives: ['executioner'],
      skills: [{ id: 'boss-terkam', name: 'Terkaman Bara', desc: 'Melesat 3 hex lalu menyerang.', cooldown: 2, effect: { kind: 'dash', move: 3, power: 1.4 } }, quake('Lolongan Api', 1, 2, 1.5)],
      phaseMessage: 'melolong memanggil kawanan', phaseAtk: 0.3, summonRole: 'Striker', summonName: 'Serigala Muda', summonCount: 2,
      briefing: 'Serigala cepat dan mematikan bagi hero yang terluka. Lindungi barisan belakang.',
    },
  },
  {
    name: 'Tebing Angin', suffix: 'Tebing', elements: ['Angin', 'Air'],
    objectives: ['eliminate', 'escort', 'crystal', 'escort'],
    stageNames: ['Tangga Tebing', 'Sarang Elang', 'Jembatan Gantung', 'Menara Pengawas'],
    boss: {
      name: 'Harpy Badai', role: 'Ranger', element: 'Angin', hpMod: 0.85, atkMod: 1.15, passives: ['steadyAim'],
      skills: [{ id: 'boss-panah', name: 'Panah Badai', desc: 'Tembakan jarak 5 hex.', cooldown: 2, effect: { kind: 'strike', range: 5, power: 1.4 } }, quake('Pusaran Angin', 1, 5, 1.5, 3)],
      phaseMessage: 'memanggil pemanah tebing', phaseAtk: 0.2, summonRole: 'Ranger', summonName: 'Pemanah Tebing', summonCount: 2,
      briefing: 'Harpy menembak dari jauh. Dekati cepat dan pecah formasi pemanahnya.',
    },
  },
  {
    name: 'Katedral Cahaya', suffix: 'Katedral', elements: ['Cahaya', 'Api'],
    objectives: ['crystal', 'eliminate', 'eliminate', 'escort'],
    stageNames: ['Serambi Suci', 'Lorong Kaca Patri', 'Ruang Doa', 'Mimbar Agung'],
    boss: {
      name: 'Malaikat Penghakim', role: 'Mage', element: 'Cahaya', hpMod: 1.05, atkMod: 1, passives: ['focusedLight', 'ironWill'],
      skills: [quake('Vonis Cahaya', 2, 4, 1.4, 3), { id: 'boss-rahmat', name: 'Rahmat Suci', desc: 'Memulihkan kawan di sekitar.', cooldown: 3, effect: { kind: 'healArea', radius: 2, percent: 0.1 } }],
      phaseMessage: 'memanggil para penjaga suci', phaseAtk: 0.2, summonRole: 'Support', summonName: 'Tabib Suci', summonCount: 3,
      briefing: 'Vonis Cahaya menghantam area luas. Sebarkan formasi dan habisi tabib lebih dulu.',
    },
  },
  {
    name: 'Ruang Bayang', suffix: 'Bayang', elements: ['Kegelapan', 'Angin'],
    objectives: ['escort', 'crystal', 'eliminate', 'crystal'],
    stageNames: ['Aula Senyap', 'Labirin Cermin', 'Penjara Bayang', 'Gerbang Gelap'],
    boss: {
      name: 'Bayang Kembar', role: 'Striker', element: 'Kegelapan', hpMod: 0.7, atkMod: 1.25, passives: ['nightVeil', 'executioner'],
      skills: [{ id: 'boss-sergap', name: 'Sergapan Bayang', desc: 'Melompat 3 hex lalu menyerang.', cooldown: 2, effect: { kind: 'dash', move: 3, power: 1.35, jump: true } }, quake('Gerhana Kecil', 1, 3, 1.6)],
      phaseMessage: 'membelah diri', phaseAtk: 0.25, summonRole: 'Striker', summonName: 'Kembaran Bayang', summonCount: 2,
      briefing: 'Serangan pertama tiap ronde terhadap Bayang selalu meleset. Gunakan serangan pancingan sebelum pukulan utama.',
    },
  },
  {
    name: 'Taman Kristal', suffix: 'Kristal', elements: ['Tanah', 'Air'],
    objectives: ['eliminate', 'crystal', 'escort', 'eliminate'],
    stageNames: ['Kebun Permata', 'Air Mancur Beku', 'Lorong Akar Kristal', 'Rumah Kaca'],
    boss: {
      name: 'Hydra Kristal', role: 'Guardian', element: 'Air', hpMod: 0.8, atkMod: 1, passives: ['ironWill', 'rebirth'],
      skills: [quake('Semburan Tiga Kepala', 1, 3, 1.7), { id: 'boss-kibas', name: 'Kibasan Ekor', desc: 'Menghantam semua lawan di sekitar.', cooldown: 2, effect: { kind: 'nova', radius: 1, power: 1.2 } }],
      phaseMessage: 'menumbuhkan kepala baru', phaseAtk: 0.25, summonRole: 'Mage', summonName: 'Kepala Hydra', summonCount: 2,
      briefing: 'Hydra bangkit sekali setelah kalah. Simpan skill terkuat untuk kebangkitannya.',
    },
  },
  {
    name: 'Tungku Lava', suffix: 'Lava', elements: ['Api', 'Kegelapan'],
    objectives: ['crystal', 'escort', 'eliminate', 'escort'],
    stageNames: ['Pintu Tungku', 'Sungai Magma', 'Bengkel Pandai Api', 'Kawah Merah'],
    boss: {
      name: 'Raja Magma', role: 'Vanguard', element: 'Api', hpMod: 1.05, atkMod: 1.1, passives: ['emberCrown', 'ironWill'],
      skills: [quake('Letusan Kawah', 2, 3, 1.6, 3), { id: 'boss-tinju', name: 'Tinju Magma', desc: 'Pukulan yang mendorong target.', cooldown: 2, effect: { kind: 'strike', range: 1, power: 1.5, push: true } }],
      phaseMessage: 'meleleh dan memanggil penempa', phaseAtk: 0.3, summonRole: 'Vanguard', summonName: 'Penempa Lava', summonCount: 3,
      briefing: 'Menyerang Raja Magma dari jarak dekat membakar penyerang. Andalkan Ranger dan Mage.',
    },
  },
  {
    name: 'Puncak Badai', suffix: 'Badai', elements: ['Angin', 'Cahaya'],
    objectives: ['eliminate', 'escort', 'crystal', 'eliminate'],
    stageNames: ['Dataran Petir', 'Kuil Guntur', 'Jalan Awan', 'Mata Badai'],
    boss: {
      name: 'Roh Petir', role: 'Mage', element: 'Angin', hpMod: 1, atkMod: 1.15, passives: ['focusedLight'],
      skills: [quake('Sambaran Berantai', 1, 5, 1.8), { id: 'boss-sunyi', name: 'Dengung Guntur', desc: 'Lawan di sekitar tidak dapat memakai skill.', cooldown: 4, effect: { kind: 'silence', radius: 2 } }],
      phaseMessage: 'memecah diri menjadi percikan', phaseAtk: 0.3, summonRole: 'Mage', summonName: 'Percikan Petir', summonCount: 3,
      briefing: 'Roh Petir menyambar dari jarak 5 hex dan membungkam skill. Bergerak terus dan jangan menumpuk.',
    },
  },
  {
    name: 'Takhta Gerhana', suffix: 'Gerhana', elements: ['Kegelapan', 'Cahaya'],
    objectives: ['escort', 'crystal', 'eliminate', 'crystal'],
    stageNames: ['Gerbang Gerhana', 'Balairung Bintang', 'Koridor Senja', 'Tangga Takhta'],
    boss: {
      name: 'Penguasa Gerhana', role: 'Guardian', element: 'Kegelapan', hpMod: 0.75, atkMod: 0.95, passives: ['rebirth', 'nightVeil'],
      skills: [quake('Gerhana Total', 2, 4, 1.4), { id: 'boss-senja', name: 'Senja Abadi', desc: 'Lawan di sekitar tidak dapat memakai skill.', cooldown: 4, effect: { kind: 'silence', radius: 2 } }, { id: 'boss-gelombang', name: 'Gelombang Gelap', desc: 'Menghantam semua lawan di sekitar.', cooldown: 3, effect: { kind: 'nova', radius: 1, power: 1.3 } }],
      phaseMessage: 'membuka gerbang kegelapan', phaseAtk: 0.3, summonRole: 'Guardian', summonName: 'Pengawal Gerhana', summonCount: 2,
      briefing: 'Ujian terakhir Tier Dasar. Penguasa Gerhana bangkit sekali, membungkam skill, dan memanggil pengawal.',
    },
  },
];

/** Enemy stat multiplier: roughly +20% per floor and +5% per stage inside a floor. */
export function campaignEnemyMultiplier(floor: number, stageNumber: number): number {
  return 0.75 * 1.2 ** (floor - 1) * (1 + 0.05 * (stageNumber - 1));
}

function enemySpec(role: HexRole, name: string, label: string, element: string, mult: number, floor: number, ai?: 'defensive'): HexUnitSpec {
  const base = HERO_ROLES[role];
  return {
    name,
    label,
    role,
    element,
    maxHp: Math.round(base.hp * mult),
    atk: Math.max(1, Math.round(base.atk * mult)),
    movement: base.movement,
    range: base.range,
    skills: floor >= 2 ? [{ ...ROLE_SKILL[role], effect: { ...ROLE_SKILL[role].effect } }] : [],
    passives: floor >= 6 ? [ROLE_PASSIVE[role]] : [],
    ...(ai ? { ai } : {}),
  };
}

function placeEnemies(enemies: HexUnitSpec[], excluded: HexCell[], anchor?: HexCell): HexCell[] {
  const free = (cells: HexCell[]) => cells.filter(cell => !excluded.some(block => sameHex(block, cell)));
  const nearAnchor = (cells: HexCell[]) => anchor
    ? [...cells].sort((a, b) => hexDistance(a, anchor) - hexDistance(b, anchor))
    : cells;
  const front = nearAnchor(free(anchor ? [...FRONT_CELLS, ...BACK_CELLS] : FRONT_CELLS));
  const back = nearAnchor(free(anchor ? [...FRONT_CELLS, ...BACK_CELLS] : BACK_CELLS));
  const taken: HexCell[] = [];
  const take = (pool: HexCell[], fallback: HexCell[]) => {
    const cell = [...pool, ...fallback].find(candidate => !taken.some(used => sameHex(used, candidate)));
    if (!cell) throw new Error('Formasi lawan Campaign melebihi zona deployment.');
    taken.push(cell);
    return cell;
  };
  return enemies.map(enemy => enemy.objectiveTarget
    ? take(back, front)
    : MELEE_ROLES.includes(enemy.role) ? take(front, back) : take(back, front));
}

function clampParty(size: number): number {
  return Math.max(6, Math.min(12, size));
}

function buildStage(floorIndex: number, stageIndex: number): CampaignStage {
  const theme = FLOORS[floorIndex];
  const floor = floorIndex + 1;
  const stageNumber = stageIndex + 1;
  const isBoss = stageNumber === CAMPAIGN_STAGES_PER_FLOOR;
  const objective: CampaignObjective = isBoss ? 'boss' : theme.objectives[stageIndex];
  const mult = campaignEnemyMultiplier(floor, stageNumber);
  const baseParty = 6 + Math.floor((floor - 1) / 2);
  const partySize = clampParty(baseParty + (isBoss ? 4 : objective === 'crystal' ? 2 : 0) + (stageNumber === 4 ? 1 : 0));
  const obstacles = OBSTACLE_LAYOUTS[(floorIndex * 3 + stageIndex) % OBSTACLE_LAYOUTS.length].map(cell => ({ ...cell }));
  const element = (index: number) => theme.elements[index % 2];
  const enemies: HexUnitSpec[] = [];

  if (isBoss) {
    const boss = theme.boss;
    const summonMult = mult * 0.9;
    enemies.push({
      name: `${boss.name} (BOSS)`,
      label: 'BOSS',
      role: boss.role,
      element: boss.element,
      maxHp: Math.round(800 * mult * boss.hpMod),
      atk: Math.round(36 * mult * boss.atkMod),
      movement: HERO_ROLES[boss.role].movement,
      range: Math.max(HERO_ROLES[boss.role].range, 2),
      skills: boss.skills.map(skill => ({ ...skill, effect: { ...skill.effect } })),
      passives: [...boss.passives],
      objectiveTarget: true,
      bossPhase: {
        atHpPercent: 0.5,
        atkBonus: boss.phaseAtk,
        message: boss.phaseMessage,
        summon: Array.from({ length: boss.summonCount }, (_, index) =>
          enemySpec(boss.summonRole, boss.summonName, `S${index + 1}`, boss.element, summonMult, floor)),
      },
    });
    const guards = Math.min(11, partySize - 3 + Math.floor(floor / 4));
    for (let index = 0; index < guards; index += 1) {
      const role = BOSS_GUARD_ROLES[index % BOSS_GUARD_ROLES.length];
      enemies.push(enemySpec(role, `${ROLE_NOUN[role]} ${theme.suffix}`, `G${index + 1}`, element(index), mult * 0.9, floor, 'defensive'));
    }
  } else {
    const count = Math.min(12, partySize + Math.floor(floor / 4));
    const roles = OBJECTIVE_ROLES[objective as Exclude<CampaignObjective, 'boss'>];
    for (let index = 0; index < count; index += 1) {
      const role = roles[index % roles.length];
      const defensive = objective === 'crystal' && (role === 'Guardian' || role === 'Vanguard');
      enemies.push(enemySpec(role, `${ROLE_NOUN[role]} ${theme.suffix}`, `${ROLE_NOUN[role][0]}${index + 1}`, element(index), mult, floor, defensive ? 'defensive' : undefined));
    }
  }

  const goal = objective === 'escort' ? ESCORT_GOALS[(floorIndex + stageIndex) % ESCORT_GOALS.length] : undefined;
  const enemyFormation = placeEnemies(enemies, [...obstacles, ...(goal ? [goal] : [])], goal);
  const escort: CampaignEscort | undefined = goal ? {
    start: { ...COURIER_START },
    goal: { ...goal },
    courier: {
      name: 'Kurir Menara',
      label: 'KURIR',
      role: 'Support',
      element: null,
      maxHp: Math.round(400 * mult),
      atk: 1,
      movement: 2,
      range: 1,
      skills: [],
      passives: [],
      npc: true,
    },
  } : undefined;

  const name = isBoss ? `Penjaga Lantai ${floor} — ${theme.boss.name}` : theme.stageNames[stageIndex];
  const briefing = isBoss ? theme.boss.briefing : {
    eliminate: `Pasukan ${theme.suffix} menghadang di ${name}. Kalahkan seluruh lawan.`,
    crystal: `Crystal penstabil ${theme.name} dijaga ketat. Hancurkan Crystal lawan sambil melindungi Crystal sendiri.`,
    escort: `Kawal Kurir Menara hingga hex tujuan di seberang ${theme.name}. Jika Kurir gugur, misi gagal.`,
  }[objective as Exclude<CampaignObjective, 'boss'>];
  const growth = 1.3 ** (floor - 1) * (1 + 0.15 * stageIndex) * (isBoss ? 1.6 : 1);

  return {
    id: `${floor}-${stageNumber}`,
    floor,
    stageNumber,
    floorName: theme.name,
    name,
    briefing,
    objective,
    partySize,
    maxRounds: STAGE_ROUNDS[objective],
    enemyPower: Math.round(mult * 100),
    obstacles,
    enemies,
    enemyFormation,
    escort,
    crystalHp: objective === 'crystal' ? Math.round(300 * mult) : undefined,
    rewards: {
      firstClearGems: 2 + floor + (isBoss ? 5 + floor : 0),
      xp: Math.round(50 * growth),
      coins: Math.round(80 * growth),
    },
    isBoss,
  };
}

export const CAMPAIGN_STAGES: CampaignStage[] = FLOORS.flatMap((_, floorIndex) =>
  Array.from({ length: CAMPAIGN_STAGES_PER_FLOOR }, (__, stageIndex) => buildStage(floorIndex, stageIndex)));

export function getCampaignStage(stageId: string): CampaignStage | undefined {
  return CAMPAIGN_STAGES.find((s) => s.id === stageId);
}

/** Cells where the player may deploy heroes for this stage. */
export function getCampaignDeploymentCells(stage: CampaignStage): HexCell[] {
  return getHexBoard().filter(cell => isDeploymentHex(cell, 'A') &&
    !stage.obstacles.some(block => sameHex(block, cell)) &&
    !(stage.escort && sameHex(stage.escort.start, cell)));
}

export function getDefaultCampaignFormation(stage: CampaignStage, count: number): HexCell[] {
  const allowed = getCampaignDeploymentCells(stage);
  const preferred = DEFAULT_PLAYER_FORMATION.filter(cell => allowed.some(candidate => sameHex(candidate, cell)));
  return [...preferred, ...allowed.filter(cell => !preferred.some(used => sameHex(used, cell)))]
    .slice(0, count)
    .map(cell => ({ ...cell }));
}

export function createCampaignBattle(stage: CampaignStage, party: HexUnitSpec[], formation: HexCell[]): HexBattleState {
  if (party.length !== stage.partySize) throw new Error(`Misi ini membutuhkan tepat ${stage.partySize} hero.`);
  return createHexBattle(party, formation, stage.crystalHp ?? 1, 'A', stage.maxRounds, {
    enemies: stage.enemies,
    enemyFormation: stage.enemyFormation,
    obstacles: stage.obstacles,
    objective: stage.escort
      ? { type: 'escort', targetUnitId: 'n1', goal: stage.escort.goal }
      : { type: stage.objective as Exclude<CampaignObjective, 'escort'> },
    allies: stage.escort ? [stage.escort.courier] : [],
    allyFormation: stage.escort ? [stage.escort.start] : [],
    strictObjective: true,
  });
}

/** Rebuilds a battle from the player's recorded actions; the server uses this to verify rewards. */
export function replayCampaignBattle(
  stage: CampaignStage,
  party: HexUnitSpec[],
  formation: HexCell[],
  actions: HexAction[],
): HexBattleState {
  if (actions.length > CAMPAIGN_MAX_ACTIONS) throw new Error('Rekaman pertarungan terlalu panjang.');
  let state = createCampaignBattle(stage, party, formation);
  for (const action of actions) {
    if (state.stage !== 'battle') break;
    state = applyHexAction(state, action);
  }
  return state;
}

export function parseCampaignSave(raw: string | null | undefined): CampaignSaveData {
  if (!raw) return { clears: {} };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.clears && typeof parsed.clears === 'object') {
      return { clears: parsed.clears as Record<string, CampaignStageProgress> };
    }
  } catch {
    // ignore malformed legacy JSON
  }
  return { clears: {} };
}

export function isStageUnlocked(stage: CampaignStage, save: CampaignSaveData): boolean {
  const index = CAMPAIGN_STAGES.findIndex((s) => s.id === stage.id);
  if (index <= 0) return true;
  const prev = CAMPAIGN_STAGES[index - 1];
  return Boolean(save.clears[prev.id]?.clearCount);
}

export function getObjectiveLabel(objective: CampaignObjective): string {
  switch (objective) {
    case 'crystal':
      return 'Hancurkan Crystal';
    case 'eliminate':
      return 'Eliminasi Semua Lawan';
    case 'escort':
      return 'Kawal Kurir';
    case 'boss':
      return 'Kalahkan Boss';
  }
}
