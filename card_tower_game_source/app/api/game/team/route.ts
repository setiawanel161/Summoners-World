export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { cardIds, GameError, gameError, getTeam, requireNoCampaign, transactionOptions } from '@/lib/game-guards';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  try {
    const body = await request.json();
    const ids = cardIds(body?.cardIds);
    await prisma.$transaction(async tx => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: session.user.id } });
      requireNoCampaign(user.campaignBattle);
      await getTeam(tx, user.id, JSON.stringify(ids));
      await tx.user.update({ where: { id: user.id }, data: { teamSlots: JSON.stringify(ids) } });
    }, transactionOptions);
    return NextResponse.json({ success: true });
  } catch (error) { return gameError(error, 'team.failed'); }
}
