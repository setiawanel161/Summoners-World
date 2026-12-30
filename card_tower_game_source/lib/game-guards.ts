import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { TEAM_SIZE } from './game-data';

export class GameError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 };
export function cardIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 100 || value.some(id => typeof id !== 'string' || !id) || new Set(value).size !== value.length) {
    throw new GameError('Daftar kartu tidak valid atau berisi duplikat.');
  }
  return value;
}
export async function getTeam(tx: Prisma.TransactionClient, ownerId: string, raw: string) {
  const ids = cardIds(JSON.parse(raw));
  if (!ids.length || ids.length > TEAM_SIZE) throw new GameError(`Atur tim berisi 1–${TEAM_SIZE} karakter terlebih dahulu.`);
  const cards = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId }, include: { template: true } });
  if (cards.length !== ids.length || cards.some(c => c.locked)) throw new GameError('Karakter tim tidak tersedia atau sedang terkunci.');
  if (new Set(cards.map(c => c.templateId)).size !== cards.length) throw new GameError('Satu karakter hanya boleh dipasang sekali dalam tim.');
  return ids.map(id => cards.find(c => c.id === id)!);
}
export function gameError(error: unknown, context: string) {
  if (error instanceof GameError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError) return NextResponse.json({ error: 'Data permintaan tidak valid.' }, { status: 400 });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return NextResponse.json({ error: 'Data berubah karena aksi lain. Muat ulang status sebelum mencoba lagi.' }, { status: 409 });
  console.error(context, error);
  return NextResponse.json({ error: 'Permintaan gagal diproses. Muat ulang status sebelum mencoba lagi.' }, { status: 500 });
}
