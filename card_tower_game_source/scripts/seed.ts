import { prisma } from '../lib/db';
import bcrypt from 'bcryptjs';
import { HERO_TEMPLATES, heroBaseStats } from '../lib/game-data';

async function main() {
  // Seed star-based hero templates
  for (const t of HERO_TEMPLATES) {
    const base = heroBaseStats(t);
    const data = {
      name: t.name,
      title: t.title,
      continent: t.continent,
      startStar: t.startStar,
      role: t.role,
      element: t.element,
      baseHp: base.hp,
      baseAtk: base.atk,
      movement: base.movement,
      range: base.range,
      basicAttack: t.basicAttack,
      skills: t.skills,
      story: t.story,
    };
    await prisma.characterTemplate.upsert({ where: { id: t.id }, update: data, create: { id: t.id, ...data } });
  }
  console.log('Character templates seeded.');

  // Seed hidden test account
  const testEmail = 'abacus-f0f70fb8@example.com';
  const testPass = await bcrypt.hash('mq*noFt2tV', 10);
  await prisma.user.upsert({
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

  console.log('Test account seeded.');
}

if (require.main === module) {
  main()
    .catch((e) => { console.error(e); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
