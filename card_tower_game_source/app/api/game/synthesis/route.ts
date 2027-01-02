export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { cardIds, GameError, gameError, transactionOptions } from '@/lib/game-guards';
import {
  CONFIRM_FODDER_STAR, MAX_FODDER_PER_SYNTHESIS, STAR_LEVEL_CAPS, applyXp, canPromote, fodderXp,
  potionId, starLabel, synthesisGoldCost, weaponId,
} from '@/lib/game-data';
import { addItem, chargeGold, consumeItem } from '@/lib/inventory';
import { getHeroTemplate } from '@/lib/game-data';
import { resolveHeroTemplate } from '@/lib/hero-generator';

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  const userId = session.user.id;
  try {
    const body = (await request.json()) ?? {};
    const result = await prisma.$transaction(async tx => {
      if (typeof (body.targetId ?? body.cardId) !== 'string') throw new GameError('Pilih karakter terlebih dahulu.');
      const card = await tx.ownedCard.findFirst({ where: { id: body.targetId ?? body.cardId, ownerId: userId }, include: { template: true } });
      if (!card) throw new GameError('Karakter tidak ditemukan. Muat ulang daftar karakter.');
      if (card.locked) throw new GameError('Karakter sedang terkunci.');
      const targetTemplate = resolveHeroTemplate(card, getHeroTemplate(card.templateId));

      if (body.action === 'synthesize') {
        const ids = cardIds(body.fodderIds);
        if (!ids.length || ids.length > MAX_FODDER_PER_SYNTHESIS) throw new GameError(`Pilih 1–${MAX_FODDER_PER_SYNTHESIS} hero bahan.`);
        if (ids.includes(card.id)) throw new GameError('Hero target tidak dapat menjadi bahan.');
        if (card.level >= STAR_LEVEL_CAPS[card.star]) throw new GameError('Hero sudah level maksimum. Naikkan bintang terlebih dahulu.');
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { teamSlots: true } });
        const teamIds = cardIds(JSON.parse(user.teamSlots));
        const fodder = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId: userId }, include: { template: true } });
        if (fodder.length !== ids.length) throw new GameError('Hero bahan tidak tersedia. Muat ulang daftar karakter.');
        const fodderTemplates = fodder.map(hero => resolveHeroTemplate(hero, getHeroTemplate(hero.templateId)));
        for (const [index, f] of fodder.entries()) {
          const identity = fodderTemplates[index]!;
          if (f.locked) throw new GameError(`${identity.name} sedang terkunci.`);
          if (teamIds.includes(f.id)) throw new GameError(`${identity.name} ada di tim aktif. Keluarkan terlebih dahulu.`);
        }
        if (fodderTemplates.some(identity => identity.startStar >= CONFIRM_FODDER_STAR) && body.confirmRare !== true) {
          throw new GameError(`Bahan berisi hero ${CONFIRM_FODDER_STAR}★ ke atas. Konfirmasi terlebih dahulu.`);
        }
        const gain = fodder.reduce((sum, f, index) => {
          const identity = fodderTemplates[index]!;
          return sum + fodderXp({ ...f, startStar: identity.startStar, element: identity.element }, targetTemplate.element);
        }, 0);
        const outcome = applyXp(card.star, card.level, card.xp, gain);
        if (outcome.wasted > 0 && body.acceptWaste !== true) throw new GameError(`${outcome.wasted} XP akan hangus karena level maksimum. Konfirmasi terlebih dahulu.`);
        const cost = synthesisGoldCost(outcome.applied);
        await chargeGold(tx, userId, cost);
        // Weapons on consumed heroes return to the inventory instead of being lost.
        const returned = new Map<number, number>();
        for (const f of fodder) if (f.weaponGrade) returned.set(f.weaponGrade, (returned.get(f.weaponGrade) ?? 0) + 1);
        for (const [grade, count] of returned) await addItem(tx, userId, weaponId(grade), count);
        await tx.ownedCard.updateMany({ where: { id: { in: ids }, weaponGrade: { not: null } }, data: { weaponGrade: null } });
        await tx.ownerHistory.createMany({ data: ids.map(cardId => ({ cardId, userId, action: `disintesis_ke_${card.id}` })) });
        // Keep the records and history, but remove them from circulation.
        await tx.ownedCard.updateMany({ where: { id: { in: ids }, ownerId: userId }, data: { ownerId: null } });
        await tx.ownedCard.update({ where: { id: card.id }, data: { level: outcome.level, xp: outcome.xp } });
        return {
          success: true,
          message: `${targetTemplate.name} mendapat ${outcome.applied} XP → Lv.${outcome.level} (${cost} gold)` +
            (outcome.wasted ? `; ${outcome.wasted} XP hangus.` : '.'),
        };
      }

      if (body.action === 'promote') {
        if (!canPromote(targetTemplate.startStar, card.star, card.level)) {
          throw new GameError(`Naik bintang membutuhkan level maksimum ${starLabel(card.star)} dan belum mencapai batas bintang.`);
        }
        await consumeItem(tx, userId, potionId(card.star), 1);
        await tx.ownedCard.update({ where: { id: card.id }, data: { star: card.star + 1, level: 1, xp: 0 } });
        await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: `naik_bintang_${card.star + 1}` } });
        return { success: true, message: `${targetTemplate.name} naik ke ${starLabel(card.star + 1)}! Level kembali ke 1, stat tetap.` };
      }

      throw new GameError('Aksi tidak dikenal.');
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'synthesis.failed'); }
}
