export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { cardIds, GameError, gameError, transactionOptions } from '@/lib/game-guards';
import {
  DISSOLVE_DUST, STAR_LEVEL_CAPS, canPromote, levelUpCost, promotionCost, starLabel,
} from '@/lib/game-data';

const MAX_LEVELS_PER_REQUEST = 10;

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  const userId = session.user.id;
  try {
    const body = (await request.json()) ?? {};
    const result = await prisma.$transaction(async tx => {
      if (body.action === 'dissolve') {
        const ids = cardIds(body.cardIds);
        if (!ids.length) throw new GameError('Pilih karakter yang akan dilebur.');
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
        const teamIds = cardIds(JSON.parse(user.teamSlots));
        const cards = await tx.ownedCard.findMany({ where: { id: { in: ids }, ownerId: userId }, include: { template: true } });
        if (cards.length !== ids.length) throw new GameError('Karakter tidak tersedia. Muat ulang daftar karakter.');
        for (const card of cards) {
          if (card.locked) throw new GameError(`${card.template.name} sedang terkunci.`);
          if (teamIds.includes(card.id)) throw new GameError(`${card.template.name} ada di tim aktif. Keluarkan terlebih dahulu.`);
          const kept = await tx.ownedCard.count({ where: { ownerId: userId, templateId: card.templateId, id: { notIn: ids } } });
          if (!kept) throw new GameError(`Sisakan minimal satu ${card.template.name}; hanya duplikat yang dapat dilebur.`);
        }
        const dust = cards.reduce((sum, card) => sum + DISSOLVE_DUST[card.template.startStar], 0);
        for (const card of cards) {
          await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: 'dilebur_menjadi_dust' } });
          // Keep the record and history, but remove it from circulation.
          await tx.ownedCard.update({ where: { id: card.id }, data: { ownerId: null } });
        }
        await tx.user.update({ where: { id: userId }, data: { dust: { increment: dust } } });
        return { success: true, message: `${cards.length} duplikat dilebur menjadi ${dust} Dust.` };
      }

      if (typeof body.cardId !== 'string') throw new GameError('Pilih karakter terlebih dahulu.');
      const card = await tx.ownedCard.findFirst({ where: { id: body.cardId, ownerId: userId }, include: { template: true } });
      if (!card) throw new GameError('Karakter tidak ditemukan. Muat ulang daftar karakter.');
      if (card.locked) throw new GameError('Karakter sedang terkunci.');

      if (body.action === 'level') {
        const count = body.count ?? 1;
        if (!Number.isInteger(count) || count < 1 || count > MAX_LEVELS_PER_REQUEST) throw new GameError('Jumlah level tidak valid.');
        const cap = STAR_LEVEL_CAPS[card.star];
        if (card.level + count > cap) throw new GameError(`Level maksimum ${starLabel(card.star)} adalah ${cap}.`);
        let cost = 0;
        for (let level = card.level; level < card.level + count; level += 1) cost += levelUpCost(card.star, level);
        const paid = await tx.user.updateMany({ where: { id: userId, coins: { gte: cost } }, data: { coins: { decrement: cost } } });
        if (!paid.count) throw new GameError(`Gold tidak cukup. Butuh ${cost} gold.`);
        await tx.ownedCard.update({ where: { id: card.id }, data: { level: { increment: count } } });
        return { success: true, message: `${card.template.name} naik ke Lv.${card.level + count} (${cost} gold).` };
      }

      if (body.action === 'promote') {
        if (!canPromote(card.template.startStar, card.star, card.level)) {
          throw new GameError(`Naik bintang membutuhkan level maksimum ${starLabel(card.star)} dan belum mencapai batas bintang.`);
        }
        const cost = promotionCost(card.star);
        const paid = await tx.user.updateMany({ where: { id: userId, dust: { gte: cost } }, data: { dust: { decrement: cost } } });
        if (!paid.count) throw new GameError(`Dust tidak cukup. Butuh ${cost} Dust.`);
        await tx.ownedCard.update({ where: { id: card.id }, data: { star: card.star + 1, level: 1 } });
        await tx.ownerHistory.create({ data: { cardId: card.id, userId, action: `naik_bintang_${card.star + 1}` } });
        return { success: true, message: `${card.template.name} naik ke ${starLabel(card.star + 1)}! Level kembali ke 1, stat tetap.` };
      }

      throw new GameError('Aksi tidak dikenal.');
    }, transactionOptions);
    return NextResponse.json(result);
  } catch (error) { return gameError(error, 'upgrade.failed'); }
}
