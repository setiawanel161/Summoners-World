import { Prisma } from '@prisma/client';
import { GameError } from './game-guards';
import { itemName } from './game-data';

type Tx = Prisma.TransactionClient;

export async function addItem(tx: Tx, userId: string, itemId: string, quantity: number) {
  await tx.userItem.upsert({
    where: { userId_itemId: { userId, itemId } },
    create: { userId, itemId, quantity },
    update: { quantity: { increment: quantity } },
  });
}

export async function consumeItem(tx: Tx, userId: string, itemId: string, quantity: number) {
  const used = await tx.userItem.updateMany({ where: { userId, itemId, quantity: { gte: quantity } }, data: { quantity: { decrement: quantity } } });
  if (!used.count) throw new GameError(`${itemName(itemId)} tidak cukup (butuh ${quantity}).`);
}

export async function chargeGold(tx: Tx, userId: string, amount: number) {
  if (amount <= 0) return;
  const paid = await tx.user.updateMany({ where: { id: userId, coins: { gte: amount } }, data: { coins: { decrement: amount } } });
  if (!paid.count) throw new GameError(`Gold tidak cukup. Butuh ${amount} gold.`);
}

export function parseFailures(raw: string): Record<string, number> {
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
