import { prisma } from '../lib/db';
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
const path = '.regression-fixture.json';
async function main() {
  if (process.argv[2] === 'cleanup') {
    if (!existsSync(path)) return;
    const { ids } = JSON.parse(readFileSync(path, 'utf8'));
    for (const id of ids) {
      const history = await prisma.ownerHistory.findMany({ where: { cardId: id } });
      for (const entry of history) await prisma.ownerHistory.delete({ where: { id: entry.id } });
      await prisma.ownedCard.delete({ where: { id } });
    }
    unlinkSync(path);
    console.log('Kartu pengujian telah dibersihkan.');
    return;
  }
  if (existsSync(path)) throw new Error('Fixture already exists');
  const seed = readFileSync('scripts/seed.ts', 'utf8');
  const email = seed.match(/const testEmail = '([^']+)'/)![1];
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const main = await prisma.ownedCard.create({ data: { ownerId: user.id, templateId: 'zephyr' } });
  writeFileSync(path, JSON.stringify({ ids: [main.id] }));
  const victim = await prisma.ownedCard.create({ data: { ownerId: user.id, templateId: 'zephyr' } });
  writeFileSync(path, JSON.stringify({ ids: [main.id, victim.id] }));
  console.log('Dua kartu uji sementara disiapkan pada akun pengujian yang sudah ada.');
}
main().finally(() => prisma.$disconnect());
