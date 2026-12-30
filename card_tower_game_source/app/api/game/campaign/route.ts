export const dynamic = 'force-dynamic';
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { initBattleState, executeAction, executeAITurn, generateCampaignEnemies, getFloorReward } from '@/lib/battle-engine';
import { GameError, campaignRecord, transactionOptions, getTeam, battleCards, gameError } from '@/lib/game-guards';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object') throw new GameError('Data tidak valid.');
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
      let battle = campaignRecord(user.campaignBattle);
      const response = () => battle ? { battleId: battle.id, revision: battle.revision, floor: battle.floor, battleState: battle.state, reward: battle.claimed ? battle.reward : null } : { battleState: null };
      if (body.action === 'status') return response();
      if (body.action === 'start') {
        if (battle && (!battle.state.finished || (battle.state.winner === 'A' && !battle.claimed))) return response();
        const cards = await getTeam(tx, user.id, user.teamSlots);
        const state = initBattleState(battleCards(cards), generateCampaignEnemies(user.campaignFloor));
        state.actedA = [];
        battle = { id: randomUUID(), revision: 0, floor: user.campaignFloor, state };
      } else {
        if (!battle || body.battleId !== battle.id) throw new GameError('Pertarungan tidak ditemukan. Muat ulang status.', 409);
        // A repeated claim returns its receipt, without crediting the wallet again.
        if (body.action === 'claimReward' && battle.claimed) return response();
        if (!Number.isInteger(body.revision) || body.revision !== battle.revision) throw new GameError('Status pertarungan berubah. Muat ulang status.', 409);
        if (body.action === 'playerAction') {
          battle.state = executeAction(battle.state, 'teamA', body.cardIndex, body.actionType, body.targetIndex);
        } else if (body.action === 'endPlayerTurn') {
          if (battle.state.finished) throw new GameError('Pertarungan sudah selesai.');
          battle.state = executeAITurn(battle.state);
        } else if (body.action === 'abandon') {
          if (!battle.state.finished) {
            battle.state.finished = true; battle.state.winner = 'B';
            battle.state.log.push('Kamu meninggalkan pertarungan.');
          }
        } else if (body.action === 'claimReward') {
          if (!battle.state.finished || battle.state.winner !== 'A' || battle.floor !== user.campaignFloor) throw new GameError('Hadiah hanya tersedia setelah memenangkan lantai ini.');
          const reward = getFloorReward(battle.floor);
          await tx.user.update({ where: { id: user.id }, data: { coins: { increment: reward.coins }, dust: { increment: reward.dust }, gems: { increment: reward.gems }, campaignFloor: { increment: 1 } } });
          battle.claimed = true; battle.reward = reward;
        } else throw new GameError('Aksi tidak dikenal.');
        battle.revision++;
      }
      await tx.user.update({ where: { id: user.id }, data: { campaignBattle: JSON.stringify(battle) } });
      return response();
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'campaign.failed'); }
}
