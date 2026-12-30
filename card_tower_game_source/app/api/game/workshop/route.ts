export const dynamic = 'force-dynamic';
import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import { POTION_GRADES, potionId, potionRecipe, potionSuccessRate } from '@/lib/game-data';
import { addItem, chargeGold, consumeItem, parseFailures } from '@/lib/inventory';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  const userId = session.user.id;
  try {
    const body = (await request.json()) ?? {};
    const result = await prisma.$transaction(async tx => {
      if (body.action === 'craft-potion') {
        const grade = body.grade;
        if (!POTION_GRADES.includes(grade)) throw new GameError('Racikan tidak dikenal.');
        const recipe = potionRecipe(grade);
        for (const ingredient of recipe.ingredients) await consumeItem(tx, userId, ingredient.id, ingredient.quantity);
        await chargeGold(tx, userId, recipe.gold);
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { craftFailures: true } });
        const failures = parseFailures(user.craftFailures);
        const rate = potionSuccessRate(grade, failures[grade] ?? 0);
        const success = randomInt(1_000_000) < Math.round(rate * 1_000_000);
        failures[grade] = success ? 0 : (failures[grade] ?? 0) + 1;
        await tx.user.update({ where: { id: userId }, data: { craftFailures: JSON.stringify(failures) } });
        if (success) {
          await addItem(tx, userId, potionId(grade), 1);
          return { success: true, crafted: true, message: `Racikan Herbal ★${grade} berhasil dibuat!` };
        }
        const next = Math.round(potionSuccessRate(grade, failures[grade]) * 100);
        return { success: true, crafted: false, message: `Racikan gagal. Bahan dan gold hangus; peluang berikutnya naik menjadi ${next}%.` };
      }

      throw new GameError('Aksi tidak dikenal.');
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'workshop.failed'); }
}
