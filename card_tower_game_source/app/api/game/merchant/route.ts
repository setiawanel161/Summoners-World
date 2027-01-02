export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import { FORGE_ORES, HERB_INGREDIENTS } from '@/lib/game-data';
import { addItem, chargeGold } from '@/lib/inventory';

// Herbal ingredients and forge ores are sold here only until dungeons exist.
const MERCHANT_ITEMS = [
  ...HERB_INGREDIENTS.map(h => ({ id: h.id, name: h.name, desc: `Bahan herbal tingkat ${h.tier} (sementara, sebelum dungeon dibuka)`, price: h.price, kind: 'item' as const, amount: 1 })),
  ...FORGE_ORES.map(o => ({ id: o.id, name: o.name, desc: `Bijih tempa tingkat ${o.tier} (sementara, sebelum dungeon dibuka)`, price: o.price, kind: 'item' as const, amount: 1 })),
  { id: 'gems_small', name: 'Permata Kecil', desc: '+5 Gems', price: 200, kind: 'gems' as const, amount: 5 },
  { id: 'gems_large', name: 'Permata Besar', desc: '+20 Gems', price: 700, kind: 'gems' as const, amount: 20 },
];
const MAX_QUANTITY = 99;

export async function GET() {
  return NextResponse.json(MERCHANT_ITEMS);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const userId = session.user.id;
  try {
    const { itemId, quantity = 1 } = (await request.json()) ?? {};
    const item = MERCHANT_ITEMS.find(i => i.id === itemId);
    if (!item) return NextResponse.json({ error: 'Item tidak ditemukan' }, { status: 404 });
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) throw new GameError(`Jumlah harus 1–${MAX_QUANTITY}.`);
    await prisma.$transaction(async tx => {
      await chargeGold(tx, userId, item.price * quantity);
      if (item.kind === 'item') await addItem(tx, userId, item.id, item.amount * quantity);
      else await tx.user.update({ where: { id: userId }, data: { gems: { increment: item.amount * quantity } } });
    }, transactionOptions);
    return NextResponse.json({ success: true, item: `${item.name} ×${quantity}` });
  } catch (error) { return gameError(error, 'merchant.failed'); }
}
