import assert from 'node:assert/strict';
import Module from 'node:module';
import { initBattleState, executeAITurn } from '../lib/battle-engine';
const original = (Module as any)._load;
let mutations = 0;
const fake = {
  user: { findUnique: async () => ({ id: 'viewer', campaignFloor: 1 }), update: async () => { mutations++; } },
  duel: { findUnique: async () => ({ id: 'duel', status: 'active', challengerId: 'other-a', opponentId: 'other-b', turnData: JSON.stringify(initBattleState([{ id: 'a' }], [{ id: 'b' }])) }), update: async () => { mutations++; } },
};
(Module as any)._load = function(id: string, ...args: any[]) {
  if (id === '@/auth') return { auth: async () => ({ user: { id: 'viewer' } }) };
  if (id === '@/lib/db') return { prisma: fake };
  return original.call(this, id, ...args);
};
async function main() {
  const campaign = require('../app/api/game/campaign/route');
  let r = await campaign.POST(new Request('http://localhost/api/game/campaign', { method: 'POST', body: JSON.stringify({ action: 'claimReward' }) }));
  assert.equal(r.status, 200); assert.equal(mutations, 1);
  console.log('TERBUKTI sebelum perbaikan: handler memberi hadiah tanpa catatan kemenangan (penyimpanan simulasi, tanpa perubahan data nyata).');
  const duel = require('../app/api/game/duel/route');
  r = await duel.POST(new Request('http://localhost/api/game/duel', { method: 'POST', body: JSON.stringify({ action: 'endTurn', duelId: 'duel' }) }));
  assert.equal(r.status, 200); assert.equal(mutations, 2);
  console.log('TERBUKTI sebelum perbaikan: bukan peserta dapat mengakhiri giliran duel (penyimpanan simulasi).');
  const s = initBattleState([{ id: 'a' }], [{ id: 'b', baseAtk: 0 }]);
  s.teamA[0].debuffs = [{ type: 'burn', value: 0.05, turns: 2 }];
  assert.equal(executeAITurn(s).teamA[0].debuffs.length, 0);
  console.log('TERBUKTI sebelum perbaikan: luka bakar dua giliran habis setelah satu putaran.');
}
main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { (Module as any)._load = original; });
