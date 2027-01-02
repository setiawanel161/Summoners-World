// Converts every legacy R/SR/SSR card into gold and removes the legacy characters.
// Run BEFORE `prisma db push` for the star-based schema, then run the seed:
//   npx tsx --require dotenv/config scripts/convert-legacy-cards.ts            (dry run)
//   npx tsx --require dotenv/config scripts/convert-legacy-cards.ts --apply    (writes)
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/db';

const GOLD_BY_TIER: Record<string, number> = { R: 100, SR: 300, SSR: 1000 };
const GOLD_PER_LEVEL = 50;
const OPEN_DUEL_STATUSES = ['pending', 'confirming', 'active'];

type LegacyCard = { ownerId: string; tier: string; level: number };
type CoinStake = { duelId: string; userId: string; coins: number };

export function legacyCardGold(tier: string, level: number) {
  return (GOLD_BY_TIER[tier] ?? GOLD_BY_TIER.R) + GOLD_PER_LEVEL * Math.max(1, level);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const [{ exists }] = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_name = 'CharacterTemplate' AND column_name = 'tier') AS "exists"`;
  if (!exists) {
    console.log('Skema R/SR/SSR tidak ditemukan; konversi sudah selesai atau database sudah memakai skema bintang.');
    return;
  }

  await prisma.$transaction(async tx => {
    const cards = await tx.$queryRaw<LegacyCard[]>`
      SELECT oc."ownerId", ct."tier", oc."level" FROM "OwnedCard" oc
      JOIN "CharacterTemplate" ct ON ct."id" = oc."templateId"
      WHERE oc."ownerId" IS NOT NULL`;
    const stakes = await tx.$queryRaw<CoinStake[]>`
      SELECT s."duelId", s."userId", s."coins" FROM "DuelStake" s
      JOIN "Duel" d ON d."id" = s."duelId"
      WHERE d."status" IN (${Prisma.join(OPEN_DUEL_STATUSES)}) AND s."coins" > 0`;

    const gold = new Map<string, number>();
    for (const card of cards) gold.set(card.ownerId, (gold.get(card.ownerId) ?? 0) + legacyCardGold(card.tier, card.level));
    const refunds = new Map<string, number>();
    for (const stake of stakes) refunds.set(stake.userId, (refunds.get(stake.userId) ?? 0) + stake.coins);

    const totalGold = [...gold.values()].reduce((sum, value) => sum + value, 0);
    const totalRefund = [...refunds.values()].reduce((sum, value) => sum + value, 0);
    console.log(`Kartu lama dimiliki pemain: ${cards.length} milik ${gold.size} pemain → ${totalGold} gold.`);
    console.log(`Taruhan koin duel terbuka dikembalikan: ${totalRefund} gold ke ${refunds.size} pemain.`);
    if (!apply) {
      console.log('Dry run: tidak ada data yang diubah. Tambahkan --apply untuk menjalankan konversi.');
      return;
    }

    // Raw SQL only: the generated client already targets the new schema, whose columns do not exist yet.
    for (const [userId, coins] of [...gold, ...refunds]) {
      await tx.$executeRaw`UPDATE "User" SET "coins" = "coins" + ${coins} WHERE "id" = ${userId}`;
    }
    await tx.$executeRaw`UPDATE "Duel" SET "status" = 'cancelled' WHERE "status" IN (${Prisma.join(OPEN_DUEL_STATUSES)})`;
    await tx.$executeRaw`UPDATE "DuelStake" SET "cardId" = NULL WHERE "cardId" IS NOT NULL`;
    await tx.$executeRaw`DELETE FROM "OwnerHistory"`;
    await tx.$executeRaw`DELETE FROM "OwnedCard"`;
    await tx.$executeRaw`DELETE FROM "CharacterTemplate" WHERE "id" NOT LIKE 'hero-%'`;
    await tx.$executeRaw`UPDATE "User" SET "teamSlots" = '[]', "campaignBattle" = '{}'`;
    console.log('Konversi selesai. Lanjutkan dengan `prisma db push`, lalu jalankan seed karakter baru.');
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120000 });
}

if (require.main === module) {
  main()
    .catch(error => { console.error(error); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
