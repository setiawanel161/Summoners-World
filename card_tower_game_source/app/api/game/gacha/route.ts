export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GACHA_COST, PACK_COST, PACK_SIZE, TIER_GACHA_RATES, CHARACTER_TEMPLATES } from '@/lib/game-data';

function rollTier(): string {
  const r = Math.random();
  let cum = 0;
  for (const [tier, rate] of Object.entries(TIER_GACHA_RATES)) {
    cum += rate;
    if (r < cum) return tier;
  }
  return 'R';
}

async function rollOneCard(tx: Prisma.TransactionClient, userId: string): Promise<{ cardId: string; templateId: string; tier: string; serial: number | null; name: string } | { error: string }> {
  const tier = rollTier();
  const candidates = CHARACTER_TEMPLATES.filter(t => t.tier === tier);
  if (candidates.length === 0) return { error: 'Tidak ada kartu tersedia' };
  const template = candidates[Math.floor(Math.random() * candidates.length)];

  // Check quota for limited cards
  if (template.globalQuota > 0) {
    // Called inside the same serializable transaction as the payment and entire pack.
    const result = await (async () => {
      const tpl = await tx.characterTemplate.findUnique({ where: { id: template.id } });
      if (!tpl || tpl.mintedCount >= tpl.globalQuota) return null;
      await tx.characterTemplate.update({
        where: { id: template.id },
        data: { mintedCount: { increment: 1 } },
      });
      const serial = tpl.mintedCount + 1;
      const card = await tx.ownedCard.create({
        data: {
          templateId: template.id,
          ownerId: userId,
          serialNumber: serial,
        },
      });
      await tx.ownerHistory.create({
        data: {
          cardId: card.id,
          userId: userId,
          action: 'gacha',
        },
      });
      return { cardId: card.id, serial };
    })();
    if (!result) {
      // Quota full, reroll with unlimited tier
      const unlimitedCandidates = CHARACTER_TEMPLATES.filter(t => t.globalQuota === -1);
      const fallback = unlimitedCandidates[Math.floor(Math.random() * unlimitedCandidates.length)];
      const card = await tx.ownedCard.create({
        data: { templateId: fallback.id, ownerId: userId },
      });
      await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: 'gacha' } });
      return { cardId: card.id, templateId: fallback.id, tier: fallback.tier, serial: null, name: fallback.name };
    }
    return { cardId: result.cardId, templateId: template.id, tier: template.tier, serial: result.serial, name: template.name };
  } else {
    // Unlimited
    const card = await tx.ownedCard.create({
      data: { templateId: template.id, ownerId: userId },
    });
    await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: 'gacha' } });
    return { cardId: card.id, templateId: template.id, tier: template.tier, serial: null, name: template.name };
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { type } = (await request.json()) ?? {};
    if (!['single', 'pack'].includes(type)) throw new GameError('Jenis gacha tidak valid.');
    const cost = type === 'pack' ? PACK_COST : GACHA_COST;
    const result = await prisma.$transaction(async tx => {
      const paid = await tx.user.updateMany({ where: { id: session.user.id, coins: { gte: cost } }, data: { coins: { decrement: cost } } });
      if (!paid.count) throw new GameError('Koin tidak cukup.');
      const results = [];
      for (let i = 0; i < (type === 'pack' ? PACK_SIZE : 1); i++) {
        const card = await rollOneCard(tx, session.user.id);
        if ('error' in card) throw new GameError(card.error);
        results.push(card);
      }
      return { results, cost };
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'gacha.failed'); }
}
