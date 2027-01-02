/**
 * Balance sweep for Campaign: a bot plays the player party at a uniform power level
 * (1.0 = fresh 1★ hero of the same role) and we report the lowest level that clears each stage.
 * The bot is weaker than a thoughtful human, so the numbers are an upper bound on required power.
 * Usage: npm exec -- tsx scripts/hex-campaign-balance.ts [floor]
 */
import { HERO_ROLES, HERO_TEMPLATES } from '../lib/game-data';
import { runHexAutoPhase, startHexBotIfNeeded, type HexUnitSpec } from '../lib/hex-battle';
import { heroToHexSpec } from '../lib/hex-heroes';
import { CAMPAIGN_STAGES, createCampaignBattle, getDefaultCampaignFormation, type CampaignStage } from '../lib/hex-campaign';

const POWER_STEPS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 12];
const PARTY_ROLES = ['Guardian', 'Striker', 'Ranger', 'Mage', 'Support', 'Vanguard', 'Striker', 'Ranger', 'Mage', 'Guardian', 'Support', 'Vanguard'];

function party(size: number, power: number): HexUnitSpec[] {
  const used = new Set<string>();
  return PARTY_ROLES.slice(0, size).map(role => {
    const template = HERO_TEMPLATES.find(candidate => candidate.role === role && candidate.startStar <= 3 && !used.has(candidate.id))!;
    used.add(template.id);
    const spec = heroToHexSpec({ id: template.id, templateId: template.id, star: template.startStar, level: 1 });
    const base = HERO_ROLES[template.role];
    return { ...spec, maxHp: Math.round(base.hp * power), atk: Math.round(base.atk * power) };
  });
}

export function simulate(stage: CampaignStage, power: number): { won: boolean; rounds: number } {
  let state = createCampaignBattle(stage, party(stage.partySize, power), getDefaultCampaignFormation(stage, stage.partySize));
  let guard = 0;
  while (state.stage === 'battle' && guard < 400) {
    state = startHexBotIfNeeded(runHexAutoPhase(state));
    guard += 1;
  }
  return { won: state.winner === 'A', rounds: state.round };
}

const onlyFloor = Number(process.argv[2]) || null;
const rows: string[] = [];
for (const stage of CAMPAIGN_STAGES.filter(item => !onlyFloor || item.floor === onlyFloor)) {
  let result = 'tidak menang ≤12';
  for (const power of POWER_STEPS) {
    const outcome = simulate(stage, power);
    if (outcome.won) {
      result = `${power.toFixed(2)} (R${outcome.rounds})`;
      break;
    }
  }
  rows.push(`${stage.id.padEnd(5)} ${stage.objective.padEnd(9)} party ${String(stage.partySize).padStart(2)} · lawan ${String(stage.enemies.length).padStart(2)} · kekuatan musuh ${String(stage.enemyPower).padStart(3)} → min. kekuatan party ${result}`);
  console.log(rows.at(-1));
}
