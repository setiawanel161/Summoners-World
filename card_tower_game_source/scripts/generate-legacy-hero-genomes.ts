import { Prisma } from '@prisma/client';
import { prisma } from '../lib/db';
import { HERO_TEMPLATES, getHeroTemplate, heroBaseStats } from '../lib/game-data';
import { internalGeneratorTemplate, legacyHeroGenome, parseHeroGenome } from '../lib/hero-generator';

async function main() {
  const apply = process.argv.includes('--apply');
  const cards = await prisma.ownedCard.findMany({ where: { templateId: { not: { startsWith: 'generated-star-' } } } });
  const missingAnchors = Array.from({ length: 7 }, (_, index) => index + 1);
  console.log(`${apply ? 'Memigrasikan' : 'Akan memigrasikan'}: ${cards.length} kartu dan ${missingAnchors.length} template internal.`);
  if (!apply) return;

  for (const startStar of missingAnchors) {
    const identity = internalGeneratorTemplate(startStar);
    const base = heroBaseStats(identity);
    await prisma.characterTemplate.upsert({
      where: { id: identity.id },
      update: {
        name: identity.name, title: identity.title, continent: identity.continent, startStar,
        role: identity.role, element: identity.element, baseHp: base.hp, baseAtk: base.atk,
        movement: base.movement, range: base.range, basicAttack: identity.basicAttack,
        skills: identity.skills as unknown as Prisma.InputJsonValue, story: identity.story,
      },
      create: {
        ...identity,
        baseHp: base.hp,
        baseAtk: base.atk,
        movement: base.movement,
        range: base.range,
        skills: identity.skills as unknown as Prisma.InputJsonValue,
      },
    });
  }

  for (const card of cards) {
    const template = getHeroTemplate(card.templateId);
    if (!template) throw new Error(`Template legacy ${card.templateId} tidak dikenal.`);
    const existing = parseHeroGenome(card.genome);
    const genome = existing ?? legacyHeroGenome(template, card.id);
    await prisma.ownedCard.update({
      where: { id: card.id },
      data: {
        genome: genome as unknown as Prisma.InputJsonValue,
        templateId: internalGeneratorTemplate(genome.startStar).id,
      },
    });
  }

  await prisma.characterTemplate.deleteMany({ where: { id: { in: HERO_TEMPLATES.map(template => template.id) } } });
  console.log(`Dimigrasikan: ${cards.length} kartu; identitas roster tetap lama dihapus.`);
}

main()
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
