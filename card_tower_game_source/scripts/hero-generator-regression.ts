import assert from 'node:assert/strict';
import { HERO_STAR_BUDGETS, generateHeroGenome, genomeToTemplate, legacyHeroGenome, parseHeroGenome } from '../lib/hero-generator';
import { HERO_TEMPLATES, heroStats } from '../lib/game-data';
import { heroToHexSpec } from '../lib/hex-heroes';

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`LULUS: ${name}`);
}

test('Seed yang sama menghasilkan hero yang identik', () => {
  assert.deepEqual(generateHeroGenome('fixed-seed', 3), generateHeroGenome('fixed-seed', 3));
  assert.notDeepEqual(generateHeroGenome('fixed-seed-a', 3), generateHeroGenome('fixed-seed-b', 3));
});

test('Semua 7 bintang menghasilkan hero valid dan tetap dalam budget', () => {
  for (let star = 1; star <= 7; star += 1) {
    const budget = HERO_STAR_BUDGETS[star];
    for (let sample = 0; sample < 250; sample += 1) {
      const hero = generateHeroGenome(`stress-${star}-${sample}`, star);
      assert.deepEqual(parseHeroGenome(hero), hero);
      assert.equal(hero.startStar, star);
      assert.equal(hero.skills.filter(skill => skill.kind === 'active').length, budget.activeSlots);
      assert.ok(hero.skills.filter(skill => skill.kind === 'passive').length <= budget.passiveSlots);
      assert.ok(hero.statProfile.hp >= 1 - budget.variance - 1e-9);
      assert.ok(hero.statProfile.hp <= 1 + budget.variance + 1e-9);
      assert.ok(Math.abs(hero.statProfile.hp + hero.statProfile.atk - 2) < 1e-9);
      assert.equal(new Set(hero.skills.map(skill => skill.name)).size, hero.skills.length);
    }
  }
});

test('Genom mengubah identitas dan stat tanpa mengubah perkembangan level', () => {
  const genome = generateHeroGenome('hex-conversion', 3);
  const atOne = heroToHexSpec({ id: 'card-a', templateId: 'internal', genome, star: 3, level: 1 });
  const atTen = heroToHexSpec({ id: 'card-a', templateId: 'internal', genome, star: 3, level: 10 });
  assert.equal(atOne.name, genome.name);
  assert.equal(atOne.role, genome.role);
  assert.equal(atOne.element, genome.element);
  assert.ok(atTen.maxHp > atOne.maxHp);
  assert.ok(atTen.atk > atOne.atk);
  assert.deepEqual(atOne.skills.map(skill => skill.id), genome.skills.filter(skill => skill.kind === 'active' && skill.unlockStar === genome.startStar).map(skill => skill.name));
});

test('Variasi stat menukar HP dan ATK tetapi total baseline tetap seimbang', () => {
  const genome = generateHeroGenome('stat-profile', 5);
  const template = genomeToTemplate(genome, 'internal');
  const varied = heroStats(template, 5, 1);
  const neutral = heroStats({ role: template.role, startStar: template.startStar }, 5, 1);
  assert.equal(Math.sign(varied.hp - neutral.hp), -Math.sign(varied.atk - neutral.atk));
  assert.ok(Math.abs(varied.hp / neutral.hp + varied.atk / neutral.atk - 2) <= 0.011);
});

test('Kartu lama menjadi genom legacy tanpa menghilangkan progres atau efek', () => {
  const template = HERO_TEMPLATES.find(hero => hero.startStar === 7)!;
  const legacy = legacyHeroGenome(template, 'legacy-card-12345678');
  assert.equal(legacy.origin, 'legacy');
  assert.equal(legacy.startStar, template.startStar);
  assert.deepEqual(legacy.skills, template.skills);
  assert.equal(parseHeroGenome(legacy)?.version, 1);
  assert.notEqual(legacy.name, template.name);
});

console.log(`\n${passed} kelompok regresi Generator Hero lulus.`);
