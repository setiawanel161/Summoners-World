export type HexTeam = 'A' | 'B';

export interface HexCell {
  q: number;
  r: number;
}

export interface HexUnit {
  id: string;
  name: string;
  team: HexTeam;
  cell: HexCell;
  hp: number;
  maxHp: number;
  alive: boolean;
  acted: boolean;
  moved: boolean;
  role: HexRole;
}

export interface HexCrystal {
  team: HexTeam;
  cell: HexCell;
  hp: number;
  maxHp: number;
}

export interface HexBattleState {
  stage: 'battle' | 'finished';
  units: HexUnit[];
  crystals: Record<HexTeam, HexCrystal>;
  firstTeam: HexTeam;
  activeTeam: HexTeam;
  round: number;
  roundLimit: HexRoundLimit;
  winner: HexTeam | null;
  draw: boolean;
  log: string[];
}

export type HexTarget =
  | { type: 'unit'; unitId: string }
  | { type: 'crystal'; team: HexTeam };

export class HexBattleError extends Error {}

export const HEX_RADIUS = 5;
export const HEX_ROUND_LIMITS = [36, 48] as const;
export type HexRoundLimit = typeof HEX_ROUND_LIMITS[number];

export const HEX_ROLES = {
  striker: { label: 'Melee', hp: 10, movement: 3, range: 1, damage: 4 },
  ranger: { label: 'Ranger', hp: 8, movement: 3, range: 4, damage: 3 },
  mage: { label: 'Mage', hp: 8, movement: 3, range: 2, damage: 2 },
  guardian: { label: 'Tank', hp: 16, movement: 2, range: 1, damage: 2 },
} as const;
export type HexRole = keyof typeof HEX_ROLES;
export const HEX_ROSTER: readonly HexRole[] = [
  'striker', 'ranger', 'mage', 'guardian', 'guardian', 'striker', 'ranger', 'mage',
];
export const HEX_AREA_SKILL = { name: 'Ledakan Area', range: 3, radius: 1, damage: 3 } as const;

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

function cellKey(cell: HexCell): string {
  return `${cell.q},${cell.r}`;
}

export function sameHex(a: HexCell, b: HexCell): boolean {
  return a.q === b.q && a.r === b.r;
}

export function reflectHex(cell: HexCell): HexCell {
  return { q: -cell.q, r: -cell.r };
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

export function isDeploymentHex(cell: HexCell, team: HexTeam = 'A'): boolean {
  const crystalCells = Object.values(CRYSTAL_CELLS);
  return isOnHexBoard(cell) &&
    (team === 'A' ? cell.q <= -3 : cell.q >= 3) &&
    !crystalCells.some(crystal => sameHex(cell, crystal));
}

export function createHexBattle(
  playerFormation: HexCell[],
  crystalHp: number,
  firstTeam: HexTeam,
  roundLimit: HexRoundLimit,
): HexBattleState {
  if (!Number.isInteger(crystalHp) || crystalHp <= 0) {
    throw new HexBattleError('HP crystal harus berupa bilangan positif.');
  }
  if (!HEX_ROUND_LIMITS.includes(roundLimit)) {
    throw new HexBattleError('Batas ronde harus 36 atau 48.');
  }
  if (playerFormation.length !== HEX_ROSTER.length) {
    throw new HexBattleError('Deployment harus berisi tepat 8 unit.');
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

  const units: HexUnit[] = playerFormation.flatMap((cell, index) => {
    const aCell = { ...cell };
    const bCell = reflectHex(cell);
    return [
      makeUnit(`a${index + 1}`, `A${index + 1}`, 'A', aCell, HEX_ROSTER[index]),
      makeUnit(`b${index + 1}`, `B${index + 1}`, 'B', bCell, HEX_ROSTER[index]),
    ];
  });

  return {
    stage: 'battle',
    units,
    crystals: {
      A: { team: 'A', cell: { ...CRYSTAL_CELLS.A }, hp: crystalHp, maxHp: crystalHp },
      B: { team: 'B', cell: { ...CRYSTAL_CELLS.B }, hp: crystalHp, maxHp: crystalHp },
    },
    firstTeam,
    activeTeam: firstTeam,
    round: 1,
    roundLimit,
    winner: null,
    draw: false,
    log: [`Pertarungan dimulai. Tim ${firstTeam} mendapat fase pertama.`],
  };
}

function makeUnit(id: string, name: string, team: HexTeam, cell: HexCell, role: HexRole): HexUnit {
  return {
    id,
    name,
    team,
    cell,
    hp: HEX_ROLES[role].hp,
    maxHp: HEX_ROLES[role].hp,
    alive: true,
    acted: false,
    moved: false,
    role,
  };
}

function cloneBattle(state: HexBattleState): HexBattleState {
  return {
    ...state,
    units: state.units.map(unit => ({ ...unit, cell: { ...unit.cell } })),
    crystals: {
      A: { ...state.crystals.A, cell: { ...state.crystals.A.cell } },
      B: { ...state.crystals.B, cell: { ...state.crystals.B.cell } },
    },
    log: [...state.log],
  };
}

function appendLog(state: HexBattleState, message: string): void {
  state.log = [...state.log, message].slice(-MAX_LOG_ENTRIES);
}

function otherTeam(team: HexTeam): HexTeam {
  return team === 'A' ? 'B' : 'A';
}

function getUnit(state: HexBattleState, unitId: string): HexUnit {
  const unit = state.units.find(candidate => candidate.id === unitId);
  if (!unit || !unit.alive) throw new HexBattleError('Unit tidak dapat bertindak.');
  if (unit.team !== state.activeTeam) throw new HexBattleError('Belum giliran tim ini.');
  if (unit.acted) throw new HexBattleError('Unit sudah bertindak pada fase ini.');
  return unit;
}

function getBlockedCells(
  state: HexBattleState,
  source: HexUnit,
  target: HexTarget,
): HexCell[] {
  const targetUnitId = target.type === 'unit' ? target.unitId : undefined;
  const targetCrystalTeam = target.type === 'crystal' ? target.team : undefined;
  const ignoresUnits = source.role === 'ranger' || source.role === 'mage';
  return [
    ...(ignoresUnits ? [] : state.units
      .filter(unit => unit.alive && unit.id !== source.id && unit.id !== targetUnitId)
      .map(unit => unit.cell)),
    ...(['A', 'B'] as const)
      .filter(team => team !== targetCrystalTeam)
      .map(team => state.crystals[team].cell),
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

export function getReachableHexes(state: HexBattleState, unitId: string): HexCell[] {
  const unit = state.units.find(candidate => candidate.id === unitId);
  if (!unit || !unit.alive || unit.moved || unit.acted ||
      unit.team !== state.activeTeam || state.stage !== 'battle') return [];

  const occupied = new Set(
    state.units
      .filter(candidate => candidate.alive && candidate.id !== unitId)
      .map(candidate => cellKey(candidate.cell)),
  );
  const blocked = new Set([
    cellKey(state.crystals.A.cell),
    cellKey(state.crystals.B.cell),
    ...state.units
      .filter(candidate => candidate.alive && candidate.team !== unit.team)
      .map(candidate => cellKey(candidate.cell)),
  ]);

  const visited = new Map<string, HexCell>();
  const queue: Array<{ cell: HexCell; steps: number }> = [{ cell: unit.cell, steps: 0 }];
  visited.set(cellKey(unit.cell), unit.cell);
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    if (current.steps >= HEX_ROLES[unit.role].movement) continue;
    for (const direction of DIRECTIONS) {
      const next = { q: current.cell.q + direction.q, r: current.cell.r + direction.r };
      const key = cellKey(next);
      if (!isOnHexBoard(next) || blocked.has(key) || visited.has(key)) continue;
      visited.set(key, next);
      queue.push({ cell: next, steps: current.steps + 1 });
    }
  }
  visited.delete(cellKey(unit.cell));
  return [...visited.entries()].filter(([key]) => !occupied.has(key)).map(([, cell]) => cell);
}

function canAttackFromCell(
  state: HexBattleState,
  unit: HexUnit,
  sourceCell: HexCell,
  target: HexTarget,
  range: number = HEX_ROLES[unit.role].range,
): boolean {
  const targetCell = target.type === 'crystal'
    ? state.crystals[target.team].cell
    : state.units.find(candidate => candidate.id === target.unitId)?.cell;
  if (!targetCell || hexDistance(sourceCell, targetCell) > range) return false;
  const blocked = getBlockedCells(state, unit, target);
  return hasHexLineOfSight(sourceCell, targetCell, blocked);
}

export function getLegalHexTargets(state: HexBattleState, unitId: string): HexTarget[] {
  const unit = state.units.find(candidate => candidate.id === unitId);
  if (!unit || !unit.alive) return [];
  const enemy = otherTeam(unit.team);
  const targets: HexTarget[] = state.units
    .filter(candidate => candidate.team === enemy && candidate.alive)
    .map(candidate => ({ type: 'unit', unitId: candidate.id }));
  targets.push({ type: 'crystal', team: enemy });
  return targets.filter(target => canAttackFromCell(state, unit, unit.cell, target));
}

export function getHexAreaTargets(state: HexBattleState, unitId: string): HexUnit[] {
  const unit = state.units.find(candidate => candidate.id === unitId);
  if (!unit || !unit.alive || unit.role !== 'mage') return [];
  return state.units.filter(target =>
    target.team !== unit.team && target.alive &&
    canAttackFromCell(state, unit, unit.cell, { type: 'unit', unitId: target.id }, HEX_AREA_SKILL.range),
  );
}

export function isHexInArea(center: HexCell, cell: HexCell): boolean {
  return hexDistance(center, cell) <= HEX_AREA_SKILL.radius;
}

function getHexAreaVictims(state: HexBattleState, center: HexUnit): HexUnit[] {
  return state.units.filter(unit =>
    unit.alive && isHexInArea(center.cell, unit.cell),
  );
}

function ensureBattleAction(state: HexBattleState, unitId: string): HexUnit {
  if (state.stage !== 'battle') throw new HexBattleError('Pertarungan sudah selesai.');
  return getUnit(state, unitId);
}

export function moveHexUnit(state: HexBattleState, unitId: string, destination: HexCell): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  if (unit.moved) throw new HexBattleError('Unit sudah bergerak pada fase ini.');
  if (!getReachableHexes(state, unitId).some(cell => sameHex(cell, destination))) {
    throw new HexBattleError('Hex tujuan tidak dapat dicapai atau sedang terhalang.');
  }
  const next = cloneBattle(state);
  const movingUnit = next.units.find(candidate => candidate.id === unitId)!;
  const from = movingUnit.cell;
  movingUnit.cell = { ...destination };
  movingUnit.moved = true;
  appendLog(next, `${movingUnit.name} bergerak dari (${from.q},${from.r}) ke (${destination.q},${destination.r}).`);
  return next;
}

export function attackHexTarget(state: HexBattleState, unitId: string, target: HexTarget): HexBattleState {
  ensureBattleAction(state, unitId);
  if (!getLegalHexTargets(state, unitId).some(candidate =>
    candidate.type === target.type &&
    (candidate.type === 'unit'
      ? target.type === 'unit' && candidate.unitId === target.unitId
      : target.type === 'crystal' && candidate.team === target.team),
  )) {
    throw new HexBattleError('Target berada di luar range atau terhalang LOS.');
  }

  const next = cloneBattle(state);
  const actingUnit = next.units.find(candidate => candidate.id === unitId)!;
  actingUnit.acted = true;
  const { damage } = HEX_ROLES[actingUnit.role];
  if (target.type === 'unit') {
    const victim = next.units.find(candidate => candidate.id === target.unitId)!;
    damageHexUnit(next, actingUnit, victim, damage, 'menyerang');
    return next;
  }

  const crystal = next.crystals[target.team];
  crystal.hp = Math.max(0, crystal.hp - damage);
  appendLog(next, `${actingUnit.name} menyerang crystal ${target.team} (${crystal.hp}/${crystal.maxHp} HP).`);
  if (crystal.hp === 0) {
    next.stage = 'finished';
    next.winner = actingUnit.team;
    appendLog(next, `Tim ${actingUnit.team} menang; crystal ${target.team} hancur.`);
  }
  return next;
}

function damageHexUnit(state: HexBattleState, source: HexUnit, victim: HexUnit, damage: number, verb: string): void {
  victim.hp = Math.max(0, victim.hp - damage);
  victim.alive = victim.hp > 0;
  appendLog(state, `${source.name} ${verb} ${victim.name} (${victim.hp}/${victim.maxHp} HP).`);
  if (!victim.alive) appendLog(state, `${victim.name} kalah.`);
}

export function castHexAreaSkill(state: HexBattleState, unitId: string, targetId: string): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  const center = getHexAreaTargets(state, unitId).find(target => target.id === targetId);
  if (!center) throw new HexBattleError('Skill area memerlukan unit lawan dalam jangkauan dan LOS.');

  const next = cloneBattle(state);
  next.units.find(candidate => candidate.id === unitId)!.acted = true;
  for (const victim of getHexAreaVictims(next, center)) {
    damageHexUnit(next, unit, victim, HEX_AREA_SKILL.damage, `mengenai dengan ${HEX_AREA_SKILL.name}:`);
  }
  return next;
}

export function passHexUnit(state: HexBattleState, unitId: string): HexBattleState {
  const unit = ensureBattleAction(state, unitId);
  const next = cloneBattle(state);
  next.units.find(candidate => candidate.id === unitId)!.acted = true;
  appendLog(next, `${unit.name} Tahan/Pass.`);
  return next;
}

function finishOnTimeout(state: HexBattleState): void {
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
    appendLog(next, `Fase Tim ${next.activeTeam} dimulai (R${next.round}).`);
    return next;
  }

  if (next.round >= next.roundLimit) {
    finishOnTimeout(next);
    return next;
  }
  next.round += 1;
  next.activeTeam = next.firstTeam;
  for (const unit of next.units) {
    if (unit.alive) {
      unit.acted = false;
      unit.moved = false;
    }
  }
  appendLog(next, `Ronde ${next.round} dimulai. Tim ${next.activeTeam} mendapat fase pertama.`);
  return next;
}

function chooseBotMove(state: HexBattleState, unit: HexUnit): HexCell | undefined {
  const targetCrystal = state.crystals.A;
  const reachable = getReachableHexes(state, unit.id);
  const firingCells = reachable.filter(cell =>
    canAttackFromCell(state, unit, cell, { type: 'crystal', team: 'A' }),
  );
  const candidates = firingCells.length > 0 ? firingCells : reachable;
  return candidates.sort((a, b) =>
    hexDistance(a, targetCrystal.cell) - hexDistance(b, targetCrystal.cell) ||
    a.q - b.q ||
    a.r - b.r,
  )[0];
}

export function runHexBotPhase(state: HexBattleState): HexBattleState {
  if (state.stage !== 'battle' || state.activeTeam !== 'B') {
    throw new HexBattleError('Bot hanya dapat bertindak pada fase Tim B.');
  }
  let next = cloneBattle(state);
  const botUnitIds = next.units.filter(unit => unit.team === 'B' && unit.alive).map(unit => unit.id);
  for (const unitId of botUnitIds) {
    const unit = next.units.find(candidate => candidate.id === unitId);
    if (!unit?.alive || unit.acted || next.stage !== 'battle') continue;

    const action = chooseBotAttack(next, unitId);
    if (action) {
      next = action;
      continue;
    }
    const destination = chooseBotMove(next, unit);
    if (destination) next = moveHexUnit(next, unitId, destination);
    next = chooseBotAttack(next, unitId) ?? passHexUnit(next, unitId);
  }

  function chooseBotAttack(state: HexBattleState, unitId: string): HexBattleState | undefined {
    const targets = getLegalHexTargets(state, unitId);
    const crystal = targets.find(target => target.type === 'crystal');
    if (crystal) return attackHexTarget(state, unitId, crystal);

    const areaTarget = getHexAreaTargets(state, unitId)
      .map(unit => {
        const victims = getHexAreaVictims(state, unit);
        const score = victims.reduce((total, victim) => total + (victim.team === unit.team ? 1 : -1), 0);
        return { unit, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || a.unit.hp - b.unit.hp || a.unit.id.localeCompare(b.unit.id))[0];
    if (areaTarget) return castHexAreaSkill(state, unitId, areaTarget.unit.id);

    const unitTarget = targets
      .filter((target): target is Extract<HexTarget, { type: 'unit' }> => target.type === 'unit')
      .map(target => ({ target, unit: state.units.find(candidate => candidate.id === target.unitId)! }))
      .sort((a, b) => a.unit.hp - b.unit.hp || a.unit.id.localeCompare(b.unit.id))[0];
    if (unitTarget) return attackHexTarget(state, unitId, unitTarget.target);
  }
  return next.stage === 'battle' ? endHexPhase(next) : next;
}

export function startHexBotIfNeeded(state: HexBattleState): HexBattleState {
  return state.stage === 'battle' && state.activeTeam === 'B' ? runHexBotPhase(state) : state;
}
