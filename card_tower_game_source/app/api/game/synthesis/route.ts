export const dynamic = 'force-dynamic';
import { randomInt } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { cardIds, GameError, gameError, transactionOptions } from '@/lib/game-guards';
import {
  CONFIRM_FODDER_STAR, MAX_FODDER_PER_SYNTHESIS, POTION_GRADES, STAR_LEVEL_CAPS, applyXp, canPromote, fodderXp,
  potionId, potionRecipe, potionSuccessRate, starLabel, synthesisGoldCost,
} from '@/lib/game-data';
import { addItem, chargeGold, consumeItem, parseFailures } from '@/lib/inventory';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  const userId = session.user.id;
  try {
    const body = (await request.json()) ?? {};
    const result = await prisma.$transaction(async tx => {
      if (body.action === 'craft') {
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

      if (typeof (body.targetId ?? body.cardId) !== 'string') throw new GameError('Pilih karakter terlebih dahulu.');
      const card = await tx.ownedCard.findFirst({ where: { id: body.targetId ?? body.cardId, ownerId: userId }, include: { template: true } });
      if (!card) throw new GameError('Karakter tidak ditemukan. Muat ulang daftar karakter.');
      if (card.locked) throw new GameError('Karakter sedang terkunci.');

      if (body.action === 'synthesize') {
        const ids = cardIds(body.fodderIds);
        if (!ids.length || ids.length > MAX_FODDER_PER_SYNTHESIS) throw new GameError(`Pilih 1–${MAX_FODDER_PER_SYNTHESIS} hero bahan.`);
        if (ids.includes(card.id)) throw new GameError('Hero target tidak dapat menjadi bahan.');
        if (card.level >= STAR_LEVEL_CAPS[card.star]) throw new GameError('Hero sudah level maksimum. Naikkan bintang terlebih dahulu.');
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { teamSlots: true } });
        const teamIds = cardIds(JSON.parse(user.teamSlots));
        const fodder = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId: userId }, include: { template: true } });
        if (fodder.length !== ids.length) throw new GameError('Hero bahan tidak tersedia. Muat ulang daftar karakter.');
        for (const f of fodder) {
          if (f.locked) throw new GameError(`${f.template.name} sedang terkunci.`);
          if (teamIds.includes(f.id)) throw new GameError(`${f.template.name} ada di tim aktif. Keluarkan terlebih dahulu.`);
        }
        if (fodder.some(f => f.template.startStar >= CONFIRM_FODDER_STAR) && body.confirmRare !== true) {
          throw new GameError(`Bahan berisi hero ${CONFIRM_FODDER_STAR}★ ke atas. Konfirmasi terlebih dahulu.`);
        }
        const gain = fodder.reduce((sum, f) => sum + fodderXp({ ...f, startStar: f.template.startStar, element: f.template.element }, card.template.element), 0);
        const outcome = applyXp(card.star, card.level, card.xp, gain);
        if (outcome.wasted > 0 && body.acceptWaste !== true) throw new GameError(`${outcome.wasted} XP akan hangus karena level maksimum. Konfirmasi terlebih dahulu.`);
        const cost = synthesisGoldCost(outcome.applied);
        await chargeGold(tx, userId, cost);
        for (const f of fodder) {
          await tx.ownerHistory.create({ data: { cardId: f.id, userId, action: `disintesis_ke_${card.id}` } });
          // Keep the record and history, but remove it from circulation.
          await tx.ownedCard.update({ where: { id: f.id }, data: { ownerId: null } });
        }
        await tx.ownedCard.update({ where: { id: card.id }, data: { level: outcome.level, xp: outcome.xp } });
        return {
          success: true,
          message: `${card.template.name} mendapat ${outcome.applied} XP → Lv.${outcome.level} (${cost} gold)` +
            (outcome.wasted ? `; ${outcome.wasted} XP hangus.` : '.'),
        };
      }

      if (body.action === 'promote') {
        if (!canPromote(card.template.startStar, card.star, card.level)) {
          throw new GameError(`Naik bintang membutuhkan level maksimum ${starLabel(card.star)} dan belum mencapai batas bintang.`);
        }
        await consumeItem(tx, userId, potionId(card.star), 1);
        await tx.ownedCard.update({ where: { id: card.id }, data: { star: card.star + 1, level: 1, xp: 0 } });
        await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: `naik_bintang_${card.star + 1}` } });
        return { success: true, message: `${card.template.name} naik ke ${starLabel(card.star + 1)}! Level kembali ke 1, stat tetap.` };
      }

      throw new GameError('Aksi tidak dikenal.');
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'synthesis.failed'); }
}
