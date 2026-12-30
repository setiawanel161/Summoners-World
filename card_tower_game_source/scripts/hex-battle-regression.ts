import assert from 'node:assert/strict';
import { HERO_ROLES } from '../lib/game-data';
import {
  DEFAULT_PLAYER_FORMATION,
  HEX_ROUND_LIMITS,
  attackHexTarget,
  castHexSkill,
  computeHexDamage,
  createHexBattle,
  endHexPhase,
  getBasicAttackRange,
  getHexBoard,
  getHexSkillArea,
  getHexSkillTargets,
  getLegalHexTargets,
  getReachableHexes,
  getSkillReadyIn,
  hasHexLineOfSight,
  hexDistance,
  isDeploymentHex,
  isHexInArea,
  moveHexUnit,
  passHexUnit,
  runHexBotPhase,
  startHexBotIfNeeded,
  type HexBattleState,
  type HexCell,
  type HexPassive,
  type HexRole,
  type HexSkill,
  type HexSkillEffect,
  type HexUnit,
  type HexUnitSpec,
} from '../lib/hex-battle';
import { heroToHexSpec, teamCrystalHp } from '../lib/hex-heroes';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`LULUS: ${name}`);
}

function profile(name: string, role: HexRole, maxHp: number, movement: number, range: number, atk: number, skills: HexSkill[] = []): HexUnitSpec {
  return { name, label: name, role, element: null, maxHp, atk, movement, range, skills, passives: [] };
}

const BLAST: HexSkill = {
  id: 'blast', name: 'Ledakan Area', desc: 'Uji', cooldown: 0,
  effect: { kind: 'area', range: 3, radius: 1, power: 1.5, friendlyFire: true },
};

// The original vertical-slice roster: striker, ranger, mage, guardian, guardian, striker, ranger, mage.
const ROSTER: HexUnitSpec[] = [
  profile('S1', 'Striker', 10, 3, 1, 4),
  profile('R1', 'Ranger', 8, 3, 4, 3),
  profile('M1', 'Mage', 8, 3, 2, 2, [BLAST]),
  profile('G1', 'Guardian', 16, 2, 1, 2),
  profile('G2', 'Guardian', 16, 2, 1, 2),
  profile('S2', 'Striker', 10, 3, 1, 4),
  profile('R2', 'Ranger', 8, 3, 4, 3),
  profile('M2', 'Mage', 8, 3, 2, 2, [BLAST]),
];

function battle(crystalHp = 32, first: 'A' | 'B' = 'A', limit: 36 | 48 = 36, team = ROSTER): HexBattleState {
  return createHexBattle(team, DEFAULT_PLAYER_FORMATION.slice(0, team.length), crystalHp, first, limit);
}

function unit(state: HexBattleState, id: string): HexUnit {
  return state.units.find(candidate => candidate.id === id)!;
}

function place(state: HexBattleState, positions: Record<string, HexCell>) {
  for (const [id, cell] of Object.entries(positions)) unit(state, id).cell = { ...cell };
}

/** Moves every listed unit far away so tests only see the units they place. */
function clearBoard(state: HexBattleState, keep: string[]) {
  for (const candidate of state.units) if (!keep.includes(candidate.id)) candidate.alive = false;
}

function giveSkill(state: HexBattleState, id: string, effect: HexSkillEffect, cooldown = 0, skillId = 'uji') {
  unit(state, id).skills = [{ id: skillId, name: skillId, desc: 'Uji', cooldown, effect }];
}

function givePassive(state: HexBattleState, id: string, passive: HexPassive) {
  unit(state, id).passives = [passive];
}

test('Papan radius 5 berisi 91 hex dan jarak axial tepat', () => {
  assert.equal(getHexBoard().length, 91);
  assert.equal(hexDistance({ q: -3, r: 0 }, { q: 4, r: 0 }), 7);
  assert.equal(isDeploymentHex({ q: -3, r: 0 }, 'A'), true);
  assert.equal(isDeploymentHex({ q: -3.5, r: 0 }, 'A'), false);
});

test('LOS supercover menganggap blocker di batas ray sebagai penghalang', () => {
  assert.equal(hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, []), true);
  assert.equal(hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, [{ q: 0, r: 1 }]), false);
  assert.equal(hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, [{ q: 1, r: 0 }]), false);
});

test('Tim 1–8 unit, lawan adalah Bayangan cermin tim pemain', () => {
  const solo = battle(32, 'A', 36, ROSTER.slice(0, 1));
  assert.equal(solo.units.length, 2);
  assert.equal(unit(solo, 'b1').name, 'Bayangan S1');
  assert.deepEqual(unit(solo, 'b1').cell, { q: 3, r: 0 });
  assert.equal(battle().units.length, 16);
  assert.throws(() => createHexBattle([...ROSTER, ROSTER[0]], [...DEFAULT_PLAYER_FORMATION, { q: -4, r: 2 }], 32, 'A', 36), /1–8/);
  assert.throws(() => createHexBattle([], [], 32, 'A', 36), /1–8/);
});

test('Movement range tidak mengizinkan berhenti di unit atau crystal', () => {
  const reachable = getReachableHexes(battle(), 'a1');
  assert.ok(reachable.some(cell => cell.q === 0 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === -3 && cell.r === 3));
  assert.ok(!reachable.some(cell => cell.q === -4 && cell.r === 0));
});

test('Gerak hanya dapat melewati unit kawan; unit lawan menghalangi, dan tidak berhenti di hex terisi', () => {
  const state = battle();
  place(state, {
    a1: { q: 0, r: 0 }, a2: { q: 1, r: 0 }, b1: { q: 1, r: -1 }, b2: { q: 0, r: -1 },
    b3: { q: -1, r: 0 }, b4: { q: -1, r: 1 }, b5: { q: 0, r: 1 },
  });
  const reachable = getReachableHexes(state, 'a1');
  assert.ok(reachable.some(cell => cell.q === 2 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === -2 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === 1 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === 1 && cell.r === -1));
  assert.throws(() => moveHexUnit(state, 'a1', { q: 1, r: 0 }), /terhalang/);
  assert.throws(() => moveHexUnit(state, 'a1', { q: -2, r: 0 }), /terhalang/);
});

test('Unit dapat menyerang atau Pass setelah bergerak, tetapi tidak dapat bergerak dua kali', () => {
  const state = battle();
  place(state, { b1: { q: 1, r: 0 } });
  const moved = moveHexUnit(state, 'a1', { q: 0, r: 0 });
  assert.throws(() => moveHexUnit(moved, 'a1', { q: 0, r: 1 }), /sudah bergerak/);
  assert.throws(() => moveHexUnit(state, 'a1', { q: -3, r: 3 }), /terhalang/);
  const attacked = attackHexTarget(moved, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(attacked, 'b1').hp, 6);
  assert.throws(() => passHexUnit(attacked, 'a1'), /sudah bertindak/);
  const passedState = passHexUnit(moved, 'a1');
  assert.throws(() => attackHexTarget(passedState, 'a1', { type: 'unit', unitId: 'b1' }), /sudah bertindak/);
  assert.doesNotThrow(() => moveHexUnit(endHexPhase(endHexPhase(passedState)), 'a1', { q: 0, r: 1 }));
});

test('Ranger menyerang unit atau crystal melewati unit kawan dan lawan, tetapi tetap tunduk pada jangkauan', () => {
  const state = battle();
  place(state, { a2: { q: 0, r: 0 }, a1: { q: 1, r: 0 }, b1: { q: 2, r: 0 }, b4: { q: 3, r: 0 } });
  assert.equal(unit(attackHexTarget(state, 'a2', { type: 'unit', unitId: 'b4' }), 'b4').hp, 13);
  assert.ok(!getLegalHexTargets(state, 'a1').some(target => target.type === 'crystal'));
  assert.ok(getLegalHexTargets(state, 'a2').some(target => target.type === 'crystal' && target.team === 'B'));
  const attacked = attackHexTarget(state, 'a2', { type: 'crystal', team: 'B' });
  assert.equal(attacked.crystals.B.hp, 29);
  assert.throws(() => moveHexUnit(attacked, 'a2', { q: 0, r: 1 }), /sudah bertindak/);
  unit(state, 'a2').cell = { q: -1, r: 0 };
  assert.throws(() => attackHexTarget(state, 'a2', { type: 'crystal', team: 'B' }), /di luar range/);
});

test('Serangan dasar mengalahkan unit dan mengakhiri match saat crystal hancur', () => {
  const state = battle();
  place(state, { a1: { q: 0, r: 0 }, b1: { q: 1, r: 0 } });
  unit(state, 'b1').hp = 4;
  assert.equal(unit(attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' }), 'b1').alive, false);

  const crystalState = battle();
  place(crystalState, { a1: { q: 4, r: -1 } });
  crystalState.crystals.B.hp = 3;
  const win = attackHexTarget(crystalState, 'a1', { type: 'crystal', team: 'B' });
  assert.equal(win.stage, 'finished');
  assert.equal(win.winner, 'A');
});

test('Skill area melewati unit dan mengenai kawan maupun lawan dalam area, bukan crystal', () => {
  const state = battle(32, 'A', 48);
  place(state, { a3: { q: 0, r: 0 }, a1: { q: 3, r: -1 }, b1: { q: 3, r: 0 }, b4: { q: 4, r: -1 }, a2: { q: 2, r: 0 } });
  assert.ok(getHexSkillTargets(state, 'a3', 'blast').some(target => target.type === 'unit' && target.unitId === 'b1'));
  const moved = moveHexUnit(state, 'a3', { q: 1, r: 0 });
  assert.equal(unit(attackHexTarget(moved, 'a3', { type: 'unit', unitId: 'b1' }), 'b1').hp, 8);
  assert.throws(() => castHexSkill(moved, 'a1', 'blast', { type: 'unit', unitId: 'b1' }), /tidak dimiliki/);
  assert.throws(() => castHexSkill(moved, 'a3', 'blast', { type: 'crystal', team: 'B' }), /tidak legal/);
  const cast = castHexSkill(moved, 'a3', 'blast', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(cast, 'b1').hp, 7);
  assert.equal(unit(cast, 'b4').hp, 13);
  assert.equal(unit(cast, 'a1').hp, 7);
  assert.equal(unit(cast, 'a2').hp, 5);
  assert.equal(unit(cast, 'a3').hp, 8);
  assert.equal(cast.crystals.B.hp, 32);
  assert.throws(() => castHexSkill(cast, 'a3', 'blast', { type: 'unit', unitId: 'b1' }), /sudah bertindak/);
});

test('Area radius satu mencakup tujuh hex dan dapat melukai caster', () => {
  const center = { q: 0, r: 0 };
  assert.equal(getHexBoard().filter(cell => isHexInArea(center, cell)).length, 7);
  const state = battle();
  place(state, { a3: { q: -1, r: 0 }, b1: center });
  const target = { type: 'unit', unitId: 'b1' } as const;
  assert.equal(getHexSkillArea(state, 'a3', 'blast', target).length, 7);
  assert.equal(unit(castHexSkill(state, 'a3', 'blast', target), 'a3').hp, 5);
});

test('Crystal yang tidak ditargetkan tetap dapat memblokir Ranger dan Mage', () => {
  const state = battle();
  place(state, { a1: { q: -2, r: 1 }, a5: { q: -4, r: -1 }, a2: { q: -5, r: 0 }, b1: { q: -2, r: 0 } });
  assert.throws(() => attackHexTarget(state, 'a2', { type: 'unit', unitId: 'b1' }), /terhalang LOS/);
  place(state, { a2: { q: -3, r: 3 }, a3: { q: -5, r: 0 } });
  assert.throws(() => castHexSkill(state, 'a3', 'blast', { type: 'unit', unitId: 'b1' }), /tidak legal/);
});

for (const limit of HEX_ROUND_LIMITS) test(`Timeout terjadi setelah kedua fase ronde ${limit}`, () => {
  let state = battle(48, 'A', limit);
  for (let round = 1; round < limit; round += 1) {
    state = endHexPhase(endHexPhase(state));
    assert.equal(state.stage, 'battle');
  }
  const finalPhase = endHexPhase(state);
  assert.equal(finalPhase.round, limit);
  assert.equal(finalPhase.activeTeam, 'B');
  assert.equal(finalPhase.stage, 'battle');
  assert.equal(endHexPhase(finalPhase).draw, true);
  finalPhase.crystals.A.hp = 30;
  finalPhase.crystals.B.hp = 24;
  assert.equal(endHexPhase(finalPhase).winner, 'A');
});

test('Bot dapat bergerak lalu menyerang dan memberi kontrol ke pemain', () => {
  const state = battle(32, 'B');
  place(state, { b1: { q: 0, r: 0 } });
  const afterBot = runHexBotPhase(state);
  const next = startHexBotIfNeeded(state);
  assert.deepEqual(next, afterBot);
  assert.equal(next.activeTeam, 'A');
  assert.equal(next.round, 1);
  assert.ok(next.log.some(entry => entry.startsWith('Bayangan S1 bergerak')));
  assert.ok(next.log.some(entry => entry.startsWith('Bayangan S1 menyerang')));
  assert.ok(next.units.filter(candidate => candidate.team === 'B' && candidate.alive).every(candidate => candidate.acted));
});

test('Keunggulan elemen +15% ke unit lawan, tidak ke crystal', () => {
  const state = battle(100);
  place(state, { a1: { q: 0, r: 0 }, b1: { q: 1, r: 0 } });
  unit(state, 'a1').atk = 40;
  unit(state, 'a1').element = 'Api';
  unit(state, 'b1').element = 'Angin';
  assert.equal(computeHexDamage(unit(state, 'a1'), unit(state, 'b1'), 1), 46);
  unit(state, 'b1').element = 'Air';
  assert.equal(computeHexDamage(unit(state, 'a1'), unit(state, 'b1'), 1), 40);
  place(state, { a1: { q: 3, r: 0 }, b1: { q: 0, r: 4 } });
  assert.equal(attackHexTarget(state, 'a1', { type: 'crystal', team: 'B' }).crystals.B.hp, 60);
});

test('Cooldown dihitung per giliran tim dan skill tidak dapat diulang sebelum siap', () => {
  const state = battle();
  place(state, { a1: { q: 0, r: 0 }, b1: { q: 1, r: 0 } });
  giveSkill(state, 'a1', { kind: 'strike', range: 1, power: 1.5 }, 2);
  const cast = castHexSkill(state, 'a1', 'uji', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(cast, 'b1').hp, 4);
  assert.equal(getSkillReadyIn(cast, unit(cast, 'a1'), 'uji'), 2);
  const nextTurn = endHexPhase(endHexPhase(cast));
  assert.equal(getSkillReadyIn(nextTurn, unit(nextTurn, 'a1'), 'uji'), 1);
  assert.deepEqual(getHexSkillTargets(nextTurn, 'a1', 'uji'), []);
  assert.throws(() => castHexSkill(nextTurn, 'a1', 'uji', { type: 'unit', unitId: 'b1' }), /cooldown/);
  const ready = endHexPhase(endHexPhase(nextTurn));
  assert.equal(getSkillReadyIn(ready, unit(ready, 'a1'), 'uji'), 0);
});

test('Perisai menyerap damage lalu hilang setelah satu ronde', () => {
  const shieldState = battle();
  giveSkill(shieldState, 'a4', { kind: 'shield', percent: 0.25 });
  const shielded = castHexSkill(shieldState, 'a4', 'uji', { type: 'self' });
  assert.equal(unit(shielded, 'a4').shield, 4);
  const bPhase = endHexPhase(shielded);
  place(bPhase, { a4: { q: 0, r: 0 }, b1: { q: 1, r: 0 } });
  const hit = attackHexTarget(bPhase, 'b1', { type: 'unit', unitId: 'a4' });
  assert.equal(unit(hit, 'a4').shield, 0);
  assert.equal(unit(hit, 'a4').hp, 16);
  assert.equal(unit(bPhase, 'a4').shield, 4);
  assert.equal(unit(endHexPhase(bPhase), 'a4').shield, 0);
});

test('Dorongan memindahkan target menjauh dan Dinding Api melukai lawan yang masuk', () => {
  const state = battle();
  clearBoard(state, ['a1', 'a4', 'b1']);
  place(state, { a1: { q: 0, r: 0 }, b1: { q: 1, r: 0 }, a4: { q: -1, r: 0 } });
  giveSkill(state, 'a4', { kind: 'firewall', range: 3, power: 1, rounds: 2 }, 0, 'api');
  const walled = castHexSkill(state, 'a4', 'api', { type: 'cell', cell: { q: 2, r: 0 } });
  assert.equal(walled.hazards.length, 3);
  giveSkill(walled, 'a1', { kind: 'strike', range: 1, power: 1, push: true });
  const pushed = castHexSkill(walled, 'a1', 'uji', { type: 'unit', unitId: 'b1' });
  const victim = unit(pushed, 'b1');
  assert.equal(hexDistance(victim.cell, { q: 0, r: 0 }), 2);
  assert.ok(pushed.hazards.some(hazard => hazard.cell.q === victim.cell.q && hazard.cell.r === victim.cell.r));
  assert.equal(victim.hp, 10 - 4 - 2);
});

test('Selubung Malam membatalkan serangan lawan pertama tiap ronde; Kelahiran Kembali sekali', () => {
  const state = battle();
  place(state, { a1: { q: 0, r: 0 }, a6: { q: 0, r: 1 }, b1: { q: 1, r: 0 } });
  givePassive(state, 'b1', 'nightVeil');
  const dodged = attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(dodged, 'b1').hp, 10);
  assert.equal(unit(attackHexTarget(dodged, 'a6', { type: 'unit', unitId: 'b1' }), 'b1').hp, 6);

  const rebirth = battle();
  place(rebirth, { a1: { q: 0, r: 0 }, a6: { q: 0, r: 1 }, b1: { q: 1, r: 0 } });
  givePassive(rebirth, 'b1', 'rebirth');
  unit(rebirth, 'b1').hp = 3;
  const revived = attackHexTarget(rebirth, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(revived, 'b1').alive, true);
  assert.equal(unit(revived, 'b1').hp, 3);
  const finished = attackHexTarget(revived, 'a6', { type: 'unit', unitId: 'b1' });
  assert.equal(unit(finished, 'b1').alive, false);
});

test('Lambat mengurangi gerak 1, Terikat membuat gerak 0, Bisu menutup skill', () => {
  const state = battle();
  place(state, { a3: { q: 0, r: 0 }, b1: { q: 2, r: 0 }, b2: { q: 2, r: -1 } });
  givePassive(state, 'a3', 'slowingStrike');
  const slowed = endHexPhase(attackHexTarget(state, 'a3', { type: 'unit', unitId: 'b1' }));
  const slowB1 = unit(slowed, 'b1');
  assert.ok(getReachableHexes(slowed, 'b1').every(cell => hexDistance(cell, slowB1.cell) <= 2));
  assert.ok(getReachableHexes(slowed, 'b2').some(cell => hexDistance(cell, unit(slowed, 'b2').cell) === 3));

  const root = battle();
  clearBoard(root, ['a3', 'b1']);
  place(root, { a3: { q: 0, r: 0 }, b1: { q: 2, r: 0 } });
  giveSkill(root, 'a3', { kind: 'area', range: 3, radius: 1, power: 1, friendlyFire: false, root: true });
  const rooted = endHexPhase(castHexSkill(root, 'a3', 'uji', { type: 'unit', unitId: 'b1' }));
  assert.deepEqual(getReachableHexes(rooted, 'b1'), []);
  const freed = endHexPhase(endHexPhase(rooted));
  assert.equal(freed.activeTeam, 'B');
  assert.ok(getReachableHexes(freed, 'b1').length > 0);

  const silence = battle();
  place(silence, { a1: { q: 0, r: 0 }, b3: { q: 2, r: 0 } });
  giveSkill(silence, 'a1', { kind: 'silence', radius: 2 });
  const silenced = endHexPhase(castHexSkill(silence, 'a1', 'uji', { type: 'self' }));
  assert.deepEqual(getHexSkillTargets(silenced, 'b3', 'blast'), []);
  assert.throws(() => castHexSkill(silenced, 'b3', 'blast', { type: 'unit', unitId: 'a1' }), /tidak dapat memakai skill/);
});

test('Penyembuhan tidak melebihi HP maksimum dan Perlindungan mengurangi damage', () => {
  const state = battle();
  place(state, { a3: { q: 0, r: 0 }, a1: { q: 1, r: 0 } });
  unit(state, 'a3').maxHp = 20;
  unit(state, 'a1').hp = 8;
  giveSkill(state, 'a3', { kind: 'heal', range: 3, percent: 0.3 });
  assert.equal(unit(castHexSkill(state, 'a3', 'uji', { type: 'unit', unitId: 'a1' }), 'a1').hp, 10);

  giveSkill(state, 'a3', { kind: 'ward', range: 3, radius: 1, reduction: 0.5 });
  const warded = castHexSkill(state, 'a3', 'uji', { type: 'unit', unitId: 'a1' });
  assert.ok(unit(warded, 'a1').statuses.some(status => status.kind === 'ward'));
  assert.equal(computeHexDamage(unit(warded, 'b1'), unit(warded, 'a1'), 1), 2);
});

test('Langkah melesat ke samping target lalu menyerang dalam satu aksi', () => {
  const state = battle();
  clearBoard(state, ['a1', 'b1']);
  place(state, { a1: { q: 0, r: 0 }, b1: { q: 3, r: 0 } });
  giveSkill(state, 'a1', { kind: 'dash', move: 2, power: 1 });
  const dashed = castHexSkill(state, 'a1', 'uji', { type: 'unit', unitId: 'b1' });
  assert.equal(hexDistance(unit(dashed, 'a1').cell, unit(dashed, 'b1').cell), 1);
  assert.equal(unit(dashed, 'b1').hp, 6);
  assert.equal(unit(dashed, 'a1').acted, true);
});

test('Bot memakai skill bila hasilnya lebih baik dari serangan dasar', () => {
  const state = battle(32, 'B');
  clearBoard(state, ['a1', 'a6', 'b1']);
  place(state, { b1: { q: 1, r: 0 }, a1: { q: 0, r: 0 }, a6: { q: 1, r: -1 } });
  giveSkill(state, 'b1', { kind: 'nova', radius: 1, power: 2 }, 3, 'Badai');
  const next = runHexBotPhase(state);
  assert.ok(next.log.some(entry => entry.includes('memakai Badai')));
  assert.equal(unit(next, 'a1').hp, 2);
  assert.equal(unit(next, 'a6').hp, 2);
});

test('Hero dikonversi sesuai bintang; Stat Setara memakai stat dasar role', () => {
  const kael3 = heroToHexSpec({ id: 'k', templateId: 'hero-kael', star: 3, level: 1 }, 'hero');
  assert.equal(kael3.role, 'Striker');
  assert.equal(kael3.element, 'Api');
  assert.deepEqual(kael3.skills.map(skill => skill.name), ['Tebasan Bara']);
  assert.deepEqual(kael3.passives, ['executioner']);
  assert.ok(kael3.atk > HERO_ROLES.Striker.atk);
  const kael5 = heroToHexSpec({ id: 'k', templateId: 'hero-kael', star: 5, level: 10, weaponGrade: 3 }, 'hero');
  assert.equal(kael5.skills.length, 3);
  assert.ok(kael5.atk > kael3.atk);
  assert.equal(kael5.weaponGrade, 3);

  const equal = heroToHexSpec({ id: 'k', templateId: 'hero-kael', star: 5, level: 10, weaponGrade: 3 }, 'equal');
  assert.equal(equal.maxHp, HERO_ROLES.Striker.hp);
  assert.equal(equal.atk, HERO_ROLES.Striker.atk);
  assert.equal(equal.weaponGrade, null);
  assert.equal(equal.skills.length, 3);

  const rin = heroToHexSpec({ id: 'r', templateId: 'hero-rin', star: 1, level: 1 }, 'hero');
  assert.deepEqual(rin.skills, []);
  assert.deepEqual(rin.passives, []);

  assert.ok(!heroToHexSpec({ id: 'a', templateId: 'hero-aurelia', star: 7, level: 1 }, 'hero').passives.includes('rebirth'));
  assert.deepEqual(heroToHexSpec({ id: 'a', templateId: 'hero-aurelia', star: 8, level: 1 }, 'hero').passives, ['emberCrown', 'rebirth']);
});

test('HP crystal mengikuti kekuatan ATK tim agar jumlah serangan tetap', () => {
  const cards = [
    { id: 'k', templateId: 'hero-kael', star: 5, level: 30, weaponGrade: 4 },
    { id: 'l', templateId: 'hero-liora', star: 3, level: 1 },
  ];
  assert.equal(teamCrystalHp(cards.map(card => heroToHexSpec(card, 'equal')), 32), 320);
  assert.equal(teamCrystalHp(cards.map(card => heroToHexSpec(card, 'equal')), 48), 480);
  const heroSpecs = cards.map(card => heroToHexSpec(card, 'hero'));
  const scaled = teamCrystalHp(heroSpecs, 32);
  assert.ok(scaled > 320);
  const factor = (heroSpecs[0].atk / HERO_ROLES.Striker.atk + heroSpecs[1].atk / HERO_ROLES.Ranger.atk) / 2;
  assert.equal(scaled, Math.round(320 * factor));
  assert.equal(getBasicAttackRange(createHexBattle(heroSpecs, DEFAULT_PLAYER_FORMATION.slice(0, 2), scaled, 'A', 36).units[2]), 5);
});

console.log(`${passed} kelompok uji hex battle lulus.`);
