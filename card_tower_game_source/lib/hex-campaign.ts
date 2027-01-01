import type { HexCell, HexRole, HexUnitSpec } from './hex-battle';

export type CampaignObjective = 'crystal' | 'eliminate' | 'escort' | 'boss';

export interface CampaignReward {
  /** Awarded only on the first clear of this stage. */
  firstClearGems: number;
  /** Awarded to every hero that cleared the stage. */
  xp: number;
  /** Gold coins awarded on every clear (reduced on repeat clears). */
  coins: number;
  /** Optional item drops granted on first clear (key from ITEM_DEFS / UserItem.itemId). */
  firstClearItems?: { itemId: string; quantity: number }[];
}

export interface CampaignStage {
  id: string;
  floor: number;
  stageNumber: number;
  name: string;
  briefing: string;
  objective: CampaignObjective;
  /** Max heroes the player can bring (6–12 depending on the mission). */
  partySize: number;
  maxRounds: number;
  escortTargetHex?: HexCell;
  obstacles: HexCell[];
  enemies: HexUnitSpec[];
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

function makeEnemy(
  name: string,
  label: string,
  role: HexRole,
  element: string | null,
  maxHp: number,
  atk: number,
  movement: number,
  range: number,
): HexUnitSpec {
  return {
    name,
    label,
    role,
    element,
    maxHp,
    atk,
    movement,
    range,
    skills: [],
    passives: [],
  };
}

export const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    id: '1-1',
    floor: 1,
    stageNumber: 1,
    name: 'Gerbang Luar Menara',
    briefing: 'Regu pengintai menjaga pintu masuk lantai pertama. Habisi seluruh lawan untuk membuka jalan.',
    objective: 'eliminate',
    partySize: 6,
    maxRounds: 36,
    obstacles: [{ q: 0, r: 0 }],
    enemies: [
      makeEnemy('Prajurit Besi', 'PB1', 'Vanguard', 'Tanah', 95, 22, 2, 1),
      makeEnemy('Prajurit Besi', 'PB2', 'Vanguard', 'Tanah', 95, 22, 2, 1),
      makeEnemy('Penyerang Bayang', 'PK1', 'Striker', 'Api', 75, 26, 3, 1),
      makeEnemy('Pemanah Menara', 'PM1', 'Ranger', 'Angin', 70, 20, 2, 3),
      makeEnemy('Pemanah Menara', 'PM2', 'Ranger', 'Angin', 70, 20, 2, 3),
      makeEnemy('Penjaga Gerbang', 'PG1', 'Guardian', 'Tanah', 125, 20, 2, 1),
    ],
    rewards: { firstClearGems: 3, xp: 60, coins: 80 },
    isBoss: false,
  },
  {
    id: '1-2',
    floor: 1,
    stageNumber: 2,
    name: 'Koridor Kristal',
    briefing: 'Jalur tengah dijaga batu penghalang. Hancurkan Crystal lawan sebelum batas ronde habis.',
    objective: 'crystal',
    partySize: 8,
    maxRounds: 36,
    crystalHp: 220,
    obstacles: [
      { q: -1, r: 0 },
      { q: 1, r: 0 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
    ],
    enemies: [
      makeEnemy('Perisai Batu', 'PS1', 'Guardian', 'Tanah', 130, 18, 2, 1),
      makeEnemy('Perisai Batu', 'PS2', 'Guardian', 'Tanah', 130, 18, 2, 1),
      makeEnemy('Pemanah Menara', 'PM1', 'Ranger', 'Angin', 80, 24, 2, 3),
      makeEnemy('Pemanah Menara', 'PM2', 'Ranger', 'Angin', 80, 24, 2, 3),
      makeEnemy('Penyihir Api', 'PA1', 'Mage', 'Api', 75, 26, 2, 3),
      makeEnemy('Penyihir Air', 'PA2', 'Mage', 'Air', 90, 26, 2, 3),
      makeEnemy('Penyerang Bayang', 'PK1', 'Striker', 'Kegelapan', 85, 29, 3, 1),
      makeEnemy('Penyerang Bayang', 'PK2', 'Striker', 'Kegelapan', 85, 29, 3, 1),
    ],
    rewards: { firstClearGems: 4, xp: 80, coins: 110 },
    isBoss: false,
  },
  {
    id: '1-3',
    floor: 1,
    stageNumber: 3,
    name: 'Lorong Pengawalan',
    briefing: 'Kawal Kurir Menara hingga mencapai hex tujuan di sisi lawan. Jika Kurir gugur, misi gagal.',
    objective: 'escort',
    partySize: 6,
    maxRounds: 36,
    escortTargetHex: { q: 0, r: -4 },
    obstacles: [
      { q: -2, r: 0 },
      { q: 2, r: 0 },
    ],
    enemies: [
      makeEnemy('Pengintai Cepat', 'PC1', 'Striker', 'Angin', 85, 26, 3, 1),
      makeEnemy('Pengintai Cepat', 'PC2', 'Striker', 'Angin', 85, 26, 3, 1),
      makeEnemy('Pemanah Menara', 'PM1', 'Ranger', 'Air', 80, 23, 2, 3),
      makeEnemy('Penjaga Lorong', 'PL1', 'Vanguard', 'Tanah', 120, 22, 2, 1),
      makeEnemy('Penyihir Kabut', 'PK1', 'Mage', 'Air', 95, 27, 2, 3),
      makeEnemy('Pengintai Cepat', 'PC3', 'Striker', 'Angin', 90, 28, 3, 1),
    ],
    rewards: { firstClearGems: 4, xp: 90, coins: 120 },
    isBoss: false,
  },
  {
    id: '1-4',
    floor: 1,
    stageNumber: 4,
    name: 'Barisan Terpadu',
    briefing: 'Musuh mengerahkan Tank, Support, Mage, dan Ranger sekaligus. Susun counter elemen dengan cermat.',
    objective: 'eliminate',
    partySize: 8,
    maxRounds: 36,
    obstacles: [
      { q: -1, r: -1 },
      { q: 1, r: 1 },
    ],
    enemies: [
      makeEnemy('Benteng Baja', 'BB1', 'Guardian', 'Tanah', 165, 20, 2, 1),
      makeEnemy('Tabib Menara', 'TB1', 'Support', 'Cahaya', 100, 18, 2, 3),
      makeEnemy('Penyihir Es', 'PE1', 'Mage', 'Air', 95, 30, 2, 3),
      makeEnemy('Penyihir Api', 'PA1', 'Mage', 'Api', 95, 30, 2, 3),
      makeEnemy('Pemanah Angin', 'PN1', 'Ranger', 'Angin', 90, 28, 2, 3),
      makeEnemy('Penyerang Malam', 'PN2', 'Striker', 'Kegelapan', 105, 32, 3, 1),
      makeEnemy('Penyerang Malam', 'PN3', 'Striker', 'Kegelapan', 105, 32, 3, 1),
      makeEnemy('Pemanah Angin', 'PN4', 'Ranger', 'Angin', 90, 28, 2, 3),
    ],
    rewards: { firstClearGems: 5, xp: 120, coins: 150 },
    isBoss: false,
  },
  {
    id: '1-5',
    floor: 1,
    stageNumber: 5,
    name: 'Penjaga Lantai 1 — Golem Kristal',
    briefing: 'Boss Monster pertama Menara Hex. Kalahkan Golem Kristal untuk membuka akses ke lantai berikutnya.',
    objective: 'boss',
    partySize: 10,
    maxRounds: 48,
    obstacles: [
      { q: -2, r: 1 },
      { q: 2, r: -1 },
    ],
    enemies: [
      {
        name: 'Golem Kristal (BOSS)',
        label: 'BOSS',
        role: 'Guardian',
        element: 'Tanah',
        maxHp: 850,
        atk: 48,
        movement: 2,
        range: 2,
        skills: [
          {
            id: 'boss-quake',
            name: 'Guncangan Kristal',
            desc: 'Menghantam area sekitar boss.',
            cooldown: 3,
            effect: { kind: 'nova', radius: 2, power: 1.15 },
          },
        ],
        passives: ['ironWill'],
        objectiveTarget: true,
      },
      makeEnemy('Pengawal Golem', 'PG1', 'Vanguard', 'Tanah', 135, 26, 2, 1),
      makeEnemy('Pengawal Golem', 'PG2', 'Vanguard', 'Tanah', 135, 26, 2, 1),
      makeEnemy('Pemanah Menara', 'PM1', 'Ranger', 'Angin', 95, 28, 2, 3),
      makeEnemy('Pemanah Menara', 'PM2', 'Ranger', 'Angin', 95, 28, 2, 3),
      makeEnemy('Penyihir Kristal', 'PK1', 'Mage', 'Air', 115, 32, 2, 3),
      makeEnemy('Tabib Kristal', 'TK1', 'Support', 'Cahaya', 110, 20, 2, 3),
    ],
    rewards: { firstClearGems: 10, xp: 200, coins: 300 },
    isBoss: true,
  },
];

export function getCampaignStage(stageId: string): CampaignStage | undefined {
  return CAMPAIGN_STAGES.find((s) => s.id === stageId);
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
      return 'Kawal Target';
    case 'boss':
      return 'Kalahkan Boss';
  }
}
