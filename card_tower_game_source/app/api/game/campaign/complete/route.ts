import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { applyXp } from '@/lib/game-data';
import { prisma } from '@/lib/db';
import {
  CAMPAIGN_MAX_ACTIONS,
  getCampaignStage,
  isStageUnlocked,
  parseCampaignSave,
  replayCampaignBattle,
} from '@/lib/hex-campaign';
import { gameError, GameError, transactionOptions } from '@/lib/game-guards';
import { heroToHexSpec } from '@/lib/hex-heroes';
import type { HexAction, HexCell } from '@/lib/hex-battle';

export const dynamic = 'force-dynamic';

function parseFormation(raw: unknown, size: number): HexCell[] {
  if (!Array.isArray(raw) || raw.length !== size) throw new GameError('Formasi deployment tidak valid.');
  return raw.map(cell => {
    const q = Number(cell?.q);
    const r = Number(cell?.r);
    if (!Number.isInteger(q) || !Number.isInteger(r)) throw new GameError('Formasi deployment tidak valid.');
    return { q, r };
  });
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
    const actions: unknown = body?.actions;
    const stage = getCampaignStage(stageId);
    if (!stage) throw new GameError('Stage Campaign tidak ditemukan.');
    if (!Array.isArray(cardIds) || cardIds.length !== stage.partySize ||
        cardIds.some(id => typeof id !== 'string') || new Set(cardIds).size !== cardIds.length) {
      throw new GameError(`Pilih tepat ${stage.partySize} hero unik untuk misi ini.`);
    }
    const formation = parseFormation(body?.formation, stage.partySize);
    if (!Array.isArray(actions) || actions.length < 1 || actions.length > CAMPAIGN_MAX_ACTIONS) {
      throw new GameError('Rekaman pertarungan tidak valid.');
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

      // The engine is deterministic, so replaying the recorded actions with server-side stats proves the win.
      const party = (cardIds as string[]).map(id => heroToHexSpec(cards.find(card => card.id === id)!));
      let battle;
      try {
        battle = replayCampaignBattle(stage, party, formation, actions as HexAction[]);
      } catch {
        throw new GameError('Rekaman pertarungan tidak dapat diverifikasi.');
      }
      if (battle.stage !== 'finished' || battle.winner !== 'A' || battle.draw) {
        throw new GameError('Hasil pertarungan tidak memenuhi objektif stage.');
      }
      const rounds = battle.round;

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
