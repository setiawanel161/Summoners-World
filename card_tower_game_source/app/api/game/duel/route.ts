export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { duelRequest } from '@/lib/duel-service';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object') throw new GameError('Data tidak valid.');
    const result = await prisma.$transaction(tx => duelRequest(tx, session.user.id, body), transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'duel.failed'); }
}
