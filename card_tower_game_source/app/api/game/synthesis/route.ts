export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GameError, requireNoCampaign } from '@/lib/game-guards';

class SynthesisError extends Error {}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  try {
    const { mainCardId, sacrificeCardIds } = (await request.json()) ?? {};
    if (typeof mainCardId !== 'string' || !Array.isArray(sacrificeCardIds) || !sacrificeCardIds.length || sacrificeCardIds.length > 100 ||
        sacrificeCardIds.some(id => typeof id !== 'string') || new Set(sacrificeCardIds).size !== sacrificeCardIds.length) {
      return NextResponse.json({ error: 'Pilih kartu utama dan kartu korban yang berbeda.' }, { status: 400 });
    }
    const userId = session.user.id;
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      requireNoCampaign(user.campaignBattle);
      const teamIds: string[] = JSON.parse(user.teamSlots);
      const mainCard = await tx.ownedCard.findFirst({
        where: { id: mainCardId, ownerId: userId }, include: { template: true },
      });
      if (!mainCard) throw new SynthesisError('Kartu utama tidak ditemukan. Muat ulang daftar kartu.');
      if (mainCard.locked) throw new SynthesisError('Kartu utama sedang terkunci.');
      const sacrificeCards = await tx.ownedCard.findMany({
        where: { id: { in: sacrificeCardIds }, ownerId: userId }, include: { template: true },
      });
      if (sacrificeCards.length !== sacrificeCardIds.length) throw new SynthesisError('Kartu korban tidak tersedia atau sudah dikorbankan.');
      for (const card of sacrificeCards) {
        if (card.id === mainCardId) throw new SynthesisError('Kartu utama tidak bisa menjadi korban.');
        if (card.locked) throw new SynthesisError(`${card.template.name} sedang terkunci.`);
        if (teamIds.includes(card.id)) throw new SynthesisError(`${card.template.name} ada di tim aktif. Keluarkan terlebih dahulu.`);
      }
      const total = await tx.ownedCard.count({ where: { ownerId: userId } });
      const pledged = await tx.ownedCard.count({ where: { ownerId: userId, duelStakes: { some: { duel: { status: { in: ['pending', 'confirming', 'active'] } } } } } });
      if (total - pledged - sacrificeCards.length < 4) throw new SynthesisError('Harus tersisa minimal 4 kartu di luar taruhan untuk bermain.');
      let hpGain = 0, atkGain = 0, spdGain = 0;
      for (const card of sacrificeCards) {
        const factor = (card.template.tier === 'SSR' ? 3 : card.template.tier === 'SR' ? 2 : 1) * card.level;
        hpGain += 10 * factor; atkGain += 3 * factor; spdGain += factor;
      }
      const upgraded = await tx.ownedCard.update({
        where: { id: mainCardId },
        data: { level: { increment: sacrificeCards.length }, bonusHp: { increment: hpGain },
          bonusAtk: { increment: atkGain }, bonusSpd: { increment: spdGain } },
      });
      for (const card of sacrificeCards) {
        await tx.ownerHistory.create({ data: {
          cardId: card.id, userId,
          action: `dikorbankan_sintesis_ke_${mainCardId}${card.serialNumber ? ` (SN#${card.serialNumber}/${card.template.globalQuota})` : ''}`,
        } });
        // Retain the card, serial and history, but remove it from circulation.
        // mintedCount is deliberately unchanged: limited cards are never reissued.
        await tx.ownedCard.update({ where: { id: card.id }, data: { ownerId: null } });
      }
      return { success: true, name: mainCard.template.name, previousLevel: mainCard.level,
        newLevel: upgraded.level, hpGain, atkGain, spdGain,
        destroyedLimited: sacrificeCards.filter(c => c.template.globalQuota > 0).length };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof SynthesisError || error instanceof GameError || error instanceof SyntaxError) return NextResponse.json({ error: error.message }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      return NextResponse.json({ error: 'Kartu sedang diproses oleh aksi lain. Muat ulang daftar kartu sebelum mencoba lagi.' }, { status: 409 });
    }
    console.error('synthesis.failed', error);
    return NextResponse.json({ error: 'Sintesis gagal diproses. Muat ulang daftar kartu untuk memeriksa hasil sebelum mencoba lagi.' }, { status: 500 });
  }
}
