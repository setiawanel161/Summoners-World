export const dynamic = 'force-dynamic';
import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { GameError, gameError, transactionOptions } from '@/lib/game-guards';
import {
  POTION_GRADES, WEAPON_GRADES, canEquipWeapon, potionId, potionRecipe, potionSuccessRate, starLabel,
  weaponId, weaponRecipe, weaponSuccessRate,
} from '@/lib/game-data';
import { addItem, chargeGold, consumeItem, parseFailures } from '@/lib/inventory';
import { getHeroTemplate } from '@/lib/game-data';
import { resolveHeroTemplate } from '@/lib/hero-generator';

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

      if (body.action === 'forge-weapon') {
        const grade = body.grade;
        if (!WEAPON_GRADES.includes(grade)) throw new GameError('Senjata tidak dikenal.');
        const recipe = weaponRecipe(grade);
        for (const ingredient of recipe.ingredients) await consumeItem(tx, userId, ingredient.id, ingredient.quantity);
        await chargeGold(tx, userId, recipe.gold);
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { craftFailures: true } });
        const failures = parseFailures(user.craftFailures);
        const key = weaponId(grade);
        const success = randomInt(1_000_000) < Math.round(weaponSuccessRate(grade, failures[key] ?? 0) * 1_000_000);
        failures[key] = success ? 0 : (failures[key] ?? 0) + 1;
        await tx.user.update({ where: { id: userId }, data: { craftFailures: JSON.stringify(failures) } });
        if (success) {
          await addItem(tx, userId, key, 1);
          return { success: true, crafted: true, message: `Senjata Tempa ★${grade} berhasil ditempa!` };
        }
        const next = Math.round(weaponSuccessRate(grade, failures[key]) * 100);
        return { success: true, crafted: false, message: `Tempa gagal. Bijih dan gold hangus; peluang berikutnya naik menjadi ${next}%.` };
      }

      if (body.action === 'equip-weapon' || body.action === 'unequip-weapon') {
        if (typeof body.cardId !== 'string') throw new GameError('Pilih hero terlebih dahulu.');
        const card = await tx.ownedCard.findFirst({ where: { id: body.cardId, ownerId: userId }, include: { template: true } });
        if (!card) throw new GameError('Hero tidak ditemukan. Muat ulang daftar karakter.');
        if (card.locked) throw new GameError('Hero sedang terkunci.');
        const identity = resolveHeroTemplate(card, getHeroTemplate(card.templateId));
        if (body.action === 'unequip-weapon') {
          if (!card.weaponGrade) throw new GameError(`${identity.name} tidak memakai senjata.`);
          await addItem(tx, userId, weaponId(card.weaponGrade), 1);
          await tx.ownedCard.update({ where: { id: card.id }, data: { weaponGrade: null } });
          return { success: true, message: `Senjata Tempa ★${card.weaponGrade} dilepas dari ${identity.name}.` };
        }
        const grade = body.grade;
        if (!canEquipWeapon(card.star, grade)) {
          throw new GameError(`${identity.name} (${starLabel(card.star)}) hanya dapat memakai senjata hingga ★${Math.min(card.star, 7)}.`);
        }
        await consumeItem(tx, userId, weaponId(grade), 1);
        // The previously equipped weapon goes back to the inventory.
        if (card.weaponGrade) await addItem(tx, userId, weaponId(card.weaponGrade), 1);
        await tx.ownedCard.update({ where: { id: card.id }, data: { weaponGrade: grade } });
        return { success: true, message: `${identity.name} memakai Senjata Tempa ★${grade}.` };
      }

      throw new GameError('Aksi tidak dikenal.');
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'workshop.failed'); }
}
