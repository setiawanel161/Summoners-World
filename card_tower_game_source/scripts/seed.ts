import { Prisma } from '@prisma/client';
import { prisma } from '../lib/db';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { CHARACTER_TEMPLATES } from '../lib/game-data';

// Test fixtures exist only inside a transaction deliberately rolled back by m2-regression.
export async function seedM2Fixture(tx: Prisma.TransactionClient) {
  const prefix = `m2-${randomUUID()}`;
  const users = [];
  const cards = [];
  for (let i = 0; i < 3; i++) {
    const user = await tx.user.create({ data: { email: `${prefix}-${i}@example.invalid`, password: 'disabled-test-login', name: `Uji M2 ${i}`, coins: 1000, continent: i === 2 ? 'Eropa' : 'Asia' } });
    const owned = [];
    for (const templateId of ['drak', 'rok', 'shin', 'vesta', 'kael', 'nyx', 'lyra', 'mira']) {
      owned.push(await tx.ownedCard.create({ data: { ownerId: user.id, templateId } }));
    }
    await tx.user.update({ where: { id: user.id }, data: { teamSlots: JSON.stringify(owned.slice(0, 4).map(c => c.id)) } });
    users.push(user); cards.push(owned);
  }
  return { users, cards, prefix };
}

async function main() {
  // Seed character templates
  for (const t of CHARACTER_TEMPLATES) {
    await prisma.characterTemplate.upsert({
      where: { id: t.id },
      update: {
        name: t.name,
        title: t.title,
        continent: t.continent,
        tier: t.tier,
        role: t.role,
        baseHp: t.baseHp,
        baseAtk: t.baseAtk,
        baseSpd: t.baseSpd,
        basicAttack: t.basicAttack,
        skillName: t.skillName,
        skillDesc: t.skillDesc,
        skillCost: t.skillCost,
        passiveName: t.passiveName,
        passiveDesc: t.passiveDesc,
        story: t.story,
        globalQuota: t.globalQuota,
      },
      create: {
        id: t.id,
        name: t.name,
        title: t.title,
        continent: t.continent,
        tier: t.tier,
        role: t.role,
        baseHp: t.baseHp,
        baseAtk: t.baseAtk,
        baseSpd: t.baseSpd,
        basicAttack: t.basicAttack,
        skillName: t.skillName,
        skillDesc: t.skillDesc,
        skillCost: t.skillCost,
        passiveName: t.passiveName,
        passiveDesc: t.passiveDesc,
        story: t.story,
        globalQuota: t.globalQuota,
        mintedCount: 0,
      },
    });
  }
  console.log('Character templates seeded.');

  // Seed hidden test account
  const testEmail = 'abacus-f0f70fb8@example.com';
  const testPass = await bcrypt.hash('mq*noFt2tV', 10);
  const testUser = await prisma.user.upsert({
    where: { email: testEmail },
    update: {},
    create: {
      email: testEmail,
      password: testPass,
      name: 'TestAdmin',
      continent: 'Asia',
      role: 'admin',
      coins: 9999,
      gems: 999,
      dust: 999,
      campaignFloor: 1,
      teamSlots: '[]',
    },
  });

  // Give test user starter cards
  const starterTemplates = ['rok', 'drak', 'shin', 'vesta'];
  for (const tid of starterTemplates) {
    const existing = await prisma.ownedCard.findFirst({ where: { ownerId: testUser.id, templateId: tid } });
    if (!existing) {
      await prisma.ownedCard.create({
        data: { templateId: tid, ownerId: testUser.id },
      });
    }
  }
  const testCards = await prisma.ownedCard.findMany({ where: { ownerId: testUser.id } });
  await prisma.user.update({
    where: { id: testUser.id },
    data: { teamSlots: JSON.stringify(testCards.map((c: any) => c.id)) },
  });

  console.log('Test account seeded.');
}

if (require.main === module) {
  main()
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
