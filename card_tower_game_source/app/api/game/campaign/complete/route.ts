import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { applyXp } from '@/lib/game-data';
import { prisma } from '@/lib/db';
import { getCampaignStage, isStageUnlocked, parseCampaignSave } from '@/lib/hex-campaign';
import { gameError, GameError, transactionOptions } from '@/lib/game-guards';
import type { HexBattleState } from '@/lib/hex-battle';

export const dynamic = 'force-dynamic';

function validWin(stageId: string, battle: HexBattleState): boolean {
  if (!battle || !Array.isArray(battle.units) || !battle.crystals?.B || !battle.objective ||
      battle.stage !== 'finished' || battle.winner !== 'A' || battle.draw) return false;
  const stage = getCampaignStage(stageId);
  if (!stage || battle.objective.type !== stage.objective) return false;
  if (stage.objective === 'crystal') return battle.crystals.B.hp === 0;
  if (stage.objective === 'eliminate') return battle.units.filter(unit => unit.team === 'B').every(unit => !unit.alive);
  if (stage.objective === 'boss') {
    return battle.units.some(unit => unit.team === 'B' && unit.objectiveTarget && !unit.alive);
  }
  const target = battle.units.find(unit => unit.id === 'a1' && unit.team === 'A');
  return Boolean(target?.alive && target.cell.q === stage.escortTargetHex?.q && target.cell.r === stage.escortTargetHex?.r);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const stageId = typeof body?.stageId === 'string' ? body.stageId : '';
    const cardIds: unknown = body?.cardIds;
    const battle = body?.battle as HexBattleState | undefined;
    const stage = getCampaignStage(stageId);
    if (!stage) throw new GameError('Stage Campaign tidak ditemukan.');
    if (!Array.isArray(cardIds) || cardIds.length !== stage.partySize ||
        cardIds.some(id => typeof id !== 'string') || new Set(cardIds).size !== cardIds.length) {
      throw new GameError(`Pilih tepat ${stage.partySize} hero unik untuk misi ini.`);
    }
    if (!battle || !validWin(stageId, battle)) throw new GameError('Hasil pertarungan tidak memenuhi objektif stage.');
    const deployed = battle.units.filter(unit => unit.team === 'A');
    if (deployed.length !== stage.partySize ||
        deployed.some(unit => typeof unit.heroId !== 'string' || !cardIds.includes(unit.heroId)) ||
        new Set(deployed.map(unit => unit.heroId)).size !== stage.partySize) {
      throw new GameError('Party hasil pertarungan tidak sesuai dengan hero yang dikirim.');
    }
    const rounds = Number(battle.round);
    if (!Number.isInteger(rounds) || rounds < 1 || rounds > stage.maxRounds) {
      throw new GameError('Data ronde pertarungan tidak valid.');
    }

    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: session.user.id },
        select: { campaignFloor: true, campaignBattle: true },
      });
      const progress = parseCampaignSave(user.campaignBattle);
      if (!isStageUnlocked(stage, progress)) throw new GameError('Stage belum terbuka.');

      const cards = await tx.ownedCard.findMany({
        where: { id: { in: cardIds as string[] }, ownerId: session.user.id },
      });
      if (cards.length !== stage.partySize) throw new GameError('Semua hero misi harus dimiliki akun ini.');

      const previous = progress.clears[stage.id];
      const isFirstClear = !previous;
      const coins = isFirstClear ? stage.rewards.coins : Math.max(1, Math.floor(stage.rewards.coins / 2));
      const nextProgress = {
        clears: {
          ...progress.clears,
          [stage.id]: {
            clearCount: (previous?.clearCount ?? 0) + 1,
            bestRounds: previous ? Math.min(previous.bestRounds, rounds) : rounds,
            firstClearedAt: previous?.firstClearedAt ?? new Date().toISOString(),
          },
        },
      };
      const campaignFloor = stage.isBoss ? Math.max(user.campaignFloor, stage.floor + 1) : user.campaignFloor;

      await tx.user.update({
        where: { id: session.user.id },
        data: {
          campaignBattle: JSON.stringify(nextProgress),
          campaignFloor,
          coins: { increment: coins },
          gems: { increment: isFirstClear ? stage.rewards.firstClearGems : 0 },
        },
      });
      for (const card of cards) {
        const outcome = applyXp(card.star, card.level, card.xp, stage.rewards.xp);
        await tx.ownedCard.update({
          where: { id: card.id },
          data: { level: outcome.level, xp: outcome.xp },
        });
      }

      return {
        firstClear: isFirstClear,
        coins,
        gems: isFirstClear ? stage.rewards.firstClearGems : 0,
        xpPerHero: stage.rewards.xp,
        campaignFloor,
      };
    }, transactionOptions);

    return NextResponse.json({ success: true, rewards: result });
  } catch (error) {
    return gameError(error, 'campaign.complete.failed');
  }
}
