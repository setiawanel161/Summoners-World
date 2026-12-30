import assert from 'node:assert/strict';
import { initBattleState, executeAction, executeAITurn, generateCampaignEnemies, getLegalTargetIndices, endDuelTurn } from '../lib/battle-engine';
import { CHARACTER_TEMPLATES } from '../lib/game-data';
const hero = (id: string) => ({ ...CHARACTER_TEMPLATES.find(c => c.id === id)!, templateId: id });
const make = () => initBattleState(['rok', 'drak', 'shin', 'vesta'].map(hero), generateCampaignEnemies(5));
let passed = 0;
function test(name: string, fn: () => void) { fn(); passed++; console.log(`LULUS: ${name}`); }
test('Energi kurang ditolak tanpa menghabiskan aksi atau mengubah state', () => {
  const s = make(); s.actedA = [];
  const before = JSON.stringify(s);
  assert.throws(() => executeAction(s, 'teamA', 0, 'skill'), /Energi/);
  assert.equal(JSON.stringify(s), before);
});
test('Serang menghasilkan energi dan satu kartu hanya bertindak sekali per giliran campaign', () => {
  const s = make(); s.actedA = [];
  const next = executeAction(s, 'teamA', 0, 'attack', 1);
  assert.equal(next.energyA, s.energyA + 1);
  assert.equal(next.teamB[0].hp, s.teamB[0].hp);
  assert.ok(next.teamB[1].hp < s.teamB[1].hp);
  assert.throws(() => executeAction(next, 'teamA', 0, 'attack', 1), /sudah bertindak/);
});
test('Damage Serang penuh, Bertahan setengah, dan tidak menumpuk perisai', () => {
  const s = initBattleState([hero('drak')], generateCampaignEnemies(1).slice(0, 1));
  const attack = executeAction(s, 'teamA', 0, 'attack', 0);
  const defended = executeAction(s, 'teamA', 0, 'defend');
  assert.equal(defended.teamA[0].shield, 0);
  assert.equal(executeAITurn(attack).teamA[0].hp, 1040);
  const next = executeAITurn(defended);
  assert.equal(next.teamA[0].hp, 1070);
  assert.equal(next.teamA[0].defending, false);
  assert.equal(executeAITurn(next).teamA[0].hp, 1010);
});
test('Perlindungan Rok benar-benar mengurangi damage', () => {
  const s = initBattleState([hero('drak')], generateCampaignEnemies(1).slice(0, 1));
  s.teamA[0].buffs.push({ type: 'dmgReduce', value: 0.4, turns: 2 });
  assert.equal(executeAITurn(s).teamA[0].hp, 1064);
});
test('Baris belakang terlindungi, lalu terbuka saat semua depan mati', () => {
  const s = make();
  assert.deepEqual(getLegalTargetIndices(s.teamA[1], s.teamB, 'attack'), [0, 1]);
  assert.throws(() => executeAction(s, 'teamA', 1, 'attack', 2), /Target tidak valid/);
  s.teamB[0].alive = false; s.teamB[0].hp = 0;
  assert.throws(() => executeAction(s, 'teamA', 1, 'attack', 2), /Target tidak valid/);
  s.teamB[1].alive = false; s.teamB[1].hp = 0;
  assert.deepEqual(getLegalTargetIndices(s.teamA[1], s.teamB, 'attack'), [2, 3]);
  assert.ok(executeAction(s, 'teamA', 1, 'attack', 2).teamB[2].hp < s.teamB[2].hp);
});
test('Pasif Lyra dan skill Nyx dapat mencapai belakang; basic Nyx tidak', () => {
  const s = initBattleState([hero('lyra'), hero('nyx')], generateCampaignEnemies(5));
  assert.ok(executeAction(s, 'teamA', 0, 'attack', 2).teamB[2].hp < s.teamB[2].hp);
  assert.throws(() => executeAction(s, 'teamA', 1, 'attack', 2), /Target/);
  s.energyA = 10; s.teamB[2].hp = 1;
  assert.equal(executeAction(s, 'teamA', 1, 'skill').teamB[2].alive, false);
});
test('Skill target tunggal mengikuti pilihan, skill Shin tetap menghormati baris depan', () => {
  const s = make(); s.energyA = 10;
  const next = executeAction(s, 'teamA', 1, 'skill', 1);
  assert.equal(next.teamB[0].hp, s.teamB[0].hp);
  assert.ok(next.teamB[1].hp < s.teamB[1].hp);
  for (let i = 0; i < 20; i++) {
    const hit = executeAction(s, 'teamA', 2, 'skill');
    assert.equal(hit.teamB[2].hp, s.teamB[2].hp);
    assert.equal(hit.teamB[3].hp, s.teamB[3].hp);
  }
});
test('Seluruh musuh hidup bertindak dan state sebelumnya tidak tertimpa', () => {
  const s = make(); s.actedA = [0, 1, 2, 3];
  const before = JSON.stringify(s);
  const next = executeAITurn(s);
  assert.equal(JSON.stringify(s), before);
  assert.equal(next.turn, 2); assert.deepEqual(next.actedA, []);
  for (const card of s.teamB) assert.ok(next.log.some(l => l.startsWith(card.name)));
  assert.ok(next.teamA.some((c, i) => c.hp < s.teamA[i].hp));
});
test('Aksi lama tanpa target masih kompatibel untuk duel', () => {
  const s = make();
  const next = executeAction(s, 'teamA', 0, 'attack');
  assert.ok(next.teamB.some((c, i) => c.hp < s.teamB[i].hp));
  assert.ok(executeAction(next, 'teamB', 0, 'attack').teamA.some((c, i) => c.hp < s.teamA[i].hp));
});
test('Pertarungan selesai dan target mati menolak aksi baru', () => {
  const s = make(); s.teamB[0].alive = false; s.teamB[0].hp = 0;
  assert.throws(() => executeAction(s, 'teamA', 1, 'attack', 0), /Target/);
  s.finished = true;
  assert.throws(() => executeAction(s, 'teamA', 0, 'defend'), /selesai/);
  assert.equal(executeAITurn(s), s);
});
test('Luka bakar dua putaran tidak habis setelah satu putaran', () => {
  const s = make(); s.teamA[0].debuffs = [{ type: 'burn', value: 0.05, turns: 2 }];
  let next = executeAITurn(s);
  assert.equal(next.teamA[0].debuffs.find(d => d.type === 'burn')?.turns, 1);
  next = executeAITurn(next);
  assert.equal(next.teamA[0].debuffs.filter(d => d.type === 'burn').length, 0);
  assert.equal(next.log.filter(l => l.startsWith('Rok terbakar!')).length, 2);
});
test('PvP: kedua pihak dibatasi giliran dan satu aksi per kartu', () => {
  let s = make(); s.activeTeam = 'A'; s.actedA = []; s.actedB = [];
  assert.throws(() => executeAction(s, 'teamB', 0, 'attack'), /giliran/);
  s = executeAction(s, 'teamA', 0, 'defend');
  s = endDuelTurn(s, 'A');
  assert.equal(s.teamA[0].defending, true);
  s = executeAction(s, 'teamB', 0, 'attack', 0);
  assert.throws(() => executeAction(s, 'teamB', 0, 'attack'), /sudah bertindak/);
  s = endDuelTurn(s, 'B');
  assert.equal(s.turn, 2); assert.equal(s.activeTeam, 'A');
  assert.equal(s.teamA[0].defending, false); assert.deepEqual(s.actedA, []);
});
test('PvP: kematian kedua tim karena burn menghasilkan seri', () => {
  const s = initBattleState([hero('drak')], [hero('drak')]);
  s.activeTeam = 'B'; s.actedA = []; s.actedB = [];
  for (const c of [...s.teamA, ...s.teamB]) { c.hp = 1; c.debuffs = [{ type: 'burn', value: 0.1, turns: 1 }]; }
  const next = endDuelTurn(s, 'B');
  assert.equal(next.finished, true); assert.equal(next.winner, null);
});
test('Energi maksimum tetap 10 dan input indeks pecahan ditolak', () => {
  const s = make(); s.energyA = 10;
  assert.equal(executeAction(s, 'teamA', 0, 'defend').energyA, 10);
  assert.throws(() => executeAction(s, 'teamA', 0.5, 'attack'), /Kartu/);
});
console.log(`${passed} kelompok uji logika lulus.`);
