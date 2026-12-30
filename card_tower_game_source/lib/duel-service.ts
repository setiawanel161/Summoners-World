import { Prisma } from '@prisma/client';
import { battleCards, cardIds, GameError, getTeam, requireNoCampaign } from './game-guards';
import { initBattleState, executeAction, endDuelTurn, type BattleState } from './battle-engine';

type Tx = Prisma.TransactionClient;
const openStatuses = ['pending', 'confirming', 'active'];
export const duelInclude = { challenger: { select: { name: true } }, opponent: { select: { name: true } }, stakes: { include: { card: { select: { template: { select: { name: true, tier: true } } } } } } };

async function reserve(tx: Tx, userId: string, rawTeam: string, type: string, body: any, duelId: string) {
  const cards = await getTeam(tx, userId, rawTeam);
  const ids = cardIds(body.stakeCardIds ?? []);
  const coins = body.stakeCoins ?? 0;
  if (!Number.isSafeInteger(coins) || coins < 0 || coins > 2000000000) throw new GameError('Taruhan koin tidak valid.');
  if (type === 'friendly' && (ids.length || coins)) throw new GameError('Duel friendly tidak memakai taruhan.');
  if (type === 'professional' && !ids.length && !coins) throw new GameError('Pilih taruhan kartu atau koin.');
  const teamIds = cards.map(c => c.id);
  if (ids.some(id => teamIds.includes(id))) throw new GameError('Kartu tim tidak dapat dijadikan taruhan. Pilih kartu cadangan.');
  const stakes = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId: userId, locked: false } });
  if (stakes.length !== ids.length) throw new GameError('Kartu taruhan bukan milikmu atau sedang terkunci.');
  // Reserve enough uncommitted cards to preserve a playable collection if these stakes are lost.
  if (ids.length && await tx.ownedCard.count({ where: { ownerId: userId, locked: false } }) - ids.length < 4) throw new GameError('Harus tersisa minimal 4 kartu selain taruhan.');
  if (coins) {
    const debit = await tx.user.updateMany({ where: { id: userId, coins: { gte: coins } }, data: { coins: { decrement: coins } } });
    if (!debit.count) throw new GameError('Koin tidak cukup.');
    await tx.duelStake.create({ data: { duelId, userId, coins } });
  }
  for (const id of ids) await tx.duelStake.create({ data: { duelId, userId, cardId: id } });
  const locked = await tx.ownedCard.updateMany({ where: { id: { in: [...teamIds, ...ids] }, ownerId: userId, locked: false }, data: { locked: true } });
  if (locked.count !== teamIds.length + ids.length) throw new GameError('Kartu sudah dipakai oleh aksi lain.', 409);
  return cards;
}

async function requireAvailable(tx: Tx, userId: string) {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  requireNoCampaign(user.campaignBattle);
  const existing = await tx.duel.findFirst({ where: { OR: [{ challengerId: userId }, { opponentId: userId }], status: { in: openStatuses } } });
  if (existing) throw new GameError('Selesaikan atau batalkan duel yang masih terbuka terlebih dahulu.');
  return user;
}

async function settle(tx: Tx, duel: Prisma.DuelGetPayload<{ include: { stakes: true } }>, winnerId: string | null) {
  for (const stake of duel.stakes) {
    const recipient = winnerId ?? stake.userId;
    if (stake.cardId) {
      const moved = await tx.ownedCard.updateMany({ where: { id: stake.cardId, ownerId: stake.userId, locked: true }, data: { ownerId: recipient, locked: false } });
      if (moved.count !== 1) throw new GameError('Kartu taruhan tidak konsisten. Penyelesaian dibatalkan.', 409);
      if (recipient !== stake.userId) await tx.ownerHistory.create({ data: { cardId: stake.cardId, userId: recipient, action: `menang_duel_${duel.id}` } });
    }
    if (stake.coins) await tx.user.update({ where: { id: recipient }, data: { coins: { increment: stake.coins } } });
  }
  for (const [ownerId, raw] of [[duel.challengerId, duel.challengerTeam], [duel.opponentId, duel.opponentTeam]]) {
    if (!ownerId) continue;
    await tx.ownedCard.updateMany({ where: { id: { in: cardIds(JSON.parse(raw ?? '[]')) }, ownerId }, data: { locked: false } });
    // Old duels could stake active-team cards: remove any transferred cards from their former team's slots.
    const user = await tx.user.findUniqueOrThrow({ where: { id: ownerId } });
    const slots = cardIds(JSON.parse(user.teamSlots));
    const owned = await tx.ownedCard.findMany({ where: { id: { in: slots }, ownerId }, select: { id: true } });
    const retained = slots.filter(id => owned.some(c => c.id === id));
    if (retained.length !== slots.length) await tx.user.update({ where: { id: ownerId }, data: { teamSlots: JSON.stringify(retained) } });
  }
}

export async function duelRequest(tx: Tx, userId: string, body: any) {
  const { action } = body;
  if (action === 'list' || action === 'myDuels') {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    return tx.duel.findMany({
      where: action === 'list' ? { status: 'pending', continent: user.continent, challengerId: { not: userId } } : { OR: [{ challengerId: userId }, { opponentId: userId }], status: { in: openStatuses } },
      include: duelInclude, orderBy: { createdAt: 'desc' }, take: 20,
    });
  }
  if (action === 'create') {
    if (!['friendly', 'professional'].includes(body.type)) throw new GameError('Jenis duel tidak valid.');
    const user = await requireAvailable(tx, userId);
    const duel = await tx.duel.create({ data: { challengerId: userId, type: body.type, continent: user.continent, challengerTeam: user.teamSlots } });
    await reserve(tx, userId, user.teamSlots, body.type, body, duel.id);
    return { duelId: duel.id };
  }
  if (typeof body.duelId !== 'string') throw new GameError('Duel tidak valid.');
  const duel = await tx.duel.findUnique({ where: { id: body.duelId }, include: { stakes: true } });
  if (!duel) throw new GameError('Duel tidak ditemukan.', 404);
  const participant = duel.challengerId === userId || duel.opponentId === userId;
  if (action === 'accept') {
    if (duel.challengerId === userId) throw new GameError('Tidak bisa menerima duel sendiri.');
    if (duel.status !== 'pending') throw new GameError('Duel sudah tidak tersedia.', 409);
    const user = await requireAvailable(tx, userId);
    if (user.continent !== duel.continent) throw new GameError('Duel hanya tersedia dalam benua yang sama.');
    const challenger = await tx.user.findUniqueOrThrow({ where: { id: duel.challengerId } });
    requireNoCampaign(challenger.campaignBattle);
    const teamA = await getTeam(tx, duel.challengerId, duel.challengerTeam, true);
    // Also reserves teams of older pending duels that only reserved stakes.
    await tx.ownedCard.updateMany({ where: { id: { in: teamA.map(c => c.id) }, ownerId: duel.challengerId }, data: { locked: true } });
    const teamB = await reserve(tx, userId, user.teamSlots, duel.type, body, duel.id);
    const state = initBattleState(battleCards(teamA), battleCards(teamB));
    state.activeTeam = 'A'; state.actedA = []; state.actedB = [];
    await tx.duel.update({ where: { id: duel.id }, data: { opponentId: userId, opponentTeam: user.teamSlots, status: duel.type === 'professional' ? 'confirming' : 'active', turnData: JSON.stringify(state), currentTurn: { increment: 1 } } });
  } else {
    if (!participant) throw new GameError('Bukan peserta duel.', 403);
    if (action === 'status') return view(tx, duel.id, userId);
    if (action === 'cancel') {
      if (!['pending', 'confirming'].includes(duel.status)) throw new GameError('Duel sudah dimulai atau selesai.', 409);
      await settle(tx, duel, null);
      await tx.duel.update({ where: { id: duel.id }, data: { status: 'cancelled', currentTurn: { increment: 1 } } });
      return { success: true };
    }
    if (action === 'confirm') {
      if (duel.challengerId !== userId || duel.status !== 'confirming') throw new GameError('Konfirmasi tidak tersedia.', 409);
      await tx.duel.update({ where: { id: duel.id }, data: { status: 'active', currentTurn: { increment: 1 } } });
    } else {
      if (!['turn', 'endTurn', 'surrender'].includes(action)) throw new GameError('Aksi tidak dikenal.');
      if (duel.status !== 'active') throw new GameError('Duel tidak aktif.', 409);
      if (body.revision !== duel.currentTurn) throw new GameError('Status duel berubah. Muat ulang status.', 409);
      const side = duel.challengerId === userId ? 'A' : 'B';
      let state: BattleState = JSON.parse(duel.turnData);
      if (!state.activeTeam) { state.activeTeam = 'A'; state.actedA = []; state.actedB = []; }
      if (action === 'turn') state = executeAction(state, side === 'A' ? 'teamA' : 'teamB', body.cardIndex, body.actionType, body.targetIndex);
      else if (action === 'endTurn') state = endDuelTurn(state, side);
      else { state.finished = true; state.winner = side === 'A' ? 'B' : 'A'; state.log.push(`Tim ${side} menyerah.`); }
      const winnerId = state.winner === 'A' ? duel.challengerId : state.winner === 'B' ? duel.opponentId : null;
      if (state.finished) await settle(tx, duel, winnerId);
      await tx.duel.update({ where: { id: duel.id }, data: { turnData: JSON.stringify(state), status: state.finished ? 'finished' : 'active', winnerId, currentTurn: { increment: 1 } } });
    }
  }
  return view(tx, duel.id, userId);
}

async function view(tx: Tx, id: string, userId: string) {
  const duel = await tx.duel.findUniqueOrThrow({ where: { id }, include: duelInclude });
  return { duelId: id, challengerId: duel.challengerId, status: duel.status, side: duel.challengerId === userId ? 'A' : 'B', revision: duel.currentTurn, battleState: JSON.parse(duel.turnData), stakes: duel.stakes, challenger: duel.challenger, opponent: duel.opponent };
}
