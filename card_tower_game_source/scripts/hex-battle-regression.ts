import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYER_FORMATION,
  HEX_ROUND_LIMITS,
  attackHexTarget,
  castHexAreaSkill,
  createHexBattle,
  endHexPhase,
  getHexAreaTargets,
  getHexBoard,
  getLegalHexTargets,
  getReachableHexes,
  hasHexLineOfSight,
  hexDistance,
  isDeploymentHex,
  isHexInArea,
  moveHexUnit,
  passHexUnit,
  runHexBotPhase,
  startHexBotIfNeeded,
} from '../lib/hex-battle';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`LULUS: ${name}`);
}

test('Papan radius 5 berisi 91 hex dan jarak axial tepat', () => {
  assert.equal(getHexBoard().length, 91);
  assert.equal(hexDistance({ q: -3, r: 0 }, { q: 4, r: 0 }), 7);
  assert.equal(isDeploymentHex({ q: -3, r: 0 }, 'A'), true);
  assert.equal(isDeploymentHex({ q: -3.5, r: 0 }, 'A'), false);
});

test('LOS supercover menganggap blocker di batas ray sebagai penghalang', () => {
  assert.equal(hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, []), true);
  assert.equal(
    hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, [{ q: 0, r: 1 }]),
    false,
  );
  assert.equal(
    hasHexLineOfSight({ q: 0, r: 0 }, { q: 1, r: 1 }, [{ q: 1, r: 0 }]),
    false,
  );
});

test('Movement range tidak mengizinkan berhenti di unit atau crystal', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  const reachable = getReachableHexes(state, 'a1');
  assert.ok(reachable.some(cell => cell.q === 0 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === -3 && cell.r === 3));
  assert.ok(!reachable.some(cell => cell.q === -4 && cell.r === 0));
});

test('Gerak hanya dapat melewati unit kawan; unit lawan menghalangi, dan tidak berhenti di hex terisi', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  state.units.find(unit => unit.id === 'a1')!.cell = { q: 0, r: 0 };
  for (const [id, cell] of [['a2', { q: 1, r: 0 }], ['b1', { q: 1, r: -1 }], ['b2', { q: 0, r: -1 }],
    ['b3', { q: -1, r: 0 }], ['b4', { q: -1, r: 1 }], ['b5', { q: 0, r: 1 }]] as const) {
    state.units.find(unit => unit.id === id)!.cell = { ...cell };
  }
  assert.ok(!state.units.some(unit => unit.alive && unit.cell.q === -2 && unit.cell.r === 0));
  const reachable = getReachableHexes(state, 'a1');
  assert.ok(reachable.some(cell => cell.q === 2 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === -2 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === 1 && cell.r === 0));
  assert.ok(!reachable.some(cell => cell.q === 1 && cell.r === -1));
  assert.throws(() => moveHexUnit(state, 'a1', { q: 1, r: 0 }), /terhalang/);
  assert.throws(() => moveHexUnit(state, 'a1', { q: -2, r: 0 }), /terhalang/);
});

test('Unit dapat menyerang atau Pass setelah bergerak, tetapi tidak dapat bergerak dua kali', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  state.units.find(unit => unit.id === 'b1')!.cell = { q: 1, r: 0 };
  const moved = moveHexUnit(state, 'a1', { q: 0, r: 0 });
  assert.throws(() => moveHexUnit(moved, 'a1', { q: 0, r: 1 }), /sudah bergerak/);
  assert.throws(() => moveHexUnit(state, 'a1', { q: -3, r: 3 }), /terhalang/);
  const attacked = attackHexTarget(moved, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(attacked.units.find(unit => unit.id === 'b1')?.hp, 6);
  assert.throws(() => passHexUnit(attacked, 'a1'), /sudah bertindak/);
  const passed = passHexUnit(moved, 'a1');
  assert.throws(() => attackHexTarget(passed, 'a1', { type: 'unit', unitId: 'b1' }), /sudah bertindak/);
  const nextRound = endHexPhase(endHexPhase(passed));
  assert.doesNotThrow(() => moveHexUnit(nextRound, 'a1', { q: 0, r: 1 }));
});

test('Ranger menyerang unit atau crystal melewati unit kawan dan lawan, tetapi tetap tunduk pada jangkauan', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  const attacker = state.units.find(unit => unit.id === 'a1')!;
  const ranger = state.units.find(unit => unit.id === 'a2')!;
  ranger.cell = { q: 0, r: 0 };
  attacker.cell = { q: 1, r: 0 };
  state.units.find(unit => unit.id === 'b1')!.cell = { q: 2, r: 0 };
  state.units.find(unit => unit.id === 'b4')!.cell = { q: 3, r: 0 };
  assert.equal(attackHexTarget(state, 'a2', { type: 'unit', unitId: 'b4' })
    .units.find(unit => unit.id === 'b4')?.hp, 13);
  assert.ok(!getLegalHexTargets(state, 'a1').some(target => target.type === 'crystal'));
  assert.ok(getLegalHexTargets(state, 'a2').some(target =>
    target.type === 'crystal' && target.team === 'B',
  ));
  const attacked = attackHexTarget(state, 'a2', { type: 'crystal', team: 'B' });
  assert.equal(attacked.crystals.B.hp, 29);
  assert.throws(
    () => moveHexUnit(attacked, 'a2', { q: 0, r: 1 }),
    /sudah bertindak/,
  );
  ranger.cell = { q: -1, r: 0 };
  assert.throws(() => attackHexTarget(state, 'a2', { type: 'crystal', team: 'B' }), /di luar range/);
});

test('Serangan dasar mengalahkan unit dan mengakhiri match saat crystal hancur', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  const attacker = state.units.find(unit => unit.id === 'a1')!;
  const target = state.units.find(unit => unit.id === 'b1')!;
  attacker.cell = { q: 0, r: 0 };
  target.cell = { q: 1, r: 0 };
  target.hp = 4;
  const unitHit = attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(unitHit.units.find(unit => unit.id === 'b1')?.alive, false);

  const crystalState = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  crystalState.units.find(unit => unit.id === 'a1')!.cell = { q: 4, r: -1 };
  crystalState.crystals.B.hp = 3;
  const win = attackHexTarget(crystalState, 'a1', { type: 'crystal', team: 'B' });
  assert.equal(win.stage, 'finished');
  assert.equal(win.winner, 'A');
});

test('Skill Mage melewati unit dan mengenai kawan maupun lawan dalam area, bukan crystal', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 48);
  state.units.find(unit => unit.id === 'a3')!.cell = { q: 0, r: 0 };
  state.units.find(unit => unit.id === 'a1')!.cell = { q: 3, r: -1 };
  state.units.find(unit => unit.id === 'b1')!.cell = { q: 3, r: 0 };
  state.units.find(unit => unit.id === 'b4')!.cell = { q: 4, r: -1 };
  state.units.find(unit => unit.id === 'a2')!.cell = { q: 2, r: 0 };
  assert.ok(getHexAreaTargets(state, 'a3').some(unit => unit.id === 'b1'));
  const moved = moveHexUnit(state, 'a3', { q: 1, r: 0 });
  assert.equal(attackHexTarget(moved, 'a3', { type: 'unit', unitId: 'b1' })
    .units.find(unit => unit.id === 'b1')?.hp, 8);
  assert.throws(() => castHexAreaSkill(moved, 'a1', 'b1'), /memerlukan unit lawan/);
  assert.throws(() => castHexAreaSkill(moved, 'a3', 'A'), /memerlukan unit lawan/);
  const cast = castHexAreaSkill(moved, 'a3', 'b1');
  assert.equal(cast.units.find(unit => unit.id === 'b1')?.hp, 7);
  assert.equal(cast.units.find(unit => unit.id === 'b4')?.hp, 13);
  assert.equal(cast.units.find(unit => unit.id === 'a1')?.hp, 7);
  assert.equal(cast.units.find(unit => unit.id === 'a2')?.hp, 5);
  assert.equal(cast.units.find(unit => unit.id === 'a3')?.hp, 8);
  assert.equal(cast.crystals.B.hp, 32);
  assert.throws(() => castHexAreaSkill(cast, 'a3', 'b1'), /sudah bertindak/);
});

test('Area radius satu mencakup tujuh hex dan dapat melukai caster', () => {
  const center = { q: 0, r: 0 };
  assert.equal(getHexBoard().filter(cell => isHexInArea(center, cell)).length, 7);
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  state.units.find(unit => unit.id === 'a3')!.cell = { q: -1, r: 0 };
  state.units.find(unit => unit.id === 'b1')!.cell = center;
  const cast = castHexAreaSkill(state, 'a3', 'b1');
  assert.equal(cast.units.find(unit => unit.id === 'a3')?.hp, 5);
});

test('Crystal yang tidak ditargetkan tetap dapat memblokir Ranger dan Mage', () => {
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'A', 36);
  state.units.find(unit => unit.id === 'a1')!.cell = { q: -2, r: 1 };
  state.units.find(unit => unit.id === 'a5')!.cell = { q: -4, r: -1 };
  state.units.find(unit => unit.id === 'a2')!.cell = { q: -5, r: 0 };
  state.units.find(unit => unit.id === 'b1')!.cell = { q: -2, r: 0 };
  assert.throws(() => attackHexTarget(state, 'a2', { type: 'unit', unitId: 'b1' }), /terhalang LOS/);
  state.units.find(unit => unit.id === 'a2')!.cell = { q: -3, r: 3 };
  state.units.find(unit => unit.id === 'a3')!.cell = { q: -5, r: 0 };
  assert.throws(() => castHexAreaSkill(state, 'a3', 'b1'), /LOS/);
});

for (const limit of HEX_ROUND_LIMITS) test(`Timeout terjadi setelah kedua fase ronde ${limit}`, () => {
  let state = createHexBattle(DEFAULT_PLAYER_FORMATION, 48, 'A', limit);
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
  const state = createHexBattle(DEFAULT_PLAYER_FORMATION, 32, 'B', 36);
  state.units.find(unit => unit.id === 'b1')!.cell = { q: 0, r: 0 };
  const afterBot = runHexBotPhase(state);
  const next = startHexBotIfNeeded(state);
  assert.deepEqual(next, afterBot);
  assert.equal(next.activeTeam, 'A');
  assert.equal(next.round, 1);
  assert.ok(next.log.some(entry => entry.startsWith('B1 bergerak')));
  assert.ok(next.log.some(entry => entry.startsWith('B1 menyerang')));
  assert.ok(next.units.filter(unit => unit.team === 'B' && unit.alive).every(unit => unit.acted));
});

console.log(`${passed} kelompok uji hex battle lulus.`);
