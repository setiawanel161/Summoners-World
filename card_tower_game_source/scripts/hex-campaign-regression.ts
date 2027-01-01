import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYER_FORMATION,
  HEX_MAX_CAMPAIGN_UNITS,
  attackHexTarget,
  createHexBattle,
  getHexBoard,
  isDeploymentHex,
  endHexPhase,
  moveHexUnit,
  type HexUnitSpec,
} from '../lib/hex-battle';
import {
  CAMPAIGN_STAGES,
  getCampaignStage,
  isStageUnlocked,
  parseCampaignSave,
} from '../lib/hex-campaign';

function unit(name: string, maxHp = 30, atk = 12, objectiveTarget = false): HexUnitSpec {
  return {
    name,
    label: name.slice(0, 4),
    role: 'Striker',
    element: 'Api',
    maxHp,
    atk,
    movement: 3,
    range: 1,
    skills: [],
    passives: [],
    objectiveTarget,
  };
}

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`LULUS: ${name}`);
}

test('Lantai 1 berisi lima stage dengan boss pada stage kelima dan party bervariasi', () => {
  assert.equal(CAMPAIGN_STAGES.length, 5);
  assert.equal(CAMPAIGN_STAGES[4].isBoss, true);
  assert.deepEqual([...new Set(CAMPAIGN_STAGES.map(stage => stage.partySize))].sort((a, b) => a - b), [6, 8, 10]);
  assert.ok(CAMPAIGN_STAGES.every(stage => stage.partySize >= 6 && stage.partySize <= HEX_MAX_CAMPAIGN_UNITS));
});

test('Stage berikutnya terbuka setelah stage sebelumnya tercatat selesai', () => {
  const empty = parseCampaignSave('{}');
  assert.equal(isStageUnlocked(CAMPAIGN_STAGES[0], empty), true);
  assert.equal(isStageUnlocked(CAMPAIGN_STAGES[1], empty), false);
  const cleared = parseCampaignSave(JSON.stringify({ clears: { '1-1': { clearCount: 1 } } }));
  assert.equal(isStageUnlocked(CAMPAIGN_STAGES[1], cleared), true);
});

test('Campaign dapat membuat party 12 hero tanpa mengubah batas pertarungan biasa', () => {
  const formation = getHexBoard().filter(cell => isDeploymentHex(cell, 'A')).slice(0, HEX_MAX_CAMPAIGN_UNITS);
  const players = Array.from({ length: HEX_MAX_CAMPAIGN_UNITS }, (_, index) => unit(`P${index}`));
  const state = createHexBattle(players, formation, 100, 'A', 36, {
    enemies: [unit('Enemy')],
    objective: { type: 'eliminate' },
  });
  assert.equal(state.units.filter(candidate => candidate.team === 'A').length, 12);
  assert.throws(() => createHexBattle(players, formation, 100, 'A', 36), /1–8/);
});

test('Objektif eliminasi selesai saat seluruh lawan kalah', () => {
  const state = createHexBattle([unit('Hero')], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 36, {
    enemies: [unit('Enemy', 5)],
    enemyFormation: [{ q: 3, r: 0 }],
    objective: { type: 'eliminate' },
  });
  state.units.find(candidate => candidate.id === 'a1')!.cell = { q: 2, r: 0 };
  state.units.find(candidate => candidate.id === 'b1')!.cell = { q: 3, r: 0 };
  const result = attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(result.stage, 'finished');
  assert.equal(result.winner, 'A');
});

test('Boss dapat dikalahkan tanpa menghabisi pengawal', () => {
  const state = createHexBattle([unit('Hero')], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 36, {
    enemies: [unit('Boss', 5, 12, true), unit('Guard')],
    enemyFormation: [{ q: 3, r: 0 }, { q: 4, r: 1 }],
    objective: { type: 'boss' },
  });
  state.units.find(candidate => candidate.id === 'a1')!.cell = { q: 2, r: 0 };
  state.units.find(candidate => candidate.id === 'b1')!.cell = { q: 3, r: 0 };
  const result = attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' });
  assert.equal(result.stage, 'finished');
  assert.equal(result.winner, 'A');
  assert.equal(result.units.find(candidate => candidate.id === 'b2')?.alive, true);
});

test('Pengawalan berhasil saat hero target mencapai hex tujuan', () => {
  const state = createHexBattle([unit('Hero')], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 36, {
    enemies: [unit('Enemy')],
    objective: { type: 'escort', targetUnitId: 'a1', goal: { q: -2, r: 0 } },
  });
  const result = moveHexUnit(state, 'a1', { q: -2, r: 0 });
  assert.equal(result.stage, 'finished');
  assert.equal(result.winner, 'A');
});

test('Objektif crystal Campaign yang belum dihancurkan gagal saat ronde habis', () => {
  const state = createHexBattle([unit('Hero')], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 36, {
    enemies: [unit('Enemy')],
    objective: { type: 'crystal' },
    strictObjective: true,
  });
  state.round = 36;
  state.activeTeam = 'B';
  const result = endHexPhase(state);
  assert.equal(result.stage, 'finished');
  assert.equal(result.winner, 'B');
});

assert.equal(getCampaignStage('1-5')?.objective, 'boss');
console.log(`\n${passed} kelompok regresi Campaign lulus.`);
