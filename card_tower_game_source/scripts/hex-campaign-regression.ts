import assert from 'node:assert/strict';
import {
  DEFAULT_PLAYER_FORMATION,
  HEX_MAX_CAMPAIGN_UNITS,
  applyHexAction,
  attackHexTarget,
  castHexSkill,
  createHexBattle,
  getHexBoard,
  getHexSkillArea,
  getHexSkillTargets,
  getLegalHexTargets,
  isDeploymentHex,
  endHexPhase,
  moveHexUnit,
  sameHex,
  type HexAction,
  type HexUnitSpec,
} from '../lib/hex-battle';
import {
  CAMPAIGN_STAGES,
  createCampaignBattle,
  getCampaignDeploymentCells,
  getCampaignStage,
  getDefaultCampaignFormation,
  isStageUnlocked,
  parseCampaignSave,
  replayCampaignBattle,
} from '../lib/hex-campaign';
import { HERO_TEMPLATES } from '../lib/game-data';
import { heroToHexSpec } from '../lib/hex-heroes';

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

function party(size: number): HexUnitSpec[] {
  return HERO_TEMPLATES.slice(0, size).map((template, index) =>
    heroToHexSpec({ id: `card-${index}`, templateId: template.id, star: template.startStar, level: 1 }));
}

test('Lantai 1–10 berisi 50 stage dengan boss setiap stage kelima dan party 6–12', () => {
  assert.equal(CAMPAIGN_STAGES.length, 50);
  for (const stage of CAMPAIGN_STAGES) {
    assert.equal(stage.isBoss, stage.stageNumber === 5, stage.id);
    assert.equal(stage.objective === 'boss', stage.isBoss, stage.id);
    assert.ok(stage.partySize >= 6 && stage.partySize <= HEX_MAX_CAMPAIGN_UNITS, stage.id);
    assert.ok(stage.enemies.length >= 1 && stage.enemies.length <= HEX_MAX_CAMPAIGN_UNITS, stage.id);
    assert.equal(stage.enemies.filter(enemy => enemy.objectiveTarget).length, stage.isBoss ? 1 : 0, stage.id);
    assert.equal(Boolean(stage.escort), stage.objective === 'escort', stage.id);
  }
  const bosses = CAMPAIGN_STAGES.filter(stage => stage.isBoss);
  assert.equal(new Set(bosses.map(stage => stage.enemies.find(enemy => enemy.objectiveTarget)!.name)).size, 10);
  assert.ok(bosses.every((stage, index) => index === 0 || stage.enemyPower > bosses[index - 1].enemyPower));
  assert.ok(new Set(CAMPAIGN_STAGES.map(stage => stage.partySize)).size >= 5);
});

test('Setiap stage dapat dimulai dengan formasi default dan batas ronde stage', () => {
  for (const stage of CAMPAIGN_STAGES) {
    const formation = getDefaultCampaignFormation(stage, stage.partySize);
    assert.equal(formation.length, stage.partySize, stage.id);
    const state = createCampaignBattle(stage, party(stage.partySize), formation);
    assert.equal(state.roundLimit, stage.maxRounds, stage.id);
    assert.equal(state.objective.type, stage.objective, stage.id);
  }
  const stage = getCampaignStage('1-1')!;
  assert.throws(() => createCampaignBattle(stage, party(stage.partySize - 1), getDefaultCampaignFormation(stage, stage.partySize - 1)), /tepat/);
  const outside = [{ q: 3, r: 0 }, ...getDefaultCampaignFormation(stage, stage.partySize - 1)];
  assert.throws(() => createCampaignBattle(stage, party(stage.partySize), outside), /deployment A/);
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

test('Kurir NPC: berhasil saat mencapai GOAL, gagal saat gugur, dan tidak bisa menyerang', () => {
  const stage = CAMPAIGN_STAGES.find(item => item.objective === 'escort')!;
  const goal = stage.escort!.goal;
  const start = () => createCampaignBattle(stage, party(stage.partySize), getDefaultCampaignFormation(stage, stage.partySize));
  const state = start();
  const courier = state.units.find(unit => unit.id === 'n1')!;
  assert.equal(courier.npc, true);
  assert.equal(courier.team, 'A');
  assert.deepEqual(getLegalHexTargets(state, 'n1'), []);
  assert.ok(getCampaignDeploymentCells(stage).every(cell => !sameHex(cell, stage.escort!.start)));

  const arriving = start();
  const runner = arriving.units.find(unit => unit.id === 'n1')!;
  const blocker = arriving.units.find(unit => unit.alive && sameHex(unit.cell, goal));
  if (blocker) blocker.cell = { q: -4, r: 4 };
  runner.cell = { q: goal.q - 1, r: goal.r };
  arriving.units.filter(unit => unit.team === 'B' && unit.id !== blocker?.id && sameHex(unit.cell, runner.cell))
    .forEach(unit => { unit.cell = { q: -4, r: 4 }; });
  const won = moveHexUnit(arriving, 'n1', goal);
  assert.equal(won.winner, 'A');

  const ambush = start();
  const target = ambush.units.find(unit => unit.id === 'n1')!;
  const enemy = ambush.units.find(unit => unit.team === 'B')!;
  target.hp = 1;
  enemy.cell = { q: target.cell.q + 1, r: target.cell.r };
  ambush.activeTeam = 'B';
  const lost = attackHexTarget(ambush, enemy.id, { type: 'unit', unitId: 'n1' });
  assert.equal(lost.winner, 'B');
});

test('Serangan telegraph mengenai unit yang tetap di area dan meleset bila unit menghindar', () => {
  const boss: HexUnitSpec = {
    ...unit('Boss', 500, 20, true),
    range: 4,
    skills: [{ id: 'tg', name: 'Hujan Meteor', desc: '', cooldown: 3, effect: { kind: 'telegraph', range: 4, radius: 1, power: 2 } }],
  };
  const setup = () => {
    const state = createHexBattle([unit('Hero', 100)], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 30, {
      enemies: [boss],
      enemyFormation: [{ q: 3, r: 0 }],
      objective: { type: 'boss' },
      strictObjective: true,
    });
    state.units.find(candidate => candidate.id === 'a1')!.cell = { q: -1, r: 0 };
    state.units.find(candidate => candidate.id === 'b1')!.cell = { q: 2, r: 0 };
    state.activeTeam = 'B';
    const target = getHexSkillTargets(state, 'b1', 'tg')
      .find(candidate => getHexSkillArea(state, 'b1', 'tg', candidate).some(cell => sameHex(cell, { q: -1, r: 0 })))!;
    const marked = castHexSkill(state, 'b1', 'tg', target);
    assert.equal(marked.warnings.length, 1);
    assert.equal(marked.units.find(candidate => candidate.id === 'a1')!.hp, 100);
    return endHexPhase(marked);
  };

  const stayed = endHexPhase(setup());
  assert.ok(stayed.units.find(candidate => candidate.id === 'a1')!.hp < 100);
  assert.equal(stayed.warnings.length, 0);

  const dodging = setup();
  const dodged = endHexPhase(moveHexUnit(dodging, 'a1', { q: -4, r: 2 }));
  assert.equal(dodged.units.find(candidate => candidate.id === 'a1')!.hp, 100);
});

test('Boss memasuki fase 2 pada ambang HP: ATK naik dan memanggil pengawal', () => {
  const boss: HexUnitSpec = {
    ...unit('Boss', 100, 20, true),
    bossPhase: { atHpPercent: 0.5, atkBonus: 0.5, summon: [unit('Add'), unit('Add')], message: 'murka' },
  };
  const state = createHexBattle([unit('Hero', 100, 60)], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 30, {
    enemies: [boss],
    enemyFormation: [{ q: 3, r: 0 }],
    objective: { type: 'boss' },
  });
  state.units.find(candidate => candidate.id === 'a1')!.cell = { q: 2, r: 0 };
  const result = attackHexTarget(state, 'a1', { type: 'unit', unitId: 'b1' });
  const hit = result.units.find(candidate => candidate.id === 'b1')!;
  assert.ok(hit.alive && hit.hp <= 50);
  assert.equal(hit.phaseTriggered, true);
  assert.equal(hit.atk, 30);
  assert.equal(result.units.filter(candidate => candidate.team === 'B' && candidate.alive).length, 3);
});

test('Replay aksi menghasilkan state identik dan menolak aksi ilegal', () => {
  const stage = getCampaignStage('1-1')!;
  const heroes = party(stage.partySize);
  const formation = getDefaultCampaignFormation(stage, stage.partySize);
  let state = createCampaignBattle(stage, heroes, formation);
  const actions: HexAction[] = [{ type: 'move', unitId: 'a1', cell: formation[0] }];
  assert.throws(() => replayCampaignBattle(stage, heroes, formation, actions));
  actions.length = 0;
  while (state.stage === 'battle' && actions.length < 80) {
    const action: HexAction = { type: 'end' };
    state = applyHexAction(state, action);
    actions.push(action);
  }
  assert.deepEqual(replayCampaignBattle(stage, heroes, formation, actions), state);
  assert.throws(() => replayCampaignBattle(stage, heroes, formation, [{ type: 'attack', unitId: 'a1', target: { type: 'unit', unitId: 'b1' } }]));
});

test('Objektif crystal Campaign yang belum dihancurkan gagal saat ronde habis', () => {
  const state = createHexBattle([unit('Hero')], [DEFAULT_PLAYER_FORMATION[0]], 100, 'A', 24, {
    enemies: [unit('Enemy')],
    objective: { type: 'crystal' },
    strictObjective: true,
  });
  state.round = 24;
  state.activeTeam = 'B';
  const result = endHexPhase(state);
  assert.equal(result.stage, 'finished');
  assert.equal(result.winner, 'B');
});

console.log(`\n${passed} kelompok regresi Campaign lulus.`);
