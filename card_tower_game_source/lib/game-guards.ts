import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { BattleActionError, type BattleState } from './battle-engine';

export class GameError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 };
export type CampaignRecord = { id: string; revision: number; floor: number; state: BattleState; claimed?: boolean; reward?: { coins: number; dust: number; gems: number } };
export function campaignRecord(raw: string): CampaignRecord | null {
  const data = JSON.parse(raw);
  return data?.id && data?.state ? data : null;
}
export function requireNoCampaign(raw: string) {
  const battle = campaignRecord(raw);
  if (battle && !battle.state.finished) throw new GameError('Selesaikan atau tinggalkan pertarungan campaign terlebih dahulu.');
}
export function cardIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 100 || value.some(id => typeof id !== 'string' || !id) || new Set(value).size !== value.length) {
    throw new GameError('Daftar kartu tidak valid atau berisi duplikat.');
  }
  return value;
}
export async function getTeam(tx: Prisma.TransactionClient, ownerId: string, raw: string, allowLocked = false) {
  const ids = cardIds(JSON.parse(raw));
  if (!ids.length || ids.length > 4) throw new GameError('Atur tim berisi 1–4 kartu terlebih dahulu.');
  const cards = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId }, include: { template: true } });
  if (cards.length !== ids.length || (!allowLocked && cards.some(c => c.locked))) throw new GameError('Kartu tim tidak tersedia atau sedang terkunci.');
  return ids.map(id => cards.find(c => c.id === id)!);
}
export function battleCards(cards: Awaited<ReturnType<typeof getTeam>>) {
  return cards.map(c => ({ ...c.template, id: c.id, templateId: c.templateId, bonusHp: c.bonusHp, bonusAtk: c.bonusAtk, bonusSpd: c.bonusSpd }));
}
export function gameError(error: unknown, context: string) {
  if (error instanceof GameError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof BattleActionError || error instanceof SyntaxError) return NextResponse.json({ error: error instanceof SyntaxError ? 'Data permintaan tidak valid.' : error.message }, { status: 400 });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') return NextResponse.json({ error: 'Data berubah karena aksi lain. Muat ulang status sebelum mencoba lagi.' }, { status: 409 });
  console.error(context, error);
  return NextResponse.json({ error: 'Permintaan gagal diproses. Muat ulang status sebelum mencoba lagi.' }, { status: 500 });
}
