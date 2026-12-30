export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { gameError } from '@/lib/game-guards';

const MERCHANT_ITEMS = [
  { id: 'dust_small', name: 'Debu Kecil', desc: '+50 Dust', resource: 'dust', amount: 50, price: 100 },
  { id: 'dust_large', name: 'Debu Besar', desc: '+200 Dust', resource: 'dust', amount: 200, price: 350 },
  { id: 'gems_small', name: 'Permata Kecil', desc: '+5 Gems', resource: 'gems', amount: 5, price: 200 },
  { id: 'gems_large', name: 'Permata Besar', desc: '+20 Gems', resource: 'gems', amount: 20, price: 700 },
];

export async function GET() {
  return NextResponse.json(MERCHANT_ITEMS);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
  const body = await request.json();
  const { itemId } = body ?? {};
  const item = MERCHANT_ITEMS.find(i => i.id === itemId);
  if (!item) return NextResponse.json({ error: 'Item tidak ditemukan' }, { status: 404 });

  const data: any = { coins: { decrement: item.price } };
  data[item.resource] = { increment: item.amount };
  const paid = await prisma.user.updateMany({ where: { id: session.user.id, coins: { gte: item.price } }, data });
  if (!paid.count) return NextResponse.json({ error: 'Koin tidak cukup' }, { status: 400 });

  return NextResponse.json({ success: true, item: item.name });
  } catch (error) { return gameError(error, 'merchant.failed'); }
}
