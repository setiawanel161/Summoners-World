export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { cardIds, gameError, getTeam, transactionOptions } from '@/lib/game-guards';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  try {
    const body = await request.json();
    const ids = cardIds(body?.cardIds);
    await prisma.$transaction(async tx => {
      await getTeam(tx, session.user.id, JSON.stringify(ids));
      await tx.user.update({ where: { id: session.user.id }, data: { teamSlots: JSON.stringify(ids) } });
    }, transactionOptions);
    return NextResponse.json({ success: true });
  } catch (error) { return gameError(error, 'team.failed'); }
}
