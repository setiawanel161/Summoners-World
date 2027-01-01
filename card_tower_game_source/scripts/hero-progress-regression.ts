import assert from 'node:assert/strict';
import {
  ELEMENTS, HERO_ROLES, HERO_TEMPLATES, MAX_STAR_BY_START, PRIME_STAR, STAR_GACHA_RATES, STAR_LEVEL_CAPS,
  applyXp, canPromote, fodderXp, heroStats, investedXp, isSkillUnlocked, potionRecipe, potionSuccessRate,
  rollStartStar, synthesisGoldCost, xpToNextLevel, type HeroRole,
  canEquipWeapon, itemName, weaponAtkMultiplier, weaponRecipe, weaponSuccessRate,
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
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, PRIME_STAR].map(s => STAR_LEVEL_CAPS[s]), [20, 40, 60, 80, 100, 150, 250, 250]);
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

test('Roster 60 hero unik, seimbang per role dan elemen', () => {
  assert.equal(HERO_TEMPLATES.length, 60);
  assert.equal(new Set(HERO_TEMPLATES.map(h => h.id)).size, 60);
  assert.equal(new Set(HERO_TEMPLATES.map(h => h.name)).size, 60);
  const count = (key: (h: typeof HERO_TEMPLATES[number]) => string | number) =>
    HERO_TEMPLATES.reduce<Record<string, number>>((acc, h) => ({ ...acc, [key(h)]: (acc[key(h)] ?? 0) + 1 }), {});
  assert.deepEqual(count(h => h.startStar), { 1: 10, 2: 10, 3: 14, 4: 12, 5: 7, 6: 4, 7: 3 });
  assert.ok(Object.keys(HERO_ROLES).every(role => count(h => h.role)[role] === 10));
  assert.ok(ELEMENTS.every(element => count(h => h.element)[element] === 10));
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

test('XP menaikkan level, berhenti di batas level, dan sisa XP hangus', () => {
  assert.equal(xpToNextLevel(1, 1), 20);
  assert.deepEqual(applyXp(1, 1, 0, 50), { level: 2, xp: 30, applied: 50, wasted: 0 });
  const toCap = investedXp(1, 1, STAR_LEVEL_CAPS[1], 0);
  assert.deepEqual(applyXp(1, 1, 0, toCap), { level: 20, xp: 0, applied: toCap, wasted: 0 });
  assert.deepEqual(applyXp(1, 19, 5, 1000), { level: 20, xp: 0, applied: 375, wasted: 625 });
  assert.equal(synthesisGoldCost(375), 38);
});

test('XP hero bahan: dasar bintang awal + 50% XP tertanam, bonus elemen sama +20%', () => {
  const fodder = { startStar: 1, star: 1, level: 1, xp: 0, element: 'Api' };
  assert.equal(fodderXp(fodder, 'Air'), 100);
  assert.equal(fodderXp(fodder, 'Api'), 120);
  const grown = { ...fodder, level: 2, xp: 10 };
  assert.equal(investedXp(1, 1, 2, 10), 30);
  assert.equal(fodderXp(grown, 'Air'), 115);
  assert.equal(investedXp(1, 2, 1, 0), investedXp(1, 1, 20, 0));
});

test('Resep racikan dan peluang dengan pity', () => {
  assert.deepEqual(potionRecipe(1), { ingredients: [{ id: 'herb-1', quantity: 3 }], gold: 100 });
  assert.deepEqual(potionRecipe(7), { ingredients: [{ id: 'herb-7', quantity: 3 }, { id: 'herb-6', quantity: 2 }], gold: 4900 });
  assert.equal(potionSuccessRate(7, 0), 0.1);
  assert.ok(Math.abs(potionSuccessRate(7, 3) - 0.25) < 1e-9);
  assert.equal(potionSuccessRate(2, 10), 1);
});

test('Tempa senjata: resep, bonus ATK, syarat bintang, dan nama item', () => {
  assert.deepEqual(weaponRecipe(1), { ingredients: [{ id: 'ore-1', quantity: 3 }], gold: 100 });
  assert.deepEqual(weaponRecipe(4), { ingredients: [{ id: 'ore-4', quantity: 3 }, { id: 'ore-3', quantity: 2 }], gold: 1600 });
  assert.equal(weaponSuccessRate(7, 3), potionSuccessRate(7, 3));
  assert.ok(Math.abs(weaponAtkMultiplier(3) - 1.15) < 1e-9);
  assert.equal(weaponAtkMultiplier(null), 1);
  assert.ok(canEquipWeapon(3, 3));
  assert.ok(!canEquipWeapon(3, 4));
  assert.ok(canEquipWeapon(PRIME_STAR, 7));
  assert.ok(!canEquipWeapon(PRIME_STAR, 8));
  const t = template(3, 'Striker');
  const bare = heroStats(t, 3, 10);
  const armed = heroStats(t, 3, 10, 3);
  assert.equal(armed.hp, bare.hp);
  assert.ok(armed.atk > bare.atk);
  assert.equal(itemName('ore-1'), 'Bijih Besi');
  assert.equal(itemName('weapon-5'), 'Senjata Tempa ★5');
});

console.log(`${passed} grup tes lulus.`);
