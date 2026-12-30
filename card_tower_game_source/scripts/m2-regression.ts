import assert from 'node:assert/strict';
import Module from 'node:module';
import { AsyncLocalStorage } from 'node:async_hooks';
import { prisma } from '../lib/db';
import { seedM2Fixture } from './seed';
import { GACHA_COST, PACK_COST, PACK_SIZE } from '../lib/game-data';

// Invoke the production HTTP handlers with real database queries inside rollback-only
// transactions. Only authentication is substituted with the test actor's identity.
const original = (Module as any)._load;
const context = new AsyncLocalStorage<{ userId: string | null; tx: any }>();
let savepoint = 0;
const adapter = new Proxy({}, { get(_target, key) {
  const tx = context.getStore()!.tx;
  if (key !== '$transaction') return tx[key];
  return async (fn: (tx: any) => Promise<any>) => {
    const name = `m2_${++savepoint}`;
    await tx.$executeRawUnsafe(`SAVEPOINT ${name}`);
    try { const result = await fn(tx); await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${name}`); return result; }
    catch (error) { await tx.$executeRawUnsafe(`ROLLBACK TO SAVEPOINT ${name}`); await tx.$executeRawUnsafe(`RELEASE SAVEPOINT ${name}`); throw error; }
  };
} });
(Module as any)._load = function(id: string, ...args: any[]) {
  if (id === '@/auth') return { auth: async () => context.getStore()?.userId ? { user: { id: context.getStore()!.userId } } : null };
  if (id === '@/lib/db') return { prisma: adapter };
  return original.call(this, id, ...args);
};
const endpoints = ['campaign', 'duel', 'synthesis', 'team', 'gacha', 'merchant'];
const routes = Object.fromEntries(endpoints.map(name => [name, require(`../app/api/game/${name}/route`)]));
let checks = 0;
async function call(tx: any, userId: string | null, route: string, body: any, status = 200) {
  return context.run({ tx, userId }, async () => {
    const res = await routes[route].POST(new Request(`http://localhost/api/game/${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const data = await res.json();
    assert.equal(res.status, status, `${route}/${body?.action ?? 'POST'}: ${JSON.stringify(data)}`); checks++;
    return data;
  });
}
const rollback = new Error('ROLLBACK_ONLY');
const fixtureIds: string[] = [];
async function group(name: string, test: (tx: any, f: Awaited<ReturnType<typeof seedM2Fixture>>) => Promise<void>) {
  try {
    await prisma.$transaction(async tx => {
      const f = await seedM2Fixture(tx); fixtureIds.push(...f.users.map(u => u.id));
      await test(tx, f);
      throw rollback;
    }, { timeout: 25000 });
  } catch (error) { if (error !== rollback) throw error; }
  console.log(`LULUS: ${name}`);
}
async function main() {
  await group('Campaign: otorisasi, kemenangan nyata, status tersimpan, target, energi, aksi ulang, dan klaim satu kali', async (tx, f) => {
    const a = f.users[0].id;
    for (const name of endpoints) await call(tx, null, name, {}, 401);
    await call(tx, a, 'campaign', { action: 'claimReward' }, 409);
    let s = await call(tx, a, 'campaign', { action: 'start' });
    const ref = () => ({ battleId: s.battleId, revision: s.revision });
    const before = await tx.user.findUniqueOrThrow({ where: { id: a } });
    await call(tx, a, 'campaign', { action: 'claimReward', ...ref(), battleState: { finished: true, winner: 'A' } }, 400);
    await call(tx, a, 'campaign', { action: 'playerAction', ...ref(), cardIndex: 0, actionType: 'skill' }, 400);
    await call(tx, a, 'campaign', { action: 'playerAction', ...ref(), cardIndex: 0, actionType: 'attack', targetIndex: 9 }, 400);
    await call(tx, a, 'team', { cardIds: f.cards[0].slice(0, 4).map(c => c.id) }, 400);
    await call(tx, a, 'synthesis', { mainCardId: f.cards[0][0].id, sacrificeCardIds: [f.cards[0][4].id] }, 400);
    const stale = ref();
    s = await call(tx, a, 'campaign', { action: 'playerAction', ...ref(), cardIndex: 0, actionType: 'attack', targetIndex: 1, battleState: { finished: true } });
    assert.equal(s.battleState.teamB[0].hp, s.battleState.teamB[0].maxHp);
    assert.ok(s.battleState.teamB[1].hp < s.battleState.teamB[1].maxHp);
    await call(tx, a, 'campaign', { action: 'endPlayerTurn', ...stale }, 409);
    await call(tx, a, 'campaign', { action: 'playerAction', ...ref(), cardIndex: 0, actionType: 'attack' }, 400);
    assert.deepEqual(await call(tx, a, 'campaign', { action: 'status' }), s);
    assert.deepEqual(await call(tx, a, 'campaign', { action: 'start' }), s);
    for (let round = 0; round < 15 && !s.battleState.finished; round++) {
      for (let i = 0; i < 4 && !s.battleState.finished; i++) {
        if (!s.battleState.teamA[i].alive || s.battleState.actedA.includes(i)) continue;
        s = await call(tx, a, 'campaign', { action: 'playerAction', ...ref(), cardIndex: i, actionType: 'attack' });
      }
      if (!s.battleState.finished) s = await call(tx, a, 'campaign', { action: 'endPlayerTurn', ...ref() });
    }
    assert.equal(s.battleState.winner, 'A');
    const claim = { action: 'claimReward', ...ref() };
    s = await call(tx, a, 'campaign', claim);
    const wallet = await tx.user.findUniqueOrThrow({ where: { id: a } });
    assert.equal(wallet.coins, before.coins + s.reward.coins);
    assert.equal(wallet.campaignFloor, before.campaignFloor + 1);
    assert.deepEqual(await call(tx, a, 'campaign', claim), s);
    assert.equal((await tx.user.findUniqueOrThrow({ where: { id: a } })).coins, wallet.coins);
    s = await call(tx, a, 'campaign', { action: 'start' });
    await call(tx, a, 'campaign', { action: 'abandon', ...ref() });
    await call(tx, a, 'campaign', { action: 'claimReward', ...ref(), revision: s.revision + 1 }, 400);
  });
  await group('Duel: tawaran kedua pihak, giliran PvP, penguncian, pembatalan, dan penyelesaian hadiah sekali', async (tx, f) => {
    const [a, b, outsider] = f.users.map(u => u.id);
    const offerA = { action: 'create', type: 'professional', stakeCoins: 100, stakeCardIds: [f.cards[0][4].id] };
    for (const stakeCoins of [-1, 1.5, 2001]) await call(tx, a, 'duel', { ...offerA, stakeCoins }, 400);
    await call(tx, a, 'duel', { ...offerA, stakeCardIds: [f.cards[1][4].id] }, 400);
    await call(tx, a, 'duel', { ...offerA, stakeCardIds: [f.cards[0][0].id] }, 400);
    assert.equal(await tx.duel.count({ where: { challengerId: a } }), 0);
    let d = await call(tx, a, 'duel', offerA);
    const duelId = d.duelId;
    assert.equal((await tx.ownedCard.findUniqueOrThrow({ where: { id: f.cards[0][0].id } })).locked, true);
    await call(tx, a, 'campaign', { action: 'start' }, 400);
    await call(tx, a, 'synthesis', { mainCardId: f.cards[0][0].id, sacrificeCardIds: [f.cards[0][6].id] }, 400);
    await call(tx, a, 'team', { cardIds: f.cards[0].slice(0, 4).map(c => c.id) }, 400);
    await call(tx, a, 'duel', { action: 'accept', duelId }, 400);
    await call(tx, outsider, 'duel', { action: 'accept', duelId, stakeCoins: 50 }, 400);
    await call(tx, outsider, 'duel', { action: 'endTurn', duelId }, 403);
    await call(tx, outsider, 'duel', { action: 'status', duelId }, 403);
    await call(tx, b, 'duel', { action: 'accept', duelId }, 400);
    d = await call(tx, b, 'duel', { action: 'accept', duelId, stakeCoins: 50, stakeCardIds: [f.cards[1][4].id] });
    assert.equal(d.status, 'confirming'); assert.equal(d.side, 'B');
    await call(tx, b, 'duel', { action: 'confirm', duelId }, 409);
    d = await call(tx, a, 'duel', { action: 'confirm', duelId });
    const ref = () => ({ duelId, revision: d.revision });
    await call(tx, b, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'attack' }, 400);
    await call(tx, a, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'skill' }, 400);
    await call(tx, a, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'attack', targetIndex: 2 }, 400);
    d = await call(tx, a, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'defend' });
    await call(tx, a, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'attack' }, 400);
    const stale = ref();
    d = await call(tx, a, 'duel', { action: 'endTurn', ...ref() });
    await call(tx, a, 'duel', { action: 'endTurn', ...stale }, 409);
    const hp = d.battleState.teamA[0].hp;
    d = await call(tx, b, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'attack', targetIndex: 0 });
    assert.equal(d.battleState.teamA[0].hp, hp - Math.round(d.battleState.teamB[0].atk / 2));
    await call(tx, b, 'duel', { action: 'turn', ...ref(), cardIndex: 0, actionType: 'attack' }, 400);
    d = await call(tx, b, 'duel', { action: 'endTurn', ...ref() });
    assert.equal(d.battleState.activeTeam, 'A'); assert.equal(d.battleState.teamA[0].defending, false);
    d = await call(tx, b, 'duel', { action: 'surrender', ...ref() });
    assert.equal(d.status, 'finished'); assert.equal(d.battleState.winner, 'A');
    assert.equal((await tx.user.findUniqueOrThrow({ where: { id: a } })).coins, 1050);
    assert.equal((await tx.user.findUniqueOrThrow({ where: { id: b } })).coins, 950);
    assert.equal((await tx.ownedCard.findUniqueOrThrow({ where: { id: f.cards[1][4].id } })).ownerId, a);
    await call(tx, b, 'duel', { action: 'surrender', ...ref() }, 409);
    assert.equal(await tx.ownedCard.count({ where: { ownerId: { in: [a, b] }, locked: true } }), 0);
    const pending = await call(tx, a, 'duel', offerA);
    await call(tx, a, 'duel', { action: 'cancel', duelId: pending.duelId });
    await call(tx, a, 'duel', { action: 'cancel', duelId: pending.duelId }, 409);
    assert.equal((await tx.user.findUniqueOrThrow({ where: { id: a } })).coins, 1050);
    await tx.ownedCard.update({ where: { id: f.cards[0][0].id }, data: { bonusAtk: 10000 } });
    const friendly = await call(tx, a, 'duel', { action: 'create', type: 'friendly' });
    let match = await call(tx, b, 'duel', { action: 'accept', duelId: friendly.duelId });
    assert.deepEqual(match.battleState.teamA.map((c: any) => c.id), f.cards[0].slice(0, 4).map(c => c.id));
    for (let i = 0; i < 4 && !match.battleState.finished; i++) {
      match = await call(tx, a, 'duel', { action: 'turn', duelId: friendly.duelId, revision: match.revision, cardIndex: 0, actionType: 'attack' });
      if (!match.battleState.finished) {
        match = await call(tx, a, 'duel', { action: 'endTurn', duelId: friendly.duelId, revision: match.revision });
        match = await call(tx, b, 'duel', { action: 'endTurn', duelId: friendly.duelId, revision: match.revision });
      }
    }
    assert.equal(match.status, 'finished');
    assert.equal(await tx.ownedCard.count({ where: { ownerId: { in: [a, b] }, locked: true } }), 0);
  });
  await group('Sintesis dan resource: korban sekali, riwayat/kuota tetap, tim valid, pembelian atomik', async (tx, f) => {
    const a = f.users[0].id;
    const main = f.cards[0][0].id; const victim = f.cards[0][5].id;
    const tpl = await tx.characterTemplate.findUniqueOrThrow({ where: { id: 'nyx' } });
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [f.cards[0][1].id] }, 400);
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [victim, victim] }, 400);
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [f.cards[1][5].id] }, 400);
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [main] }, 400);
    const s = await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [victim] });
    assert.equal(s.newLevel, s.previousLevel + 1);
    assert.equal((await tx.ownedCard.findUniqueOrThrow({ where: { id: victim } })).ownerId, null);
    assert.equal(await tx.ownerHistory.count({ where: { cardId: victim } }), 1);
    assert.equal((await tx.characterTemplate.findUniqueOrThrow({ where: { id: 'nyx' } })).mintedCount, tpl.mintedCount);
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: [victim] }, 400);
    await call(tx, a, 'team', { cardIds: [main, main] }, 400);
    await call(tx, a, 'team', { cardIds: [victim] }, 400);
    await call(tx, a, 'team', { cardIds: [f.cards[1][0].id] }, 400);
    await call(tx, a, 'team', { cardIds: f.cards[0].slice(0, 4).reverse().map(c => c.id) });
    const remaining = f.cards[0].filter(c => c.id !== victim).map(c => c.id);
    await call(tx, a, 'synthesis', { mainCardId: main, sacrificeCardIds: remaining.filter(id => id !== main).slice(-4) }, 400);
    const beforeCards = await tx.ownedCard.count({ where: { ownerId: a } });
    const gacha = await call(tx, a, 'gacha', { type: 'pack' });
    assert.equal(gacha.results.length, PACK_SIZE);
    assert.equal(await tx.ownedCard.count({ where: { ownerId: a } }), beforeCards + PACK_SIZE);
    assert.equal((await tx.user.findUniqueOrThrow({ where: { id: a } })).coins, 1000 - PACK_COST);
    await tx.user.update({ where: { id: a }, data: { coins: GACHA_COST - 1 } });
    await call(tx, a, 'gacha', { type: 'single' }, 400);
    await tx.user.update({ where: { id: a }, data: { coins: 100 } });
    const dust = (await tx.user.findUniqueOrThrow({ where: { id: a } })).dust;
    await call(tx, a, 'merchant', { itemId: 'dust_small' });
    await call(tx, a, 'merchant', { itemId: 'dust_small' }, 400);
    const wallet = await tx.user.findUniqueOrThrow({ where: { id: a } });
    assert.equal(wallet.coins, 0); assert.equal(wallet.dust, dust + 50);
  });
  assert.equal(await prisma.user.count({ where: { id: { in: fixtureIds } } }), 0);
  assert.equal(await prisma.ownedCard.count({ where: { ownerId: { in: fixtureIds } } }), 0);
  console.log(`${checks} pemeriksaan respons handler lulus; seluruh fixture dibatalkan, tidak ada akun/kartu uji tersimpan.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { (Module as any)._load = original; await prisma.$disconnect(); });
