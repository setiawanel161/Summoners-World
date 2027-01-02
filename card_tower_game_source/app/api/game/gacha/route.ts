export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GACHA_COST, PACK_COST, PACK_SIZE, rollStartStar } from '@/lib/game-data';
import { generateHeroGenome, internalGeneratorTemplateId } from '@/lib/hero-generator';

type Template = Awaited<ReturnType<Prisma.TransactionClient['characterTemplate']['findMany']>>[number];

async function rollOneCard(tx: Prisma.TransactionClient, userId: string, templates: Template[]) {
  const startStar = rollStartStar();
  const template = templates.find(candidate => candidate.id === internalGeneratorTemplateId(startStar));
  if (!template) throw new GameError('Komponen generator bintang tersebut tidak tersedia.');
  const heroId = randomUUID();
  const genome = generateHeroGenome(heroId, startStar);
  const card = await tx.ownedCard.create({
    data: {
      id: heroId,
      templateId: template.id,
      genome: genome as unknown as Prisma.InputJsonValue,
      ownerId: userId,
      star: startStar,
      serialNumber: null,
    },
  });
  await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: 'gacha' } });
  return {
    cardId: card.id,
    name: genome.name,
    title: genome.title,
    role: genome.role,
    element: genome.element,
    startStar,
  };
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
