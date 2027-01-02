import { prisma } from '../lib/db';
import bcrypt from 'bcryptjs';
import { heroBaseStats } from '../lib/game-data';
import { internalGeneratorTemplate } from '../lib/hero-generator';

async function main() {
  // Fixed roster identities are not seeded. These seven rows are internal FK anchors.
  for (let star = 1; star <= 7; star += 1) {
    const t = internalGeneratorTemplate(star);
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
  console.log('Internal generator templates seeded.');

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
