import {
  HERO_ROLES,
  getHeroTemplate,
  heroStats,
  isSkillUnlocked,
  type HeroRole,
} from './game-data';
import type { HexPassive, HexSkill, HexUnitSpec } from './hex-battle';

/** 'hero' uses each hero's real star, level and weapon; 'equal' gives every hero its role base stats. */
export type HexStatMode = 'hero' | 'equal';

export const HEX_STAT_MODE_LABELS: Record<HexStatMode, string> = {
  hero: 'Stat Hero',
  equal: 'Stat Setara',
};

/** Crystal length options in standard hits; scaled by the team's average attack. */
export const HEX_CRYSTAL_HITS = [32, 48] as const;
export type HexCrystalHits = typeof HEX_CRYSTAL_HITS[number];

/** Role base attack is 10× the old prototype profiles, so a standard hit is 10 crystal HP. */
const CRYSTAL_HP_PER_HIT = 10;

export interface HexHeroCard {
  id: string;
  templateId: string;
  star: number;
  level: number;
  weaponGrade?: number | null;
}

export function heroToHexSpec(card: HexHeroCard, mode: HexStatMode): HexUnitSpec {
  const template = getHeroTemplate(card.templateId);
  if (!template) throw new Error('Hero tidak dikenal.');
  const role = HERO_ROLES[template.role];
  const stats = mode === 'hero'
    ? heroStats(template, card.star, card.level, card.weaponGrade)
    : heroStats({ role: template.role, startStar: 1 }, 1, 1);

  const unlocked = template.skills.filter(skill => skill.combat && isSkillUnlocked(skill, card.star));
  const skills: HexSkill[] = unlocked.flatMap(skill => skill.kind === 'active' && skill.battle
    ? [{ id: skill.name, name: skill.name, desc: skill.desc, cooldown: skill.cooldown ?? 0, effect: skill.battle }]
    : []);
  const passives: HexPassive[] = unlocked.flatMap(skill => skill.kind === 'passive' && skill.battlePassive
    ? [skill.battlePassive]
    : []);

  return {
    name: template.name,
    label: template.name.slice(0, 4),
    role: template.role,
    element: template.element,
    maxHp: stats.hp,
    atk: stats.atk,
    movement: role.movement,
    range: role.range,
    skills,
    passives,
    heroId: card.id,
    star: card.star,
    level: card.level,
    weaponGrade: mode === 'hero' ? card.weaponGrade ?? null : null,
  };
}

/** Average ATK relative to the role base; 1 in Stat Setara so the crystal needs the same number of hits. */
export function teamPowerFactor(specs: HexUnitSpec[]): number {
  if (specs.length === 0) return 1;
  const total = specs.reduce((sum, spec) => sum + spec.atk / HERO_ROLES[spec.role as HeroRole].atk, 0);
  return total / specs.length;
}

export function teamCrystalHp(specs: HexUnitSpec[], hits: HexCrystalHits): number {
  return Math.max(1, Math.round(hits * CRYSTAL_HP_PER_HIT * teamPowerFactor(specs)));
}
