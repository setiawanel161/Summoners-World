export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getHeroTemplate, heroBaseStats } from '@/lib/game-data';
import { resolveHeroTemplate } from '@/lib/hero-generator';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const cards = await prisma.ownedCard.findMany({
    where: { ownerId: session.user.id },
    include: { template: true, ownerHistory: { orderBy: { timestamp: 'desc' }, take: 10 } },
  });
  return NextResponse.json(cards.map(card => {
    const identity = resolveHeroTemplate(card, getHeroTemplate(card.templateId));
    const base = heroBaseStats(identity);
    return {
      ...card,
      template: {
        ...card.template,
        ...identity,
        baseHp: base.hp,
        baseAtk: base.atk,
        movement: base.movement,
        range: base.range,
      },
    };
  }));
}
