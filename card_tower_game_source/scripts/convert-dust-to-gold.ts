// Converts every player's Dust into gold (1:1) before the Dust column is removed.
// Run BEFORE `prisma db push` for the synthesis schema:
//   npx tsx --require dotenv/config scripts/convert-dust-to-gold.ts            (dry run)
//   npx tsx --require dotenv/config scripts/convert-dust-to-gold.ts --apply    (writes)
import { prisma } from '../lib/db';

async function main() {
  const apply = process.argv.includes('--apply');
  const [{ exists }] = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_name = 'User' AND column_name = 'dust') AS "exists"`;
  if (!exists) {
    console.log('Kolom Dust tidak ditemukan; konversi sudah selesai.');
    return;
  }
  const [{ players, total }] = await prisma.$queryRaw<Array<{ players: bigint; total: bigint | null }>>`
    SELECT COUNT(*) AS "players", SUM("dust") AS "total" FROM "User" WHERE "dust" > 0`;
  console.log(`Dust milik ${players} pemain → ${total ?? 0} gold.`);
  if (!apply) {
    console.log('Dry run: tidak ada data yang diubah. Tambahkan --apply untuk menjalankan konversi.');
    return;
  }
  // Raw SQL only: the generated client already targets the schema without Dust.
  await prisma.$executeRaw`UPDATE "User" SET "coins" = "coins" + "dust", "dust" = 0 WHERE "dust" > 0`;
  console.log('Konversi selesai. Lanjutkan dengan `prisma db push`.');
}

main()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
