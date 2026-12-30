export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GACHA_COST, PACK_COST, PACK_SIZE, rollStartStar } from '@/lib/game-data';

type Template = Awaited<ReturnType<Prisma.TransactionClient['characterTemplate']['findMany']>>[number];

async function rollOneCard(tx: Prisma.TransactionClient, userId: string, templates: Template[]) {
  const available = (t: Template) => t.globalQuota < 0 || t.mintedCount < t.globalQuota;
  // Fall back to lower stars if a star has no available hero (e.g. limited quota exhausted).
  let candidates: Template[] = [];
  for (let star = rollStartStar(); star >= 1 && !candidates.length; star -= 1) {
    candidates = templates.filter(t => t.startStar === star && available(t));
  }
  if (!candidates.length) throw new GameError('Tidak ada karakter tersedia.');
  const template = candidates[Math.floor(Math.random() * candidates.length)];
  let serialNumber: number | null = null;
  if (template.globalQuota > 0) {
    template.mintedCount += 1;
    serialNumber = template.mintedCount;
    await tx.characterTemplate.update({ where: { id: template.id }, data: { mintedCount: { increment: 1 } } });
  }
  const card = await tx.ownedCard.create({
    data: { templateId: template.id, ownerId: userId, star: template.startStar, serialNumber },
  });
  await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: 'gacha' } });
  return { cardId: card.id, templateId: template.id, name: template.name, startStar: template.startStar, serial: serialNumber };
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { type } = (await request.json()) ?? {};
    if (!['single', 'pack', 'starter'].includes(type)) throw new GameError('Jenis gacha tidak valid.');
    const cost = type === 'pack' ? PACK_COST : type === 'single' ? GACHA_COST : 0;
    const result = await prisma.$transaction(async tx => {
      const paid = type === 'starter'
        ? await tx.user.updateMany({ where: { id: session.user.id, starterPacks: { gte: 1 } }, data: { starterPacks: { decrement: 1 } } })
        : await tx.user.updateMany({ where: { id: session.user.id, coins: { gte: cost } }, data: { coins: { decrement: cost } } });
      if (!paid.count) throw new GameError(type === 'starter' ? 'Paket awal sudah habis.' : 'Koin tidak cukup.');
      const templates = await tx.characterTemplate.findMany();
      const results = [];
      for (let i = 0; i < (type === 'single' ? 1 : PACK_SIZE); i++) results.push(await rollOneCard(tx, session.user.id, templates));
      return { results, cost };
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'gacha.failed'); }
}
