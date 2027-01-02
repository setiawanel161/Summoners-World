export type HexTeam = 'A' | 'B';

export interface HexCell {
  q: number;
  r: number;
}

export type HexRole = 'Striker' | 'Ranger' | 'Mage' | 'Guardian' | 'Vanguard' | 'Support';

export type HexSkillEffect =
  | { kind: 'strike'; range: number; power: number; ignoreBlockers?: boolean; push?: boolean; isolatedBonus?: number }
  | { kind: 'dash'; move: number; power: number; jump?: boolean }
  | { kind: 'area'; range: number; radius: number; power: number; friendlyFire: boolean; root?: boolean }
  | { kind: 'nova'; radius: number; power: number }
  | { kind: 'line'; length: number; power: number }
  | { kind: 'shield'; percent: number }
  | { kind: 'heal'; range: number; percent: number }
  | { kind: 'healArea'; radius: number; percent: number }
  | { kind: 'ward'; range: number; radius: number; reduction: number; excludeSelf?: boolean }
  | { kind: 'silence'; radius: number }
  | { kind: 'firewall'; range: number; power: number; rounds: number }
  /** Marks an area now and strikes it at the start of the caster's next phase, so targets can step out. */
  | { kind: 'telegraph'; range: number; radius: number; power: number };

export type HexPassive =
  | 'executioner' | 'steadyAim' | 'ironWill' | 'slowingStrike' | 'lifeFlow'
  | 'focusedLight' | 'nightVeil' | 'emberCrown' | 'rebirth';

export interface HexSkill {
  id: string;
  name: string;
  desc: string;
  cooldown: number;
  effect: HexSkillEffect;
}

/** Everything the engine needs to field one unit; built from a hero or a test profile. */
export interface HexUnitSpec {
  name: string;
  label: string;
  role: HexRole;
  element: string | null;
  maxHp: number;
  atk: number;
  movement: number;
  range: number;
  skills: HexSkill[];
  passives: HexPassive[];
  heroId?: string;
  star?: number;
  level?: number;
  weaponGrade?: number | null;
  objectiveTarget?: boolean;
  /** Bot behaviour: `defensive` units hold position until an enemy comes close. */
  ai?: 'aggressive' | 'defensive';
  /** Non-combatant ally (escort courier): can move or hold, never attacks. */
  npc?: boolean;
  /** Boss enrage: once HP drops to the threshold the unit gains ATK and calls reinforcements. */
  bossPhase?: HexBossPhase;
}

export interface HexBossPhase {
  atHpPercent: number;
  atkBonus: number;
  summon: HexUnitSpec[];
  message: string;
}

export interface HexWarning {
  sourceId: string;
  team: HexTeam;
  skillName: string;
  cells: HexCell[];
  power: number;
  /** The strike lands when `state.phase` reaches this value. */
  triggerPhase: number;
}

export interface HexStatus {
  kind: 'ward' | 'slow' | 'root' | 'silence';
  value: number;
  /** The status ends once `state.phase` reaches this value. */
  untilPhase: number;
}

export interface HexUnit extends HexUnitSpec {
  id: string;
  team: HexTeam;
  cell: HexCell;
  hp: number;
  alive: boolean;
  acted: boolean;
  moved: boolean;
  shield: number;
  shieldUntilPhase: number;
  statuses: HexStatus[];
  /** Phase from which each skill can be used again. */
  cooldowns: Record<string, number>;
  veilRound: number;
  reborn: boolean;
  phaseTriggered: boolean;
}

export interface HexCrystal {
  team: HexTeam;
  cell: HexCell;
  hp: number;
  maxHp: number;
}

export interface HexHazard {
  cell: HexCell;
  team: HexTeam;
  damage: number;
  untilPhase: number;
}

export interface HexBattleState {
  stage: 'battle' | 'finished';
  units: HexUnit[];
  crystals: Record<HexTeam, HexCrystal>;
  hazards: HexHazard[];
  firstTeam: HexTeam;
  activeTeam: HexTeam;
  round: number;
  /** Counts team phases from 0; one round is two phases. */
  phase: number;
  roundLimit: number;
  winner: HexTeam | null;
  draw: boolean;
  log: string[];
  obstacles: HexCell[];
  objective: HexBattleObjective;
  strictObjective: boolean;
  warnings: HexWarning[];
}

export type HexBattleObjective =
  | { type: 'crystal' }
  | { type: 'eliminate' }
  | { type: 'boss' }
  | { type: 'escort'; targetUnitId: string; goal: HexCell };

export interface HexBattleOptions {
  enemies?: HexUnitSpec[];
  enemyFormation?: HexCell[];
  obstacles?: HexCell[];
  objective?: HexBattleObjective;
  strictObjective?: boolean;
  /** Player-controlled NPC allies (e.g. the escort courier); not counted toward the party size. */
  allies?: HexUnitSpec[];
  allyFormation?: HexCell[];
}

export type HexAction =
  | { type: 'move'; unitId: string; cell: HexCell }
  | { type: 'attack'; unitId: string; target: HexTarget }
  | { type: 'skill'; unitId: string; skillId: string; target: HexSkillTarget }
  | { type: 'pass'; unitId: string }
  | { type: 'end' };

export type HexTarget =
  | { type: 'unit'; unitId: string }
  | { type: 'crystal'; team: HexTeam };

export type HexSkillTarget = HexTarget | { type: 'cell'; cell: HexCell } | { type: 'self' };

export class HexBattleError extends Error {}

export const HEX_RADIUS = 5;
export const HEX_ROUND_LIMITS = [36, 48] as const;
export type HexRoundLimit = typeof HEX_ROUND_LIMITS[number];
export const HEX_MAX_UNITS = 8;
export const HEX_MAX_CAMPAIGN_UNITS = 12;
/** Campaign stages set their own round limit within these bounds. */
export const HEX_CAMPAIGN_ROUND_BOUNDS = { min: 6, max: 60 } as const;

export const HEX_ROLE_LABELS: Record<HexRole, string> = {
  Striker: 'Striker', Ranger: 'Ranger', Mage: 'Mage', Guardian: 'Guardian', Vanguard: 'Vanguard', Support: 'Support',
};
/** Basic attacks of these roles ignore units (not crystals) on the line of sight. */
export const HEX_RANGED_ROLES: readonly HexRole[] = ['Ranger', 'Mage', 'Support'];

/** Working number: attacking an element you beat deals +15% damage (never against crystals). */
export const ELEMENT_ADVANTAGE_BONUS = 0.15;
const ELEMENT_BEATS: Record<string, string> = {
  Api: 'Angin', Angin: 'Tanah', Tanah: 'Air', Air: 'Api', Cahaya: 'Kegelapan', Kegelapan: 'Cahaya',
};
export function hasElementAdvantage(attacker: string | null, defender: string | null): boolean {
  return !!attacker && !!defender && ELEMENT_BEATS[attacker] === defender;
}

export const HEX_PASSIVE_INFO: Record<HexPassive, string> = {
  executioner: '+10% damage ke lawan dengan HP di bawah 50%.',
  steadyAim: '+1 jangkauan serangan dasar jika belum bergerak pada fase ini.',
  ironWill: 'Menerima damage 10% lebih kecil saat HP di atas 50%.',
  slowingStrike: 'Serangan dasar mengurangi gerak target 1 hex selama 1 ronde.',
  lifeFlow: 'Kawan yang berdekatan pulih 5% HP maksimum di awal fase tim.',
  focusedLight: 'Damage skill area +10%.',
  nightVeil: 'Kebal terhadap serangan lawan pertama setiap ronde.',
  emberCrown: 'Penyerang jarak dekat menerima damage balik 10% ATK.',
  rebirth: 'Sekali per pertarungan, bangkit dengan 30% HP saat kalah.',
};

export const DEFAULT_PLAYER_FORMATION: HexCell[] = [
  { q: -3, r: 0 },
  { q: -3, r: 3 },
  { q: -3, r: 2 },
  { q: -3, r: -1 },
  { q: -5, r: 0 },
  { q: -5, r: 1 },
  { q: -5, r: 2 },
  { q: -5, r: 3 },
];

const DIRECTIONS: HexCell[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

const CRYSTAL_CELLS: Record<HexTeam, HexCell> = {
  A: { q: -4, r: 0 },
  B: { q: 4, r: 0 },
};

const MAX_LOG_ENTRIES = 80;
const GEOMETRY_EPSILON = 1e-8;
/** Effects lasting "1 ronde" end when the caster's team starts its next phase. */
const ONE_ROUND = 2;

function cellKey(cell: HexCell): string {
  return `${cell.q},${cell.r}`;
}

export function sameHex(a: HexCell, b: HexCell): boolean {
  return a.q === b.q && a.r === b.r;
}

export function reflectHex(cell: HexCell): HexCell {
  return { q: 0 - cell.q, r: 0 - cell.r };
}

export function isOnHexBoard(cell: HexCell, radius = HEX_RADIUS): boolean {
  return Number.isInteger(cell.q) &&
    Number.isInteger(cell.r) &&
    Math.max(Math.abs(cell.q), Math.abs(cell.r), Math.abs(cell.q + cell.r)) <= radius;
}

export function getHexBoard(radius = HEX_RADIUS): HexCell[] {
  const cells: HexCell[] = [];
  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      const cell = { q, r };
      if (isOnHexBoard(cell, radius)) cells.push(cell);
    }
  }
  return cells;
}

export function hexDistance(a: HexCell, b: HexCell): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

function neighbors(cell: HexCell): HexCell[] {
  return DIRECTIONS.map(direction => ({ q: cell.q + direction.q, r: cell.r + direction.r }));
}

export function isDeploymentHex(cell: HexCell, team: HexTeam = 'A'): boolean {
  const crystalCells = Object.values(CRYSTAL_CELLS);
  return isOnHexBoard(cell) &&
    (team === 'A' ? cell.q <= -3 : cell.q >= 3) &&
    !crystalCells.some(crystal => sameHex(cell, crystal));
}

export function createHexBattle(
  team: HexUnitSpec[],
  playerFormation: HexCell[],
  crystalHp: number,
  firstTeam: HexTeam,
  roundLimit: number,
  options: HexBattleOptions = {},
): HexBattleState {
  if (!Number.isInteger(crystalHp) || crystalHp <= 0) {
    throw new HexBattleError('HP crystal harus berupa bilangan positif.');
  }
  if (options.enemies) {
    if (!Number.isInteger(roundLimit) || roundLimit < HEX_CAMPAIGN_ROUND_BOUNDS.min || roundLimit > HEX_CAMPAIGN_ROUND_BOUNDS.max) {
      throw new HexBattleError(`Batas ronde Campaign harus ${HEX_CAMPAIGN_ROUND_BOUNDS.min}–${HEX_CAMPAIGN_ROUND_BOUNDS.max}.`);
    }
  } else if (!(HEX_ROUND_LIMITS as readonly number[]).includes(roundLimit)) {
    throw new HexBattleError('Batas ronde harus 36 atau 48.');
  }
  const maxTeamSize = options.enemies ? HEX_MAX_CAMPAIGN_UNITS : HEX_MAX_UNITS;
  if (team.length < 1 || team.length > maxTeamSize) {
    throw new HexBattleError(`Tim harus berisi 1–${maxTeamSize} unit.`);
  }
  if (playerFormation.length !== team.length) {
    throw new HexBattleError('Setiap unit tim harus memiliki posisi deployment.');
  }
  const playerKeys = new Set<string>();
  for (const cell of playerFormation) {
    if (!isDeploymentHex(cell, 'A')) {
      throw new HexBattleError('Semua unit pemain harus berada di zona deployment A.');
    }
    if (playerKeys.has(cellKey(cell))) {
      throw new HexBattleError('Dua unit tidak boleh menempati hex yang sama.');
    }
    playerKeys.add(cellKey(cell));
  }

  const enemies = options.enemies ?? team.map(spec => ({ ...spec, name: `Bayangan ${spec.name}` }));
  const enemyFormation = options.enemyFormation ?? playerFormation.map(reflectHex).slice(0, enemies.length);
  if (enemies.length < 1 || enemies.length > HEX_MAX_CAMPAIGN_UNITS || enemyFormation.length !== enemies.length) {
    throw new HexBattleError(`Formasi lawan harus berisi 1–${HEX_MAX_CAMPAIGN_UNITS} unit.`);
  }
  const enemyKeys = new Set<string>();
  for (const cell of enemyFormation) {
    if (!isDeploymentHex(cell, 'B') || enemyKeys.has(cellKey(cell)) ||
        options.obstacles?.some(obstacle => sameHex(obstacle, cell))) {
      throw new HexBattleError('Formasi lawan harus berada pada hex deployment B yang unik.');
    }
    enemyKeys.add(cellKey(cell));
  }
  if (options.obstacles?.some(cell => !isOnHexBoard(cell) ||
      sameHex(cell, { q: -4, r: 0 }) || sameHex(cell, { q: 4, r: 0 }) ||
      playerFormation.some(position => sameHex(position, cell)))) {
    throw new HexBattleError('Rintangan tidak boleh berada di luar papan atau menutupi unit dan crystal.');
  }
  const allies = options.allies ?? [];
  const allyFormation = options.allyFormation ?? [];
  if (allies.length !== allyFormation.length || allies.length > 2) {
    throw new HexBattleError('Setiap NPC sekutu harus memiliki posisi.');
  }
  for (const cell of allyFormation) {
    if (!isDeploymentHex(cell, 'A') || playerKeys.has(cellKey(cell)) ||
        options.obstacles?.some(obstacle => sameHex(obstacle, cell))) {
      throw new HexBattleError('NPC sekutu harus berada pada hex deployment A yang kosong.');
    }
    playerKeys.add(cellKey(cell));
  }
  const escortObjective = options.objective?.type === 'escort' ? options.objective : undefined;
  if (escortObjective &&
      (!isOnHexBoard(escortObjective.goal) ||
        options.obstacles?.some(obstacle => sameHex(obstacle, escortObjective.goal)) ||
        ![...team.map((_, index) => `a${index + 1}`), ...allies.map((_, index) => `n${index + 1}`)]
          .includes(escortObjective.targetUnitId))) {
    throw new HexBattleError('Target dan hex tujuan pengawalan tidak valid.');
  }

  const playerUnits = playerFormation.map((cell, index) => makeUnit(`a${index + 1}`, 'A', { ...cell }, team[index]));
  const allyUnits = allyFormation.map((cell, index) => makeUnit(`n${index + 1}`, 'A', { ...cell }, allies[index]));
  const enemyUnits = enemyFormation.map((cell, index) => makeUnit(`b${index + 1}`, 'B', { ...cell }, enemies[index]));
  const units = options.enemies
    ? [...playerUnits, ...allyUnits, ...enemyUnits]
    : playerUnits.flatMap((playerUnit, index) => [playerUnit, enemyUnits[index]]);
  const objective = options.objective ?? { type: 'crystal' as const };

  return {
    stage: 'battle',
    units,
    crystals: {
      A: { team: 'A', cell: { ...CRYSTAL_CELLS.A }, hp: crystalHp, maxHp: crystalHp },
      B: { team: 'B', cell: { ...CRYSTAL_CELLS.B }, hp: crystalHp, maxHp: crystalHp },
    },
    hazards: [],
    firstTeam,
    activeTeam: firstTeam,
    round: 1,
    phase: 0,
    roundLimit,
    winner: null,
    draw: false,
    log: [`Pertarungan dimulai. Tim ${firstTeam} mendapat fase pertama.`],
    obstacles: (options.obstacles ?? []).map(cell => ({ ...cell })),
    objective: objective.type === 'escort'
      ? { ...objective, goal: { ...objective.goal } }
      : { ...objective },
    strictObjective: options.strictObjective ?? false,
    warnings: [],
  };
}

function makeUnit(id: string, team: HexTeam, cell: HexCell, spec: HexUnitSpec): HexUnit {
  return {
    ...spec,
    skills: spec.skills.map(skill => ({ ...skill, effect: { ...skill.effect } })),
    passives: [...spec.passives],
    id,
    team,
    cell,
    hp: spec.maxHp,
    alive: true,
    acted: false,
    moved: false,
    shield: 0,
    shieldUntilPhase: 0,
    statuses: [],
    cooldowns: {},
    veilRound: 0,
    reborn: false,
    phaseTriggered: false,
  };
}

function cloneBattle(state: HexBattleState): HexBattleState {
  return {
    ...state,
    units: state.units.map(unit => ({
      ...unit,
      cell: { ...unit.cell },
      statuses: unit.statuses.map(status => ({ ...status })),
      cooldowns: { ...unit.cooldowns },
    })),
    crystals: {
      A: { ...state.crystals.A, cell: { ...state.crystals.A.cell } },
      B: { ...state.crystals.B, cell: { ...state.crystals.B.cell } },
    },
    hazards: state.hazards.map(hazard => ({ ...hazard, cell: { ...hazard.cell } })),
    obstacles: state.obstacles.map(cell => ({ ...cell })),
    objective: state.objective.type === 'escort'
      ? { ...state.objective, goal: { ...state.objective.goal } }
      : { ...state.objective },
    log: [...state.log],
    warnings: (state.warnings ?? []).map(warning => ({ ...warning, cells: warning.cells.map(cell => ({ ...cell })) })),
  };
}

function appendLog(state: HexBattleState, message: string): void {
  state.log = [...state.log, message].slice(-MAX_LOG_ENTRIES);
}

function otherTeam(team: HexTeam): HexTeam {
  return team === 'A' ? 'B' : 'A';
}

function findUnit(state: HexBattleState, unitId: string): HexUnit | undefined {
  return state.units.find(candidate => candidate.id === unitId);
}

function getUnit(state: HexBattleState, unitId: string): HexUnit {
  const unit = findUnit(state, unitId);
  if (!unit || !unit.alive) throw new HexBattleError('Unit tidak dapat bertindak.');
  if (unit.team !== state.activeTeam) throw new HexBattleError('Belum giliran tim ini.');
  if (unit.acted) throw new HexBattleError('Unit sudah bertindak pada fase ini.');
  return unit;
}

export function hasHexStatus(unit: HexUnit, kind: HexStatus['kind']): boolean {
  return unit.statuses.some(status => status.kind === kind);
}

export function getUnitMovement(unit: HexUnit): number {
  if (hasHexStatus(unit, 'root')) return 0;
  return Math.max(0, unit.movement - (hasHexStatus(unit, 'slow') ? 1 : 0));
}

export function getBasicAttackRange(unit: HexUnit): number {
  return unit.range + (unit.passives.includes('steadyAim') && !unit.moved ? 1 : 0);
}

function getBlockedCells(
  state: HexBattleState,
  source: HexUnit,
  target: HexTarget,
  ignoreAll = false,
): HexCell[] {
  if (ignoreAll) return [];
  const targetUnitId = target.type === 'unit' ? target.unitId : undefined;
  const targetCrystalTeam = target.type === 'crystal' ? target.team : undefined;
  const ignoresUnits = HEX_RANGED_ROLES.includes(source.role);
  return [
    ...(ignoresUnits ? [] : state.units
      .filter(unit => unit.alive && unit.id !== source.id && unit.id !== targetUnitId)
      .map(unit => unit.cell)),
    ...(state.objective.type === 'crystal'
      ? (['A', 'B'] as const)
        .filter(team => team !== targetCrystalTeam)
        .map(team => state.crystals[team].cell)
      : []),
    ...state.obstacles,
  ];
}

function cubePoint(cell: HexCell): { x: number; y: number } {
  return { x: cell.q + cell.r / 2, y: (Math.sqrt(3) / 2) * cell.r };
}

function hexPolygon(cell: HexCell): { x: number; y: number }[] {
  const center = cubePoint(cell);
  const circumradius = 1 / Math.sqrt(3);
  return Array.from({ length: 6 }, (_, index) => {
    const angle = ((30 + index * 60) * Math.PI) / 180;
    return {
      x: center.x + circumradius * Math.cos(angle),
      y: center.y + circumradius * Math.sin(angle),
    };
  });
}

function orientation(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointOnSegment(
  a: { x: number; y: number },
  b: { x: number; y: number },
  point: { x: number; y: number },
): boolean {
  return Math.abs(orientation(a, b, point)) <= GEOMETRY_EPSILON &&
    point.x >= Math.min(a.x, b.x) - GEOMETRY_EPSILON &&
    point.x <= Math.max(a.x, b.x) + GEOMETRY_EPSILON &&
    point.y >= Math.min(a.y, b.y) - GEOMETRY_EPSILON &&
    point.y <= Math.max(a.y, b.y) + GEOMETRY_EPSILON;
}

function segmentsIntersect(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  d: { x: number; y: number },
): boolean {
  const abC = orientation(a, b, c);
  const abD = orientation(a, b, d);
  const cdA = orientation(c, d, a);
  const cdB = orientation(c, d, b);
  const crosses =
    ((abC > GEOMETRY_EPSILON && abD < -GEOMETRY_EPSILON) ||
      (abC < -GEOMETRY_EPSILON && abD > GEOMETRY_EPSILON)) &&
    ((cdA > GEOMETRY_EPSILON && cdB < -GEOMETRY_EPSILON) ||
      (cdA < -GEOMETRY_EPSILON && cdB > GEOMETRY_EPSILON));
  return crosses ||
    pointOnSegment(a, b, c) ||
    pointOnSegment(a, b, d) ||
    pointOnSegment(c, d, a) ||
    pointOnSegment(c, d, b);
}

function pointInPolygon(point: { x: number; y: number }, polygon: { x: number; y: number }[]): boolean {
  const signs = polygon.map((vertex, index) =>
    orientation(vertex, polygon[(index + 1) % polygon.length], point),
  );
  return signs.every(sign => sign >= -GEOMETRY_EPSILON) ||
    signs.every(sign => sign <= GEOMETRY_EPSILON);
}

function segmentTouchesHex(from: HexCell, to: HexCell, candidate: HexCell): boolean {
  const start = cubePoint(from);
  const end = cubePoint(to);
  const polygon = hexPolygon(candidate);
  if (pointInPolygon(start, polygon) || pointInPolygon(end, polygon)) return true;
  return polygon.some((vertex, index) =>
    segmentsIntersect(start, end, vertex, polygon[(index + 1) % polygon.length]),
  );
}

export function hasHexLineOfSight(
  from: HexCell,
  to: HexCell,
  blockedCells: HexCell[],
): boolean {
  return !blockedCells.some(cell =>
    !sameHex(cell, from) &&
    !sameHex(cell, to) &&
    segmentTouchesHex(from, to, cell),
  );
}

function occupiedKeys(state: HexBattleState, exceptId?: string): Set<string> {
  return new Set(state.units
    .filter(candidate => candidate.alive && candidate.id !== exceptId)
    .map(candidate => cellKey(candidate.cell)));
}

function crystalKeys(state: HexBattleState): Set<string> {
  return state.objective.type === 'crystal'
    ? new Set([cellKey(state.crystals.A.cell), cellKey(state.crystals.B.cell)])
    : new Set();
}

/** Cells reachable within `steps`, passing allies but not enemies or crystals; occupied cells are excluded. */
function reachableFrom(state: HexBattleState, unit: HexUnit, steps: number): HexCell[] {
  const occupied = occupiedKeys(state, unit.id);
  const blocked = new Set([
    ...crystalKeys(state),
    ...state.obstacles.map(cellKey),
    ...state.units
      .filter(candidate => candidate.alive && candidate.team !== unit.team)
      .map(candidate => cellKey(candidate.cell)),
  ]);

  const visited = new Map<string, HexCell>();
  const queue: Array<{ cell: HexCell; steps: number }> = [{ cell: unit.cell, steps: 0 }];
  visited.set(cellKey(unit.cell), unit.cell);
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    if (current.steps >= steps) continue;
    for (const next of neighbors(current.cell)) {
      const key = cellKey(next);
      if (!isOnHexBoard(next) || blocked.has(key) || visited.has(key)) continue;
      visited.set(key, next);
      queue.push({ cell: next, steps: current.steps + 1 });
    }
  }
  visited.delete(cellKey(unit.cell));
  return [...visited.entries()].filter(([key]) => !occupied.has(key)).map(([, cell]) => cell);
}

export function getReachableHexes(state: HexBattleState, unitId: string): HexCell[] {
  const unit = findUnit(state, unitId);
  if (!unit || !unit.alive || unit.moved || unit.acted ||
      unit.team !== state.activeTeam || state.stage !== 'battle') return [];
  return reachableFrom(state, unit, getUnitMovement(unit));
}

function targetCell(state: HexBattleState, target: HexTarget): HexCell | undefined {
  return target.type === 'crystal'
    ? state.crystals[target.team].cell
    : state.units.find(candidate => candidate.id === target.unitId && candidate.alive)?.cell;
}

function canAttackFromCell(
  state: HexBattleState,
  unit: HexUnit,
  sourceCell: HexCell,
  target: HexTarget,
  range: number = getBasicAttackRange(unit),
  ignoreAll = false,
): boolean {
  const cell = targetCell(state, target);
  if (!cell || hexDistance(sourceCell, cell) > range) return false;
  return hasHexLineOfSight(sourceCell, cell, getBlockedCells(state, unit, target, ignoreAll));
}

function enemyTargets(state: HexBattleState, unit: HexUnit, includeCrystal = true): HexTarget[] {
  const enemy = otherTeam(unit.team);
  const targets: HexTarget[] = state.units
    .filter(candidate => candidate.team === enemy && candidate.alive)
    .map(candidate => ({ type: 'unit', unitId: candidate.id }));
  if (includeCrystal && state.objective.type === 'crystal') targets.push({ type: 'crystal', team: enemy });
  return targets;
}

export function getLegalHexTargets(state: HexBattleState, unitId: string): HexTarget[] {
  const unit = findUnit(state, unitId);
  if (!unit || !unit.alive || unit.npc) return [];
  return enemyTargets(state, unit).filter(target => canAttackFromCell(state, unit, unit.cell, target));
}

export function isHexInArea(center: HexCell, cell: HexCell, radius = 1): boolean {
  return hexDistance(center, cell) <= radius;
}

function ensureBattleAction(state: HexBattleState, unitId: string): HexUnit {
  if (state.stage !== 'battle') throw new HexBattleError('Pertarungan sudah selesai.');
  return getUnit(state, unitId);
}

function applyHazard(state: HexBattleState, unit: HexUnit): void {
  const hazard = state.hazards.find(candidate => candidate.team !== unit.team && sameHex(candidate.cell, unit.cell));
  if (hazard) applyDamage(state, unit, hazard.damage, `${unit.name} terbakar Dinding Api`);
}

export function moveHexUnit(state: HexBattleState, unitId: string, destination: HexCell): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  if (unit.moved) throw new HexBattleError('Unit sudah bergerak pada fase ini.');
  if (!getReachableHexes(state, unitId).some(cell => sameHex(cell, destination))) {
    throw new HexBattleError('Hex tujuan tidak dapat dicapai atau sedang terhalang.');
  }
  const next = cloneBattle(state);
  const movingUnit = findUnit(next, unitId)!;
  const from = movingUnit.cell;
  movingUnit.cell = { ...destination };
  movingUnit.moved = true;
  appendLog(next, `${movingUnit.name} bergerak dari (${from.q},${from.r}) ke (${destination.q},${destination.r}).`);
  applyHazard(next, movingUnit);
  resolveObjective(next);
  return next;
}

function sameTarget(a: HexTarget, b: HexTarget): boolean {
  return a.type === 'unit'
    ? b.type === 'unit' && a.unitId === b.unitId
    : b.type === 'crystal' && a.team === b.team;
}

export function attackHexTarget(state: HexBattleState, unitId: string, target: HexTarget): HexBattleState {
  ensureBattleAction(state, unitId);
  if (!getLegalHexTargets(state, unitId).some(candidate => sameTarget(candidate, target))) {
    throw new HexBattleError('Target berada di luar range atau terhalang LOS.');
  }
  const next = cloneBattle(state);
  const actingUnit = findUnit(next, unitId)!;
  actingUnit.acted = true;
  if (target.type === 'crystal') {
    hitCrystal(next, actingUnit, target.team, 1, 'menyerang');
    return next;
  }
  const victim = findUnit(next, target.unitId)!;
  const melee = hexDistance(actingUnit.cell, victim.cell) === 1;
  const landed = strikeUnit(next, actingUnit, victim, 1, 'menyerang', { melee });
  if (landed && actingUnit.passives.includes('slowingStrike') && victim.alive) {
    addStatus(next, victim, 'slow', 1);
  }
  return next;
}

function hitCrystal(state: HexBattleState, source: HexUnit, team: HexTeam, power: number, verb: string): void {
  const crystal = state.crystals[team];
  const damage = Math.max(1, Math.round(source.atk * power));
  crystal.hp = Math.max(0, crystal.hp - damage);
  appendLog(state, `${source.name} ${verb} crystal ${team} -${damage} (${crystal.hp}/${crystal.maxHp} HP).`);
  if (crystal.hp === 0) {
    state.stage = 'finished';
    state.winner = source.team;
    appendLog(state, `Tim ${source.team} menang; crystal ${team} hancur.`);
  }
}

/** Damage after attacker and defender modifiers; shields and rebirth are handled in applyDamage. */
export function computeHexDamage(
  source: HexUnit,
  victim: HexUnit,
  power: number,
  options: { area?: boolean } = {},
): number {
  let multiplier = power;
  if (source.passives.includes('executioner') && victim.hp < victim.maxHp / 2) multiplier *= 1.1;
  if (source.passives.includes('focusedLight') && options.area) multiplier *= 1.1;
  if (source.team !== victim.team && hasElementAdvantage(source.element, victim.element)) {
    multiplier *= 1 + ELEMENT_ADVANTAGE_BONUS;
  }
  if (victim.passives.includes('ironWill') && victim.hp > victim.maxHp / 2) multiplier *= 0.9;
  const ward = Math.max(0, ...victim.statuses.filter(status => status.kind === 'ward').map(status => status.value));
  multiplier *= 1 - ward;
  return Math.max(1, Math.round(source.atk * multiplier));
}

function applyDamage(state: HexBattleState, victim: HexUnit, amount: number, prefix: string): void {
  let remaining = amount;
  let absorbed = 0;
  if (victim.shield > 0) {
    absorbed = Math.min(victim.shield, remaining);
    victim.shield -= absorbed;
    remaining -= absorbed;
  }
  victim.hp = Math.max(0, victim.hp - remaining);
  appendLog(state, `${prefix} -${amount}${absorbed ? ` (${absorbed} diserap perisai)` : ''} → ${victim.name} ${victim.hp}/${victim.maxHp} HP.`);
  if (victim.hp > 0) {
    triggerBossPhase(state, victim);
    return;
  }
  if (victim.passives.includes('rebirth') && !victim.reborn) {
    victim.reborn = true;
    victim.hp = Math.max(1, Math.round(victim.maxHp * 0.3));
    appendLog(state, `${victim.name} bangkit kembali dengan ${victim.hp} HP!`);
    return;
  }
  victim.alive = false;
  victim.shield = 0;
  appendLog(state, `${victim.name} kalah.`);
  resolveObjective(state);
}

function freeCellsNear(state: HexBattleState, origin: HexCell): HexCell[] {
  const blocked = new Set([...occupiedKeys(state), ...crystalKeys(state), ...state.obstacles.map(cellKey)]);
  return getHexBoard()
    .filter(cell => !blocked.has(cellKey(cell)))
    .sort((a, b) => hexDistance(a, origin) - hexDistance(b, origin) || a.q - b.q || a.r - b.r);
}

function triggerBossPhase(state: HexBattleState, boss: HexUnit): void {
  const phase = boss.bossPhase;
  if (!phase || boss.phaseTriggered || boss.hp > boss.maxHp * phase.atHpPercent) return;
  boss.phaseTriggered = true;
  boss.atk = Math.round(boss.atk * (1 + phase.atkBonus));
  appendLog(state, `${boss.name}: ${phase.message} (ATK +${Math.round(phase.atkBonus * 100)}%).`);
  const cells = freeCellsNear(state, boss.cell);
  let nextIndex = state.units.filter(unit => unit.team === boss.team).length + 1;
  phase.summon.forEach((spec, index) => {
    const cell = cells[index];
    if (!cell) return;
    const summoned = makeUnit(`${boss.team === 'A' ? 'a' : 'b'}${nextIndex}`, boss.team, { ...cell }, spec);
    nextIndex += 1;
    summoned.acted = state.activeTeam === boss.team;
    summoned.moved = summoned.acted;
    state.units.push(summoned);
    appendLog(state, `${summoned.name} muncul di (${cell.q},${cell.r}).`);
  });
}

function finishObjective(state: HexBattleState, winner: HexTeam, message: string): void {
  if (state.stage !== 'battle') return;
  state.stage = 'finished';
  state.winner = winner;
  state.draw = false;
  appendLog(state, message);
}

function resolveObjective(state: HexBattleState): void {
  if (state.stage !== 'battle' || state.objective.type === 'crystal') return;
  const objective = state.objective;
  const livingA = state.units.filter(unit => unit.team === 'A' && unit.alive);
  const livingB = state.units.filter(unit => unit.team === 'B' && unit.alive);
  if (objective.type === 'escort') {
    const target = state.units.find(unit => unit.id === objective.targetUnitId);
    if (!target?.alive) {
      finishObjective(state, 'B', `${target?.name ?? 'Target'} gugur; pengawalan gagal.`);
    } else if (sameHex(target.cell, objective.goal)) {
      finishObjective(state, 'A', `${target.name} mencapai hex tujuan; pengawalan berhasil.`);
    }
    return;
  }
  if (livingA.length === 0) {
    finishObjective(state, 'B', 'Seluruh unit pemain telah dikalahkan.');
    return;
  }
  if (state.objective.type === 'eliminate' && livingB.length === 0) {
    finishObjective(state, 'A', 'Seluruh lawan telah dikalahkan.');
    return;
  }
  if (state.objective.type === 'boss') {
    const boss = state.units.find(unit => unit.team === 'B' && unit.objectiveTarget);
    if (!boss?.alive) finishObjective(state, 'A', 'Boss Monster telah dikalahkan.');
  }
}

/** Returns false when Selubung Malam negated the hit. */
function strikeUnit(
  state: HexBattleState,
  source: HexUnit,
  victim: HexUnit,
  power: number,
  verb: string,
  options: { melee?: boolean; area?: boolean } = {},
): boolean {
  if (!victim.alive) return false;
  if (victim.team !== source.team && victim.passives.includes('nightVeil') && victim.veilRound !== state.round) {
    victim.veilRound = state.round;
    appendLog(state, `${victim.name} menghindari serangan ${source.name} dengan Selubung Malam.`);
    return false;
  }
  applyDamage(state, victim, computeHexDamage(source, victim, power, options), `${source.name} ${verb} ${victim.name}`);
  if (options.melee && victim.team !== source.team && victim.passives.includes('emberCrown') && source.alive) {
    applyDamage(state, source, Math.max(1, Math.round(victim.atk * 0.1)), `Mahkota Bara ${victim.name} membakar ${source.name}`);
  }
  return true;
}

function addStatus(state: HexBattleState, unit: HexUnit, kind: HexStatus['kind'], value: number): void {
  unit.statuses = [
    ...unit.statuses.filter(status => status.kind !== kind || status.value > value),
    { kind, value, untilPhase: state.phase + ONE_ROUND },
  ];
}

export function getHexSkill(unit: HexUnit, skillId: string): HexSkill | undefined {
  return unit.skills.find(skill => skill.id === skillId);
}

export function getSkillReadyIn(state: HexBattleState, unit: HexUnit, skillId: string): number {
  const readyPhase = unit.cooldowns[skillId] ?? 0;
  return Math.max(0, Math.ceil((readyPhase - state.phase) / 2));
}

function alliesOf(state: HexBattleState, unit: HexUnit): HexUnit[] {
  return state.units.filter(candidate => candidate.alive && candidate.team === unit.team);
}

function enemiesOf(state: HexBattleState, unit: HexUnit): HexUnit[] {
  return state.units.filter(candidate => candidate.alive && candidate.team !== unit.team);
}

function dashLandings(state: HexBattleState, unit: HexUnit, effect: Extract<HexSkillEffect, { kind: 'dash' }>, cell: HexCell): HexCell[] {
  if (hasHexStatus(unit, 'root')) return hexDistance(unit.cell, cell) === 1 ? [unit.cell] : [];
  const occupied = occupiedKeys(state, unit.id);
  const crystals = crystalKeys(state);
  const options = effect.jump
    ? getHexBoard().filter(candidate =>
      hexDistance(unit.cell, candidate) <= effect.move &&
      !occupied.has(cellKey(candidate)) && !crystals.has(cellKey(candidate)))
    : [...reachableFrom(state, unit, effect.move), unit.cell];
  return options
    .filter(candidate => hexDistance(candidate, cell) === 1)
    .sort((a, b) => hexDistance(unit.cell, a) - hexDistance(unit.cell, b) || a.q - b.q || a.r - b.r);
}

/** Legal targets for a skill; an empty list means the skill cannot be used right now. */
export function getHexSkillTargets(state: HexBattleState, unitId: string, skillId: string): HexSkillTarget[] {
  const unit = findUnit(state, unitId);
  const skill = unit && getHexSkill(unit, skillId);
  if (!unit || !skill || !unit.alive || unit.acted || state.stage !== 'battle') return [];
  if (hasHexStatus(unit, 'silence') || getSkillReadyIn(state, unit, skillId) > 0) return [];
  const effect = skill.effect;
  switch (effect.kind) {
    case 'strike':
      return enemyTargets(state, unit).filter(target =>
        canAttackFromCell(state, unit, unit.cell, target, effect.range, effect.ignoreBlockers));
    case 'dash':
      return enemyTargets(state, unit).filter(target => dashLandings(state, unit, effect, targetCell(state, target)!).length > 0);
    case 'area':
    case 'telegraph':
      return enemyTargets(state, unit, false).filter(target =>
        canAttackFromCell(state, unit, unit.cell, target, effect.range));
    case 'nova':
    case 'silence':
      return enemiesOf(state, unit).some(enemy => hexDistance(enemy.cell, unit.cell) <= effect.radius)
        ? [{ type: 'self' }] : [];
    case 'line':
      return neighbors(unit.cell).filter(cell => isOnHexBoard(cell)).map(cell => ({ type: 'cell', cell }));
    case 'shield':
    case 'healArea':
      return [{ type: 'self' }];
    case 'heal':
      return alliesOf(state, unit)
        .filter(ally => hexDistance(ally.cell, unit.cell) <= effect.range)
        .map(ally => ({ type: 'unit', unitId: ally.id }));
    case 'ward':
      return effect.range === 0
        ? [{ type: 'self' }]
        : alliesOf(state, unit)
          .filter(ally => hexDistance(ally.cell, unit.cell) <= effect.range)
          .map(ally => ({ type: 'unit', unitId: ally.id }));
    case 'firewall': {
      const blocked = new Set([...occupiedKeys(state), ...crystalKeys(state), ...state.obstacles.map(cellKey)]);
      return getHexBoard()
        .filter(cell => hexDistance(cell, unit.cell) <= effect.range && hexDistance(cell, unit.cell) > 0 && !blocked.has(cellKey(cell)))
        .map(cell => ({ type: 'cell', cell }));
    }
  }
}

function sameSkillTarget(a: HexSkillTarget, b: HexSkillTarget): boolean {
  if (a.type === 'self' || b.type === 'self') return a.type === b.type;
  if (a.type === 'cell' || b.type === 'cell') return a.type === 'cell' && b.type === 'cell' && sameHex(a.cell, b.cell);
  return sameTarget(a, b);
}

/** Cell the player clicks for a skill target. */
export function getSkillTargetCell(state: HexBattleState, unitId: string, target: HexSkillTarget): HexCell {
  if (target.type === 'self') return findUnit(state, unitId)!.cell;
  if (target.type === 'cell') return target.cell;
  return targetCell(state, target)!;
}

function lineCells(origin: HexCell, toward: HexCell, length: number): HexCell[] {
  const dq = toward.q - origin.q;
  const dr = toward.r - origin.r;
  return Array.from({ length }, (_, index) => ({ q: origin.q + dq * (index + 1), r: origin.r + dr * (index + 1) }))
    .filter(cell => isOnHexBoard(cell));
}

function firewallCells(state: HexBattleState, center: HexCell): HexCell[] {
  const crystals = crystalKeys(state);
  return [{ q: center.q, r: center.r - 1 }, center, { q: center.q, r: center.r + 1 }]
    .filter(cell => isOnHexBoard(cell) && !crystals.has(cellKey(cell)));
}

/** Hexes highlighted as the skill's area of effect before confirming. */
export function getHexSkillArea(state: HexBattleState, unitId: string, skillId: string, target: HexSkillTarget): HexCell[] {
  const unit = findUnit(state, unitId);
  const skill = unit && getHexSkill(unit, skillId);
  if (!unit || !skill) return [];
  const effect = skill.effect;
  const origin = getSkillTargetCell(state, unitId, target);
  const board = getHexBoard();
  switch (effect.kind) {
    case 'area':
    case 'telegraph':
      return board.filter(cell => hexDistance(cell, origin) <= effect.radius);
    case 'nova':
    case 'silence':
    case 'healArea':
      return board.filter(cell => hexDistance(cell, unit.cell) <= effect.radius);
    case 'ward':
      return board.filter(cell => hexDistance(cell, effect.range === 0 ? unit.cell : origin) <= effect.radius);
    case 'line':
      return lineCells(unit.cell, origin, effect.length);
    case 'firewall':
      return firewallCells(state, origin);
    default:
      return [origin];
  }
}

function pushAway(state: HexBattleState, source: HexCell, victim: HexUnit): void {
  if (!victim.alive) return;
  const blocked = new Set([...occupiedKeys(state, victim.id), ...crystalKeys(state), ...state.obstacles.map(cellKey)]);
  const distance = hexDistance(source, victim.cell);
  const destination = neighbors(victim.cell)
    .filter(cell => isOnHexBoard(cell) && !blocked.has(cellKey(cell)) && hexDistance(source, cell) > distance)[0];
  if (!destination) {
    appendLog(state, `${victim.name} tidak dapat terdorong.`);
    return;
  }
  victim.cell = destination;
  appendLog(state, `${victim.name} terdorong ke (${destination.q},${destination.r}).`);
  applyHazard(state, victim);
}

export function castHexSkill(state: HexBattleState, unitId: string, skillId: string, target: HexSkillTarget): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  const skill = getHexSkill(unit, skillId);
  if (!skill) throw new HexBattleError('Skill tidak dimiliki unit ini.');
  if (hasHexStatus(unit, 'silence')) throw new HexBattleError(`${unit.name} tidak dapat memakai skill (Malam Abadi).`);
  const wait = getSkillReadyIn(state, unit, skillId);
  if (wait > 0) throw new HexBattleError(`${skill.name} masih cooldown ${wait} giliran.`);
  if (!getHexSkillTargets(state, unitId, skillId).some(candidate => sameSkillTarget(candidate, target))) {
    throw new HexBattleError(`Target ${skill.name} tidak legal (jangkauan, LOS, atau area).`);
  }

  const next = cloneBattle(state);
  const caster = findUnit(next, unitId)!;
  caster.acted = true;
  caster.cooldowns[skillId] = next.phase + skill.cooldown * 2;
  const verb = `memakai ${skill.name} pada`;
  const effect = skill.effect;
  const area = getHexSkillArea(next, unitId, skillId, target);
  const unitsInArea = () => next.units.filter(candidate => candidate.alive && area.some(cell => sameHex(cell, candidate.cell)));

  switch (effect.kind) {
    case 'strike': {
      if (target.type === 'crystal') {
        hitCrystal(next, caster, target.team, effect.power, `memakai ${skill.name} pada`);
        break;
      }
      const victim = findUnit(next, (target as { unitId: string }).unitId)!;
      const isolated = !next.units.some(ally => ally.alive && ally.team === victim.team && ally.id !== victim.id &&
        hexDistance(ally.cell, victim.cell) === 1);
      const power = effect.power * (effect.isolatedBonus && isolated ? 1 + effect.isolatedBonus : 1);
      const landed = strikeUnit(next, caster, victim, power, verb, { melee: hexDistance(caster.cell, victim.cell) === 1 });
      if (landed && effect.push) pushAway(next, caster.cell, victim);
      break;
    }
    case 'dash': {
      const cell = targetCell(next, target as HexTarget)!;
      const landing = dashLandings(next, caster, effect, cell)[0];
      if (!sameHex(landing, caster.cell)) {
        caster.cell = { ...landing };
        caster.moved = true;
        appendLog(next, `${caster.name} melesat ke (${landing.q},${landing.r}).`);
        applyHazard(next, caster);
        if (!caster.alive) break;
      }
      if (target.type === 'crystal') hitCrystal(next, caster, target.team, effect.power, `memakai ${skill.name} pada`);
      else strikeUnit(next, caster, findUnit(next, (target as { unitId: string }).unitId)!, effect.power, verb, { melee: true });
      break;
    }
    case 'area':
    case 'nova':
    case 'line': {
      const friendlyFire = effect.kind === 'line' || (effect.kind === 'area' && effect.friendlyFire);
      const victims = unitsInArea().filter(victim => friendlyFire || victim.team !== caster.team);
      if (!victims.length) appendLog(next, `${caster.name} memakai ${skill.name}, tetapi tidak mengenai siapa pun.`);
      for (const victim of victims) {
        const landed = strikeUnit(next, caster, victim, effect.power, verb, {
          area: true,
          melee: effect.kind === 'nova' && hexDistance(caster.cell, victim.cell) === 1,
        });
        if (landed && effect.kind === 'area' && effect.root && victim.alive && victim.team !== caster.team) {
          addStatus(next, victim, 'root', 1);
        }
      }
      break;
    }
    case 'shield':
      caster.shield = Math.round(caster.maxHp * effect.percent);
      caster.shieldUntilPhase = next.phase + ONE_ROUND;
      appendLog(next, `${caster.name} memakai ${skill.name}: perisai ${caster.shield}.`);
      break;
    case 'heal':
    case 'healArea': {
      const allies = effect.kind === 'heal'
        ? [findUnit(next, (target as { unitId: string }).unitId)!]
        : unitsInArea().filter(ally => ally.team === caster.team);
      for (const ally of allies) {
        const amount = Math.round((effect.kind === 'heal' ? caster.maxHp : ally.maxHp) * effect.percent);
        const healed = Math.min(amount, ally.maxHp - ally.hp);
        ally.hp += healed;
        appendLog(next, `${caster.name} memakai ${skill.name}: ${ally.name} +${healed} HP (${ally.hp}/${ally.maxHp}).`);
      }
      break;
    }
    case 'ward': {
      const allies = unitsInArea().filter(ally => ally.team === caster.team && !(effect.excludeSelf && ally.id === caster.id));
      for (const ally of allies) addStatus(next, ally, 'ward', effect.reduction);
      appendLog(next, `${caster.name} memakai ${skill.name}: ${allies.length} kawan menerima damage ${Math.round(effect.reduction * 100)}% lebih kecil.`);
      break;
    }
    case 'silence': {
      const enemies = unitsInArea().filter(enemy => enemy.team !== caster.team);
      for (const enemy of enemies) addStatus(next, enemy, 'silence', 1);
      appendLog(next, `${caster.name} memakai ${skill.name}: ${enemies.length} lawan tidak dapat memakai skill.`);
      break;
    }
    case 'telegraph':
      next.warnings.push({
        sourceId: caster.id,
        team: caster.team,
        skillName: skill.name,
        cells: area.map(cell => ({ ...cell })),
        power: effect.power,
        triggerPhase: next.phase + ONE_ROUND,
      });
      appendLog(next, `${caster.name} mempersiapkan ${skill.name}! ${area.length} hex akan dihantam pada giliran berikutnya.`);
      break;
    case 'firewall': {
      const damage = Math.max(1, Math.round(caster.atk * effect.power));
      for (const cell of area) {
        next.hazards.push({ cell, team: caster.team, damage, untilPhase: next.phase + effect.rounds * 2 });
      }
      appendLog(next, `${caster.name} memakai ${skill.name}: ${area.length} hex api (${damage} damage bagi lawan yang masuk).`);
      break;
    }
  }
  return next;
}

export function passHexUnit(state: HexBattleState, unitId: string): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  const next = cloneBattle(state);
  findUnit(next, unitId)!.acted = true;
  appendLog(next, `${unit.name} Tahan/Pass.`);
  return next;
}

function finishOnTimeout(state: HexBattleState): void {
  if (state.strictObjective || state.objective.type !== 'crystal') {
    finishObjective(state, 'B', `Batas ${state.roundLimit} ronde habis; objektif belum tercapai.`);
    return;
  }
  const a = state.crystals.A;
  const b = state.crystals.B;
  const aScore = a.hp * b.maxHp;
  const bScore = b.hp * a.maxHp;
  state.stage = 'finished';
  if (aScore === bScore) {
    state.draw = true;
    state.winner = null;
    appendLog(state, `Ronde ${state.roundLimit} berakhir dengan draw; persentase HP crystal sama.`);
    return;
  }
  state.winner = aScore > bScore ? 'A' : 'B';
  appendLog(state, `Ronde ${state.roundLimit} berakhir. Tim ${state.winner} menang lewat persentase HP crystal.`);
}

function resolveWarnings(state: HexBattleState): void {
  const due = state.warnings.filter(warning => warning.triggerPhase <= state.phase);
  state.warnings = state.warnings.filter(warning => warning.triggerPhase > state.phase);
  for (const warning of due) {
    const source = findUnit(state, warning.sourceId);
    if (!source?.alive) {
      appendLog(state, `${warning.skillName} batal karena penggunanya telah kalah.`);
      continue;
    }
    const victims = state.units.filter(unit => unit.alive && unit.team !== warning.team &&
      warning.cells.some(cell => sameHex(cell, unit.cell)));
    if (!victims.length) appendLog(state, `${warning.skillName} milik ${source.name} tidak mengenai siapa pun.`);
    for (const victim of victims) {
      if (state.stage !== 'battle') return;
      strikeUnit(state, source, victim, warning.power, `menghantamkan ${warning.skillName} pada`, { area: true });
    }
  }
}

function startPhase(state: HexBattleState): void {
  for (const unit of state.units) {
    unit.statuses = unit.statuses.filter(status => status.untilPhase > state.phase);
    if (unit.shield > 0 && unit.shieldUntilPhase <= state.phase) unit.shield = 0;
  }
  state.hazards = state.hazards.filter(hazard => hazard.untilPhase > state.phase);
  resolveWarnings(state);
  if (state.stage !== 'battle') return;
  for (const healer of state.units.filter(unit => unit.alive && unit.team === state.activeTeam && unit.passives.includes('lifeFlow'))) {
    for (const ally of state.units.filter(unit => unit.alive && unit.team === healer.team && unit.id !== healer.id &&
      hexDistance(unit.cell, healer.cell) === 1 && unit.hp < unit.maxHp)) {
      const healed = Math.min(Math.round(ally.maxHp * 0.05), ally.maxHp - ally.hp);
      ally.hp += healed;
      appendLog(state, `Aliran Kehidupan ${healer.name}: ${ally.name} +${healed} HP.`);
    }
  }
}

export function endHexPhase(state: HexBattleState): HexBattleState {
  if (state.stage !== 'battle') throw new HexBattleError('Pertarungan sudah selesai.');
  const next = cloneBattle(state);
  const unacted = next.units.filter(unit =>
    unit.team === next.activeTeam && unit.alive && !unit.acted,
  );
  for (const unit of unacted) unit.acted = true;
  if (unacted.length > 0) {
    appendLog(next, `${unacted.length} unit Tim ${next.activeTeam} memilih Tahan/Pass.`);
  }

  if (next.activeTeam === next.firstTeam) {
    next.activeTeam = otherTeam(next.activeTeam);
    next.phase += 1;
    appendLog(next, `Fase Tim ${next.activeTeam} dimulai (R${next.round}).`);
    startPhase(next);
    return next;
  }

  if (next.round >= next.roundLimit) {
    finishOnTimeout(next);
    return next;
  }
  next.round += 1;
  next.phase += 1;
  next.activeTeam = next.firstTeam;
  for (const unit of next.units) {
    if (unit.alive) {
      unit.acted = false;
      unit.moved = false;
    }
  }
  appendLog(next, `Ronde ${next.round} dimulai. Tim ${next.activeTeam} mendapat fase pertama.`);
  startPhase(next);
  return next;
}

/** Cells the unit should advance toward, depending on the battle objective. */
function botGoalCells(state: HexBattleState, unit: HexUnit): HexCell[] {
  const objective = state.objective;
  if (objective.type === 'escort') {
    const escorted = state.units.find(candidate => candidate.id === objective.targetUnitId && candidate.alive);
    if (unit.id === objective.targetUnitId) return [objective.goal];
    if (unit.team === 'B' && escorted) return [escorted.cell];
  }
  if (objective.type === 'boss' && unit.team === 'A') {
    const boss = state.units.find(candidate => candidate.team === 'B' && candidate.objectiveTarget && candidate.alive);
    if (boss) return [boss.cell];
  }
  return enemiesOf(state, unit).filter(enemy => !enemy.npc || unit.team === 'B').map(enemy => enemy.cell);
}

function chooseBotMove(state: HexBattleState, unit: HexUnit): HexCell | undefined {
  const enemy = otherTeam(unit.team);
  const enemyHazards = new Set(state.hazards.filter(hazard => hazard.team !== unit.team).map(hazard => cellKey(hazard.cell)));
  const dangerCells = new Set(state.warnings.filter(warning => warning.team !== unit.team)
    .flatMap(warning => warning.cells.map(cellKey)));
  const reachable = getReachableHexes(state, unit.id).filter(cell => !enemyHazards.has(cellKey(cell)));
  const threatened = dangerCells.has(cellKey(unit.cell));
  if (!threatened && unit.ai === 'defensive' && !enemiesOf(state, unit).some(foe =>
    hexDistance(foe.cell, unit.cell) <= getUnitMovement(unit) + getBasicAttackRange(unit) + 1)) {
    return undefined;
  }
  if (state.objective.type === 'crystal') {
    const targetCrystal = state.crystals[enemy];
    const firingCells = reachable.filter(cell =>
      canAttackFromCell(state, unit, cell, { type: 'crystal', team: enemy }),
    );
    const candidates = firingCells.length > 0 ? firingCells : reachable;
    return candidates.sort((a, b) =>
      hexDistance(a, targetCrystal.cell) - hexDistance(b, targetCrystal.cell) ||
      a.q - b.q ||
      a.r - b.r,
    )[0];
  }

  const goals = botGoalCells(state, unit);
  if (!goals.length) return undefined;
  const distanceToGoal = (cell: HexCell) => Math.min(...goals.map(goal => hexDistance(cell, goal)));
  const safe = reachable.filter(cell => !dangerCells.has(cellKey(cell)));
  if (dangerCells.has(cellKey(unit.cell)) && safe.length) {
    return safe.sort((a, b) => distanceToGoal(a) - distanceToGoal(b) || a.q - b.q || a.r - b.r)[0];
  }
  const pool = safe.length ? safe : reachable;
  const escortGoal = state.objective.type === 'escort' && unit.id === state.objective.targetUnitId;
  const firing = escortGoal || unit.npc ? [] : pool.filter(cell =>
    enemiesOf(state, unit).some(foe => canAttackFromCell(state, unit, cell, { type: 'unit', unitId: foe.id })));
  const candidates = firing.length ? firing : pool;
  const current = distanceToGoal(unit.cell);
  const best = [...candidates].sort((a, b) => distanceToGoal(a) - distanceToGoal(b) || a.q - b.q || a.r - b.r)[0];
  if (!best || (!firing.length && distanceToGoal(best) >= current)) return undefined;
  return best;
}

/** Rough value of a resulting state for the acting team: crystal damage first, then unit HP swing and kills. */
function scoreOutcome(before: HexBattleState, after: HexBattleState, team: HexTeam): { total: number; offense: number } {
  if (after.stage === 'finished' && after.winner === team) return { total: 1e9, offense: 1e9 };
  const enemy = otherTeam(team);
  let score = (before.crystals[enemy].hp - after.crystals[enemy].hp) * 10;
  let offense = score;
  const escortId = before.objective.type === 'escort' ? before.objective.targetUnitId : undefined;
  for (const warning of after.warnings.slice(before.warnings.length)) {
    const source = findUnit(after, warning.sourceId)!;
    const threat = after.units
      .filter(unit => unit.alive && unit.team !== warning.team && warning.cells.some(cell => sameHex(cell, unit.cell)))
      .reduce((sum, unit) => sum + computeHexDamage(source, unit, warning.power, { area: true }) *
        (unit.id === escortId ? 3 : 1), 0);
    score += threat * 0.6;
    offense += threat * 0.6;
  }
  for (const unit of after.units) {
    const previous = findUnit(before, unit.id);
    if (!previous) continue;
    if (unit.team !== team && unit.veilRound !== previous.veilRound) {
      // Baiting out Selubung Malam opens the target for the rest of the team this round.
      score += 0.05 * unit.maxHp;
      offense += 0.05 * unit.maxHp;
    }
    const focus = unit.id === escortId && unit.team !== team ? 3 : 1;
    // Forcing a rebirth spends the passive: count the HP removed, not the HP restored.
    const rebirthUsed = !previous.reborn && unit.reborn;
    const hpSwing = (rebirthUsed
      ? previous.hp + previous.shield + 0.3 * unit.maxHp
      : (previous.hp + previous.shield) - (unit.hp + unit.shield)) * focus;
    const killed = previous.alive && !unit.alive;
    const weight = unit.team === team ? -1.5 : 1;
    score += weight * (hpSwing + (killed ? unit.maxHp : 0));
    if (unit.team !== team) offense += hpSwing;
    const statusGain = unit.statuses.length - previous.statuses.length;
    if (statusGain > 0) score += (unit.team === team ? 0.15 : 0.2) * unit.maxHp * statusGain;
  }
  return { total: score, offense };
}

function chooseBotAction(state: HexBattleState, unitId: string, offensiveOnly: boolean): HexBattleState | undefined {
  const unit = findUnit(state, unitId)!;
  const options: HexBattleState[] = getLegalHexTargets(state, unitId).map(target => attackHexTarget(state, unitId, target));
  for (const skill of unit.skills) {
    if (skill.effect.kind === 'firewall') continue;
    for (const target of getHexSkillTargets(state, unitId, skill.id)) options.push(castHexSkill(state, unitId, skill.id, target));
  }
  return options
    .map(option => ({ option, score: scoreOutcome(state, option, unit.team) }))
    .filter(({ score }) => score.total > 0 && (!offensiveOnly || score.offense > 0))
    .sort((a, b) => b.score.total - a.score.total)[0]?.option;
}

export function runHexBotPhase(state: HexBattleState): HexBattleState {
  if (state.stage !== 'battle' || state.activeTeam !== 'B') {
    throw new HexBattleError('Bot hanya dapat bertindak pada fase Tim B.');
  }
  return runBotForActiveTeam(state);
}

/** Lets the bot play whichever team is active; used by balance simulations. */
export function runHexAutoPhase(state: HexBattleState): HexBattleState {
  if (state.stage !== 'battle') throw new HexBattleError('Pertarungan sudah selesai.');
  return runBotForActiveTeam(state);
}

function runBotForActiveTeam(state: HexBattleState): HexBattleState {
  const team = state.activeTeam;
  let next = cloneBattle(state);
  const botUnitIds = next.units.filter(unit => unit.team === team && unit.alive).map(unit => unit.id);
  for (const unitId of botUnitIds) {
    const unit = findUnit(next, unitId);
    if (!unit?.alive || unit.acted || next.stage !== 'battle') continue;

    const action = chooseBotAction(next, unitId, true);
    if (action) {
      next = action;
      continue;
    }
    const destination = chooseBotMove(next, unit);
    if (destination) next = moveHexUnit(next, unitId, destination);
    if (!findUnit(next, unitId)!.alive || next.stage !== 'battle') continue;
    next = chooseBotAction(next, unitId, false) ?? passHexUnit(next, unitId);
  }
  return next.stage === 'battle' ? endHexPhase(next) : next;
}

export function startHexBotIfNeeded(state: HexBattleState): HexBattleState {
  return state.stage === 'battle' && state.activeTeam === 'B' ? runHexBotPhase(state) : state;
}

/** Applies one recorded player action, then lets the bot take its phase if it is now Team B's turn. */
export function applyHexAction(state: HexBattleState, action: HexAction): HexBattleState {
  if (!action || typeof action !== 'object') throw new HexBattleError('Aksi tidak valid.');
  let next: HexBattleState;
  switch (action.type) {
    case 'move':
      next = moveHexUnit(state, String(action.unitId), { q: Number(action.cell?.q), r: Number(action.cell?.r) });
      break;
    case 'attack':
      next = attackHexTarget(state, String(action.unitId), action.target);
      break;
    case 'skill':
      next = castHexSkill(state, String(action.unitId), String(action.skillId), action.target);
      break;
    case 'pass':
      next = passHexUnit(state, String(action.unitId));
      break;
    case 'end':
      next = endHexPhase(state);
      break;
    default:
      throw new HexBattleError('Aksi tidak dikenal.');
  }
  return startHexBotIfNeeded(next);
}
