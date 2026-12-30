import assert from 'node:assert/strict';
import {
  HERO_ROLES, HERO_TEMPLATES, MAX_STAR_BY_START, PRIME_STAR, STAR_GACHA_RATES, STAR_LEVEL_CAPS,
  canPromote, heroStats, isSkillUnlocked, rollStartStar, type HeroRole,
} from '../lib/game-data';
import { legacyCardGold } from './convert-legacy-cards';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`LULUS: ${name}`);
}

const template = (startStar: number, role: HeroRole = 'Striker') => ({ role, startStar });

test('Bintang awal lebih tinggi selalu lebih kuat pada bintang dan level yang sama', () => {
  for (const role of Object.keys(HERO_ROLES) as HeroRole[]) {
    for (let start = 2; start <= 7; start += 1) {
      for (let star = start; star <= MAX_STAR_BY_START[start - 1]; star += 1) {
        for (let level = 1; level <= STAR_LEVEL_CAPS[star]; level += 1) {
          const lower = heroStats(template(start - 1, role), star, level);
          const higher = heroStats(template(start, role), star, level);
          const where = `${role} ${start - 1}★ vs ${start}★ di ${star}★ Lv.${level}`;
          assert.ok(higher.hp >= lower.hp && higher.atk >= lower.atk, where);
          assert.ok(higher.hp + higher.atk > lower.hp + lower.atk, where);
        }
      }
    }
  }
});

test('Naik bintang mereset level ke 1 tanpa menurunkan stat', () => {
  const t = template(3);
  const before = heroStats(t, 3, STAR_LEVEL_CAPS[3]);
  const after = heroStats(t, 4, 1);
  assert.deepEqual(after, before);
});

test('Batas bintang: 1★/2★ sampai 4★, 6★ maks 7★ tanpa Prime, hanya 7★ yang mencapai Prime', () => {
  assert.equal(canPromote(1, 4, STAR_LEVEL_CAPS[4]), false);
  assert.equal(canPromote(2, 3, STAR_LEVEL_CAPS[3]), true);
  assert.equal(canPromote(6, 6, STAR_LEVEL_CAPS[6]), true);
  assert.equal(canPromote(6, 7, STAR_LEVEL_CAPS[7]), false);
  assert.equal(canPromote(7, 7, STAR_LEVEL_CAPS[7]), true);
  assert.equal(canPromote(7, 7, STAR_LEVEL_CAPS[7] - 1), false);
  assert.throws(() => heroStats(template(6), PRIME_STAR, 1));
  assert.equal(STAR_LEVEL_CAPS[PRIME_STAR], 99);
});

test('Kit skill mengikuti bintang awal dan terbuka sesuai bintang', () => {
  const expected: Record<number, { actives: number; passives: number }> = {
    1: { actives: 0, passives: 1 }, 2: { actives: 0, passives: 1 }, 3: { actives: 3, passives: 1 },
    4: { actives: 3, passives: 1 }, 5: { actives: 3, passives: 1 }, 6: { actives: 3, passives: 1 }, 7: { actives: 3, passives: 2 },
  };
  for (const hero of HERO_TEMPLATES) {
    const kinds = { actives: hero.skills.filter(s => s.kind === 'active').length, passives: hero.skills.filter(s => s.kind === 'passive').length };
    assert.deepEqual(kinds, expected[hero.startStar], hero.name);
    assert.ok(hero.skills.every(s => s.unlockStar >= hero.startStar && s.unlockStar <= MAX_STAR_BY_START[hero.startStar]), hero.name);
    if (hero.startStar <= 2) assert.ok(hero.skills.every(s => !s.combat), hero.name);
  }
  const kael = HERO_TEMPLATES.find(h => h.startStar === 3)!;
  assert.equal(kael.skills.filter(s => isSkillUnlocked(s, 3)).length, 2);
  assert.equal(kael.skills.filter(s => isSkillUnlocked(s, 5)).length, 4);
  const aurelia = HERO_TEMPLATES.find(h => h.startStar === 7)!;
  assert.equal(aurelia.skills.filter(s => !isSkillUnlocked(s, 7)).length, 1);
  assert.equal(aurelia.skills.filter(s => isSkillUnlocked(s, PRIME_STAR)).length, 5);
});

test('Peluang gacha berjumlah 100% dan batas undian tepat', () => {
  assert.ok(Math.abs(STAR_GACHA_RATES.reduce((sum, r) => sum + r.rate, 0) - 1) < 1e-12);
  assert.equal(rollStartStar(0), 1);
  assert.equal(rollStartStar(0.3999), 1);
  assert.equal(rollStartStar(0.4), 2);
  assert.equal(rollStartStar(0.9), 4);
  assert.equal(rollStartStar(0.999), 5);
  assert.equal(rollStartStar(0.999999), 7);
});

test('Konversi kartu lama ke gold', () => {
  assert.equal(legacyCardGold('R', 1), 150);
  assert.equal(legacyCardGold('SR', 3), 450);
  assert.equal(legacyCardGold('SSR', 10), 1500);
});

console.log(`${passed} grup tes lulus.`);
