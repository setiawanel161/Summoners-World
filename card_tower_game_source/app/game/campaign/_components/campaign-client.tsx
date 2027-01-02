'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  HEX_PASSIVE_INFO,
  applyHexAction,
  getHexBoard,
  getHexSkillArea,
  getHexSkillTargets,
  getLegalHexTargets,
  getReachableHexes,
  getSkillReadyIn,
  getSkillTargetCell,
  hasHexStatus,
  sameHex,
  type HexAction,
  type HexBattleState,
  type HexCell,
  type HexSkillTarget,
  type HexTarget,
  type HexUnit,
} from '@/lib/hex-battle';
import { heroToHexSpec, type HexHeroCard } from '@/lib/hex-heroes';
import { getHeroTemplate, getStarColor, starLabel } from '@/lib/game-data';
import {
  CAMPAIGN_FLOOR_COUNT,
  createCampaignBattle,
  getCampaignDeploymentCells,
  getDefaultCampaignFormation,
  getObjectiveLabel,
  type CampaignObjective,
  type CampaignStage,
} from '@/lib/hex-campaign';

type OwnedHero = HexHeroCard & {
  name: string;
  role: string;
  element: string;
};
type ActionMode = 'move' | 'attack' | 'skill' | null;
type StageView = CampaignStage & {
  unlocked: boolean;
  progress: { clearCount: number; bestRounds: number } | null;
};
type CampaignView = {
  campaignFloor: number;
  stages: StageView[];
};

const BOARD_SIZE = 760;
const BOARD_STEP = 42;
const keyOf = (cell: HexCell) => `${cell.q},${cell.r}`;
const center = (cell: HexCell) => ({
  x: BOARD_SIZE / 2 + (cell.q + cell.r / 2) * BOARD_STEP,
  y: BOARD_SIZE / 2 + (Math.sqrt(3) / 2) * cell.r * BOARD_STEP,
});
const hexPoints = (cell: HexCell) => {
  const point = center(cell);
  return Array.from({ length: 6 }, (_, i) => {
    const angle = ((30 + i * 60) * Math.PI) / 180;
    return `${point.x + 23 * Math.cos(angle)},${point.y + 23 * Math.sin(angle)}`;
  }).join(' ');
};

function objectiveDescription(objective: CampaignObjective): string {
  switch (objective) {
    case 'crystal': return 'Hancurkan Crystal lawan sebelum Crystal kita hancur.';
    case 'eliminate': return 'Kalahkan seluruh unit lawan.';
    case 'escort': return 'Kawal Kurir (NPC hijau, kamu yang menggerakkan; tidak bisa menyerang) sampai ke hex GOAL dan jaga tetap hidup.';
    case 'boss': return 'Kalahkan Boss Monster. Waspadai hex bertanda "!" — serangan boss jatuh di sana pada fase berikutnya.';
  }
}

function targetCellOf(state: HexBattleState, target: HexTarget): HexCell {
  if (target.type === 'crystal') return state.crystals[target.team].cell;
  return state.units.find(unit => unit.id === target.unitId)!.cell;
}

function heroPower(hero: OwnedHero): number {
  const spec = heroToHexSpec(hero);
  return spec.maxHp + spec.atk * 4;
}

export default function CampaignClient() {
  const [campaign, setCampaign] = useState<CampaignView | null>(null);
  const [heroes, setHeroes] = useState<OwnedHero[]>([]);
  const [floor, setFloor] = useState(1);
  const [stage, setStage] = useState<CampaignStage | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [positions, setPositions] = useState<Record<string, HexCell>>({});
  const [deployHeroId, setDeployHeroId] = useState<string | null>(null);
  const [battle, setBattle] = useState<HexBattleState | null>(null);
  const [actions, setActions] = useState<HexAction[]>([]);
  const [battleParty, setBattleParty] = useState<{ cardIds: string[]; formation: HexCell[] } | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [inspectUnitId, setInspectUnitId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<HexSkillTarget | null>(null);
  const [hoverCell, setHoverCell] = useState<HexCell | null>(null);
  const [message, setMessage] = useState('');
  const [rewardMessage, setRewardMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const board = useMemo(() => getHexBoard(), []);
  const deployCells = useMemo(() => (stage ? getCampaignDeploymentCells(stage) : []), [stage]);

  const loadCampaign = () => fetch('/api/game/campaign').then(response => {
    if (!response.ok) throw new Error('Progres Campaign tidak dapat dimuat.');
    return response.json() as Promise<CampaignView>;
  });

  useEffect(() => {
    Promise.all([
      loadCampaign(),
      fetch('/api/game/cards').then(response => {
        if (!response.ok) throw new Error('Daftar hero tidak dapat dimuat.');
        return response.json();
      }),
    ]).then(([campaignData, cards]) => {
      const owned: OwnedHero[] = (Array.isArray(cards) ? cards : []).flatMap(card => {
        const template = card.template ?? getHeroTemplate(card.templateId);
        return template ? [{
          id: card.id,
          templateId: card.templateId,
          genome: card.genome,
          star: card.star,
          level: card.level,
          weaponGrade: card.weaponGrade,
          name: template.name,
          role: template.role,
          element: template.element,
        }] : [];
      });
      setCampaign(campaignData);
      setHeroes(owned);
      const frontier = campaignData.stages.filter(item => item.unlocked).at(-1);
      if (frontier) setFloor(frontier.floor);
    }).catch(error => setLoadError(error instanceof Error ? error.message : 'Data Campaign gagal dimuat.'));
  }, []);

  const heroById = (id: string) => heroes.find(hero => hero.id === id);

  // --- Party & deployment ---------------------------------------------------
  const placeParty = (ids: string[], current: Record<string, HexCell>, target: CampaignStage) => {
    const allowed = getCampaignDeploymentCells(target);
    const next: Record<string, HexCell> = {};
    for (const id of ids) {
      const cell = current[id];
      if (cell && allowed.some(candidate => sameHex(candidate, cell)) &&
          !Object.values(next).some(used => sameHex(used, cell))) next[id] = cell;
    }
    const free = getDefaultCampaignFormation(target, allowed.length)
      .filter(cell => !Object.values(next).some(used => sameHex(used, cell)));
    for (const id of ids) {
      if (!next[id]) next[id] = free.shift()!;
    }
    return next;
  };

  const chooseParty = (ids: string[], target = stage) => {
    if (!target) return;
    setSelectedIds(ids);
    setPositions(current => placeParty(ids, current, target));
  };

  const openStage = (item: CampaignStage) => {
    setStage(item);
    const strongest = [...heroes].sort((a, b) => heroPower(b) - heroPower(a)).map(hero => hero.id);
    const kept = selectedIds.filter(id => heroById(id));
    const ids = [...kept, ...strongest.filter(id => !kept.includes(id))].slice(0, item.partySize);
    setSelectedIds(ids);
    setPositions(placeParty(ids, positions, item));
    setDeployHeroId(null);
    setMessage('');
  };

  const handleDeployClick = (cell: HexCell) => {
    const occupant = selectedIds.find(id => positions[id] && sameHex(positions[id], cell));
    if (!deployHeroId) {
      if (occupant) setDeployHeroId(occupant);
      return;
    }
    if (occupant === deployHeroId) {
      setDeployHeroId(null);
      return;
    }
    if (!deployCells.some(candidate => sameHex(candidate, cell))) {
      setMessage('Hero hanya dapat ditempatkan di zona deployment biru.');
      return;
    }
    setPositions(current => {
      const next = { ...current };
      if (occupant) next[occupant] = current[deployHeroId];
      next[deployHeroId] = { ...cell };
      return next;
    });
    setDeployHeroId(null);
    setMessage('');
  };

  const startBattle = (ids = selectedIds, formation = ids.map(id => positions[id])) => {
    if (!stage || ids.length !== stage.partySize) return;
    try {
      const party = ids.map(id => heroToHexSpec(heroById(id)!));
      setBattle(createCampaignBattle(stage, party, formation));
      setBattleParty({ cardIds: ids, formation });
      setActions([]);
      setSelectedUnitId(null);
      setInspectUnitId(null);
      setRewardMessage('');
      setMessage('');
      clearAction();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Pertarungan tidak dapat dimulai.');
    }
  };

  // --- Battle ---------------------------------------------------------------
  const currentUnit = battle?.units.find(unit => unit.id === selectedUnitId);
  const inspected = battle?.units.find(unit => unit.id === inspectUnitId) ?? currentUnit;
  const playerCanAct = battle?.stage === 'battle' && battle.activeTeam === 'A';
  const reachable = battle && currentUnit && actionMode === 'move' ? getReachableHexes(battle, currentUnit.id) : [];
  const legalTargets = battle && currentUnit && actionMode === 'attack' ? getLegalHexTargets(battle, currentUnit.id) : [];
  const skillTargets = battle && currentUnit && actionMode === 'skill' && skillId
    ? getHexSkillTargets(battle, currentUnit.id, skillId)
    : [];
  const skillTargetAt = (cell: HexCell) =>
    skillTargets.find(target => battle && currentUnit && sameHex(getSkillTargetCell(battle, currentUnit.id, target), cell));
  const previewTarget = pendingTarget ?? (hoverCell ? skillTargetAt(hoverCell) : undefined);
  const areaKeys = new Set(battle && currentUnit && skillId && previewTarget
    ? getHexSkillArea(battle, currentUnit.id, skillId, previewTarget).map(keyOf)
    : []);
  const movementKeys = new Set(reachable.map(keyOf));
  const targetKeys = new Set([
    ...legalTargets.map(target => keyOf(targetCellOf(battle!, target))),
    ...skillTargets.map(target => keyOf(getSkillTargetCell(battle!, currentUnit!.id, target))),
  ]);
  const warningKeys = new Map((battle?.warnings ?? []).flatMap(warning => warning.cells.map(cell => [keyOf(cell), warning] as const)));
  const hazardKeys = new Map((battle?.hazards ?? []).map(hazard => [keyOf(hazard.cell), hazard.team]));

  function clearAction() {
    setActionMode(null);
    setSkillId(null);
    setPendingTarget(null);
    setHoverCell(null);
  }

  const act = (action: HexAction, fallback: string, keepSelection = false) => {
    if (!battle) return;
    try {
      const next = applyHexAction(battle, action);
      setBattle(next);
      setActions(current => [...current, action]);
      if (!keepSelection || next.activeTeam !== 'A') setSelectedUnitId(null);
      clearAction();
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : fallback);
    }
  };

  const chooseSkill = (id: string) => {
    if (!battle || !currentUnit) return;
    const targets = getHexSkillTargets(battle, currentUnit.id, id);
    setActionMode('skill');
    setSkillId(id);
    setHoverCell(null);
    setPendingTarget(targets.length === 1 && targets[0].type === 'self' ? targets[0] : null);
    setMessage(targets.length === 0 ? 'Tidak ada target legal untuk skill ini.' : '');
  };

  const handleBattleClick = (cell: HexCell) => {
    if (!battle) return;
    const unitAtCell = battle.units.find(unit => unit.alive && sameHex(unit.cell, cell));
    if (!playerCanAct) {
      if (unitAtCell) setInspectUnitId(unitAtCell.id);
      return;
    }
    if (actionMode === 'move' && currentUnit) {
      if (!movementKeys.has(keyOf(cell))) {
        setMessage('Hex itu bukan tujuan gerak yang legal.');
        return;
      }
      act({ type: 'move', unitId: currentUnit.id, cell }, 'Gerakan tidak dapat dilakukan.', true);
      return;
    }
    if (actionMode === 'attack' && currentUnit) {
      const target = legalTargets.find(candidate => sameHex(targetCellOf(battle, candidate), cell));
      if (!target) {
        setMessage('Tidak ada target serangan legal di hex itu.');
        return;
      }
      act({ type: 'attack', unitId: currentUnit.id, target }, 'Serangan tidak dapat dilakukan.');
      return;
    }
    if (actionMode === 'skill' && currentUnit) {
      const target = skillTargetAt(cell);
      if (!target) {
        setMessage('Pilih hex target yang disorot.');
        return;
      }
      setPendingTarget(target);
      return;
    }
    if (!unitAtCell) return;
    setInspectUnitId(unitAtCell.id);
    if (unitAtCell.team === 'A' && !unitAtCell.acted) {
      setSelectedUnitId(unitAtCell.id);
      clearAction();
    }
  };

  const finishBattle = async () => {
    if (!stage || !battle || !battleParty || battle.winner !== 'A' || saving || rewardMessage) return;
    setSaving(true);
    try {
      const response = await fetch('/api/game/campaign/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stageId: stage.id, ...battleParty, actions }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Hadiah Campaign gagal disimpan.');
      setRewardMessage(
        `${result.rewards.firstClear ? 'Pertama kali selesai — ' : 'Stage diulang — '}` +
        `${result.rewards.xpPerHero} XP per hero, ${result.rewards.coins} Gold` +
        (result.rewards.gems ? `, ${result.rewards.gems} Gems.` : '.'),
      );
      setCampaign(await loadCampaign());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Hadiah Campaign gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const leaveBattle = () => {
    setBattle(null);
    setBattleParty(null);
    setActions([]);
    setRewardMessage('');
    setMessage('');
  };

  if (loadError) return <main className="mx-auto max-w-3xl p-6"><p role="alert">{loadError}</p></main>;
  if (!campaign) return <main className="mx-auto max-w-3xl p-6 text-muted-foreground">Memuat Campaign...</main>;

  const floorStages = campaign.stages.filter(item => item.floor === floor);
  const previewEnemies = stage ? stage.enemyFormation.map((cell, index) => ({ cell, spec: stage.enemies[index] })) : [];

  const renderBoard = (mode: 'deploy' | 'battle') => (
    <svg viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`} className="w-full rounded-lg bg-slate-950" role="img" aria-label="Papan Campaign Menara Hex">
      {board.map(cell => {
        const key = keyOf(cell);
        const point = center(cell);
        const source = mode === 'battle' ? battle! : null;
        const obstacle = (source?.obstacles ?? stage!.obstacles).some(block => sameHex(block, cell));
        const goalCell = source
          ? (source.objective.type === 'escort' ? source.objective.goal : null)
          : stage!.escort?.goal ?? null;
        const goal = goalCell ? sameHex(goalCell, cell) : false;
        const crystalSide = stage!.objective === 'crystal'
          ? (['A', 'B'] as const).find(side => sameHex(side === 'A' ? { q: -4, r: 0 } : { q: 4, r: 0 }, cell))
          : undefined;
        const crystalHp = crystalSide && source ? source.crystals[crystalSide].hp : null;

        let unit: Pick<HexUnit, 'team' | 'label' | 'hp' | 'maxHp' | 'objectiveTarget' | 'npc' | 'id' | 'acted'> | undefined;
        if (source) {
          unit = source.units.find(candidate => candidate.alive && sameHex(candidate.cell, cell));
        } else {
          const heroId = selectedIds.find(id => positions[id] && sameHex(positions[id], cell));
          const hero = heroId ? heroById(heroId) : undefined;
          const enemy = previewEnemies.find(item => sameHex(item.cell, cell));
          if (hero) {
            unit = { id: hero.id, team: 'A', label: hero.name.slice(0, 4), hp: 0, maxHp: 0, acted: false };
          } else if (enemy) {
            unit = { id: `e${key}`, team: 'B', label: enemy.spec.label, hp: enemy.spec.maxHp, maxHp: enemy.spec.maxHp, objectiveTarget: enemy.spec.objectiveTarget, acted: false };
          } else if (stage!.escort && sameHex(stage!.escort.start, cell)) {
            unit = { id: 'n1', team: 'A', label: 'KUR', hp: stage!.escort.courier.maxHp, maxHp: stage!.escort.courier.maxHp, npc: true, acted: false };
          }
        }

        const deployable = mode === 'deploy' && deployCells.some(candidate => sameHex(candidate, cell));
        const warning = warningKeys.get(key);
        const hazard = hazardKeys.get(key);
        const selected = mode === 'deploy' ? unit?.id === deployHeroId : unit?.id === selectedUnitId;
        const fill = obstacle ? '#475569'
          : areaKeys.has(key) ? '#6b21a8'
            : warning ? (warning.team === 'B' ? '#9a3412' : '#1e3a8a')
              : targetKeys.has(key) ? '#7f1d1d'
                : movementKeys.has(key) ? '#164e63'
                  : goal ? '#854d0e'
                    : deployable ? '#0c4a6e'
                      : hazard ? '#3f1d38'
                        : '#17212b';
        const stroke = selected ? '#facc15'
          : warning ? '#fb923c'
            : targetKeys.has(key) ? '#fb7185'
              : movementKeys.has(key) || deployable ? '#38bdf8'
                : goal ? '#fbbf24'
                  : '#334155';
        const unitFill = !unit ? '' : unit.npc ? '#16a34a' : unit.team === 'A' ? '#0284c7' : unit.objectiveTarget ? '#b91c1c' : '#ea580c';
        return (
          <g
            key={key}
            onClick={() => (mode === 'deploy' ? handleDeployClick(cell) : handleBattleClick(cell))}
            onMouseEnter={() => mode === 'battle' && actionMode === 'skill' && !pendingTarget && setHoverCell(cell)}
            onMouseLeave={() => mode === 'battle' && setHoverCell(null)}
            className="cursor-pointer"
          >
            <polygon points={hexPoints(cell)} fill={fill} stroke={stroke} strokeWidth={selected || warning || targetKeys.has(key) || movementKeys.has(key) || goal ? 2 : 1} />
            {obstacle && <text x={point.x} y={point.y + 5} textAnchor="middle" fill="#e2e8f0" fontSize="14">◆</text>}
            {goal && !unit && <text x={point.x} y={point.y + 4} textAnchor="middle" fill="#fff7ed" fontSize="11" fontWeight="700">GOAL</text>}
            {crystalSide && !unit && (
              <text x={point.x} y={point.y + 4} textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">
                C{crystalSide}{crystalHp !== null ? ` ${crystalHp}` : ''}
              </text>
            )}
            {warning && <text x={point.x + 14} y={point.y - 10} textAnchor="middle" fill="#fdba74" fontSize="13" fontWeight="900">!</text>}
            {unit && (
              <>
                <circle cx={point.x} cy={point.y} r={unit.objectiveTarget ? 16 : 13} fill={unitFill} stroke={selected ? '#facc15' : unit.objectiveTarget ? '#fde047' : '#0f172a'} strokeWidth="2" opacity={mode === 'battle' && unit.team === 'A' && unit.acted ? 0.55 : 1} />
                <text x={point.x} y={point.y + 3} textAnchor="middle" fill="white" fontSize="7" fontWeight="700">{unit.objectiveTarget ? 'BOSS' : unit.label}</text>
                {unit.maxHp > 0 && <text x={point.x} y={point.y + 22} textAnchor="middle" fill="white" fontSize="8">{unit.hp}</text>}
              </>
            )}
            {!unit && !obstacle && !goal && !crystalSide && <text x={point.x} y={point.y + 3} textAnchor="middle" fill="#64748b" fontSize="7">{cell.q},{cell.r}</text>}
          </g>
        );
      })}
    </svg>
  );

  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <Link href="/game" className="text-sm text-muted-foreground hover:text-foreground">← Menu utama</Link>
          <h1 className="mt-2 text-2xl font-bold">Campaign — Menara Hex</h1>
          <p className="text-sm text-muted-foreground">10 lantai · 5 stage per lantai · Boss setiap stage ke-5 · Stat hero asli</p>
        </div>
        {!battle && <span className="rounded border border-border px-3 py-2 text-sm">Lantai terbuka: {Math.min(campaign.campaignFloor, CAMPAIGN_FLOOR_COUNT)}</span>}
      </div>

      {!battle && !stage && (
        <>
          <nav className="mb-4 flex flex-wrap gap-2" aria-label="Pilih lantai">
            {Array.from({ length: CAMPAIGN_FLOOR_COUNT }, (_, index) => index + 1).map(number => {
              const stages = campaign.stages.filter(item => item.floor === number);
              const open = stages.some(item => item.unlocked);
              const cleared = stages.every(item => item.progress);
              return (
                <button
                  key={number}
                  type="button"
                  disabled={!open}
                  onClick={() => setFloor(number)}
                  className={`rounded-md border px-3 py-1.5 text-sm disabled:opacity-40 ${floor === number ? 'border-primary bg-primary/15 font-semibold' : 'border-border'}`}
                >
                  Lantai {number}{cleared ? ' ✓' : ''}
                </button>
              );
            })}
          </nav>
          <p className="mb-3 text-sm text-muted-foreground">Lantai {floor} · {floorStages[0]?.floorName}</p>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {floorStages.map(item => (
              <article key={item.id} className={`rounded-xl border p-4 ${item.isBoss ? 'border-rose-500/60' : 'border-border'} ${item.unlocked ? 'bg-card' : 'bg-card/40 opacity-70'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">{item.id} · {item.name}</h2>
                  {item.progress && <span className="text-xs text-emerald-400">Selesai {item.progress.clearCount}× · {item.progress.bestRounds}R</span>}
                </div>
                <p className={`mt-2 text-sm ${item.isBoss ? 'text-rose-300' : 'text-primary'}`}>{item.isBoss ? 'BOSS · ' : ''}{getObjectiveLabel(item.objective)}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.briefing}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Party {item.partySize} hero · {item.enemies.length} lawan · maks. {item.maxRounds} ronde · Kekuatan musuh {item.enemyPower}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Hadiah: {item.rewards.xp} XP/hero · {item.rewards.coins} Gold · {item.rewards.firstClearGems} Gems (pertama)</p>
                <button
                  type="button"
                  disabled={!item.unlocked || heroes.length < item.partySize}
                  onClick={() => openStage(item)}
                  className="mt-4 w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
                >
                  {!item.unlocked ? 'Terkunci' : heroes.length < item.partySize ? `Butuh ${item.partySize} hero` : 'Siapkan party'}
                </button>
              </article>
            ))}
          </section>
        </>
      )}

      {!battle && stage && (
        <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <button type="button" onClick={() => setStage(null)} className="text-sm text-muted-foreground hover:text-foreground">← Kembali ke daftar stage</button>
          <h2 className="mt-3 text-xl font-bold">{stage.id} · {stage.name}{stage.isBoss ? ' (BOSS)' : ''}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{objectiveDescription(stage.objective)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Maks. {stage.maxRounds} ronde · Kekuatan musuh {stage.enemyPower}% dari hero 1★ baru</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              {renderBoard('deploy')}
              <p className="mt-2 text-xs text-muted-foreground">
                Klik hero di papan, lalu klik hex biru untuk memindahkan atau menukar posisi. Oranye = lawan, merah = boss, hijau = Kurir.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Party {selectedIds.length}/{stage.partySize}</span>
                <button
                  type="button"
                  onClick={() => chooseParty([...heroes].sort((a, b) => heroPower(b) - heroPower(a)).slice(0, stage.partySize).map(hero => hero.id))}
                  className="rounded border border-border px-2 py-1 text-xs hover:bg-accent"
                >
                  Pilih terkuat
                </button>
              </div>
              <div className="mt-2 max-h-[560px] space-y-1 overflow-auto pr-1">
                {heroes.map(hero => {
                  const chosen = selectedIds.includes(hero.id);
                  return (
                    <button
                      type="button"
                      key={hero.id}
                      aria-pressed={chosen}
                      onClick={() => chooseParty(chosen
                        ? selectedIds.filter(id => id !== hero.id)
                        : selectedIds.length < stage.partySize ? [...selectedIds, hero.id] : selectedIds)}
                      className={`w-full rounded-md border p-2 text-left text-xs ${chosen ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'} ${deployHeroId === hero.id ? 'ring-1 ring-yellow-400' : ''}`}
                    >
                      <span className="font-semibold">{hero.name} <span className={getStarColor(hero.star)}>{starLabel(hero.star)}</span> Lv{hero.level}</span>
                      <span className="block text-muted-foreground">{hero.role} · {hero.element}{hero.weaponGrade ? ` · Senjata ★${hero.weaponGrade}` : ''}</span>
                    </button>
                  );
                })}
              </div>
              {message && <p role="status" className="mt-3 text-sm text-rose-300">{message}</p>}
              <button type="button" disabled={selectedIds.length !== stage.partySize} onClick={() => startBattle()} className="mt-3 w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">
                Mulai Stage
              </button>
            </div>
          </div>
        </section>
      )}

      {battle && stage && (
        <>
          <section className="mb-3 grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="font-semibold">{stage.id} · {stage.name} — {getObjectiveLabel(stage.objective)}</p>
              <p className="text-sm text-muted-foreground">{objectiveDescription(stage.objective)}</p>
              {battle.objective.type === 'escort' && (() => {
                const courier = battle.units.find(unit => unit.npc);
                return <p className="text-xs text-amber-300">Kurir {courier?.hp ?? 0}/{courier?.maxHp ?? 0} HP · tujuan ({battle.objective.goal.q}, {battle.objective.goal.r})</p>;
              })()}
              {battle.objective.type === 'boss' && (() => {
                const boss = battle.units.find(unit => unit.objectiveTarget);
                return boss && <p className="text-xs text-rose-300">{boss.name}: {boss.hp}/{boss.maxHp} HP{boss.phaseTriggered ? ' · Fase 2' : ''}</p>;
              })()}
              {battle.objective.type === 'crystal' && <p className="text-xs text-sky-300">Crystal A {battle.crystals.A.hp}/{battle.crystals.A.maxHp} · Crystal B {battle.crystals.B.hp}/{battle.crystals.B.maxHp}</p>}
            </div>
            <div className="rounded-lg border border-border bg-card p-3 text-sm">
              Ronde {battle.round}/{battle.roundLimit} · {battle.activeTeam === 'A' ? 'Fase pemain' : 'Fase lawan'}
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="rounded-xl border border-border bg-card p-2">
              {renderBoard('battle')}
              {battle.stage === 'battle' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted || currentUnit.moved} onClick={() => { clearAction(); setActionMode('move'); }} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Gerak</button>
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted || currentUnit.npc} onClick={() => { clearAction(); setActionMode('attack'); }} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Serang</button>
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted} onClick={() => currentUnit && act({ type: 'pass', unitId: currentUnit.id }, 'Tidak dapat menahan.')} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Tahan</button>
                  {actionMode && <button type="button" onClick={clearAction} className="rounded-md border border-border px-3 py-2 text-sm">Batal</button>}
                  <button type="button" disabled={!playerCanAct} onClick={() => act({ type: 'end' }, 'Fase tidak dapat diakhiri.')} className="ml-auto rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">Akhiri fase</button>
                </div>
              ) : (
                <div className="mt-3 rounded-lg border border-border p-3 text-center">
                  <p className="font-semibold">{battle.winner === 'A' ? 'Stage berhasil!' : 'Stage gagal.'}</p>
                  <p className="text-sm text-muted-foreground">{battle.log.at(-1)}</p>
                  {battle.winner === 'A' && <button type="button" disabled={saving || Boolean(rewardMessage)} onClick={finishBattle} className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">{saving ? 'Memverifikasi...' : rewardMessage ? 'Hadiah tersimpan' : 'Klaim hadiah'}</button>}
                  {rewardMessage && <p role="status" className="mt-2 text-sm text-emerald-400">{rewardMessage}</p>}
                  <div className="mt-3 flex justify-center gap-2">
                    {battleParty && <button type="button" onClick={() => startBattle(battleParty.cardIds, battleParty.formation)} className="rounded-md border border-border px-4 py-2 text-sm">Ulangi</button>}
                    <button type="button" onClick={leaveBattle} className="rounded-md border border-border px-4 py-2 text-sm">Atur party</button>
                    <button type="button" onClick={() => { leaveBattle(); setStage(null); }} className="rounded-md border border-border px-4 py-2 text-sm">Daftar stage</button>
                  </div>
                </div>
              )}
            </div>
            <aside className="space-y-3">
              {currentUnit && battle.stage === 'battle' && (
                <div className="rounded-xl border border-primary/50 bg-card p-3 text-xs">
                  <h3 className="text-sm font-semibold">{currentUnit.name}</h3>
                  <p className="text-muted-foreground">{currentUnit.role} · {currentUnit.element} · {currentUnit.hp}/{currentUnit.maxHp} HP · {currentUnit.atk} ATK · Gerak {currentUnit.movement} · Jangkauan {currentUnit.range}</p>
                  {currentUnit.passives.map(passive => <p key={passive} className="mt-1 text-muted-foreground">Pasif: {HEX_PASSIVE_INFO[passive]}</p>)}
                  <div className="mt-2 grid gap-1">
                    {currentUnit.skills.map(skill => {
                      const wait = getSkillReadyIn(battle, currentUnit, skill.id);
                      const silenced = hasHexStatus(currentUnit, 'silence');
                      const active = actionMode === 'skill' && skillId === skill.id;
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          title={skill.desc}
                          disabled={!playerCanAct || currentUnit.acted || wait > 0 || silenced}
                          onClick={() => chooseSkill(skill.id)}
                          className={`rounded-md border px-2 py-1 text-left disabled:opacity-40 ${active ? 'border-purple-400 bg-purple-500/10 text-purple-200' : 'border-border hover:bg-accent'}`}
                        >
                          <span className="flex font-semibold">{skill.name}<span className="ml-auto font-normal text-muted-foreground">{silenced ? 'Bisu' : wait > 0 ? `${wait} giliran` : `CD ${skill.cooldown}`}</span></span>
                          <span className="block text-muted-foreground">{skill.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                  {pendingTarget && skillId && (
                    <button type="button" onClick={() => act({ type: 'skill', unitId: currentUnit.id, skillId, target: pendingTarget }, 'Skill tidak dapat dipakai.')} className="mt-2 w-full rounded-md bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-600">
                      Konfirmasi skill (area ungu)
                    </button>
                  )}
                </div>
              )}
              {inspected && inspected.id !== currentUnit?.id && (
                <div className="rounded-xl border border-border bg-card p-3 text-xs">
                  <h3 className="text-sm font-semibold">{inspected.name}{inspected.objectiveTarget ? ' (BOSS)' : inspected.npc ? ' (NPC)' : ''}</h3>
                  <p className="text-muted-foreground">{inspected.role} · {inspected.element} · {inspected.hp}/{inspected.maxHp} HP · {inspected.atk} ATK · Gerak {inspected.movement} · Jangkauan {inspected.range}</p>
                  {inspected.passives.map(passive => <p key={passive} className="mt-1 text-muted-foreground">Pasif: {HEX_PASSIVE_INFO[passive]}</p>)}
                  {inspected.skills.map(skill => <p key={skill.id} className="mt-1 text-muted-foreground">Skill: {skill.name} — {skill.desc}</p>)}
                </div>
              )}
              {battle.warnings.length > 0 && (
                <div className="rounded-xl border border-orange-500/60 bg-card p-3 text-xs text-orange-200">
                  {battle.warnings.map(warning => (
                    <p key={`${warning.sourceId}-${warning.triggerPhase}`}>⚠ {warning.skillName} akan menghantam {warning.cells.length} hex bertanda &quot;!&quot; — keluar dari area!</p>
                  ))}
                </div>
              )}
              <div className="rounded-xl border border-border bg-card p-3">
                <h3 className="font-semibold">Unit pemain</h3>
                <div className="mt-2 space-y-1">
                  {battle.units.filter(unit => unit.team === 'A').map(unit => (
                    <button type="button" key={unit.id} onClick={() => {
                      setInspectUnitId(unit.id);
                      if (playerCanAct && unit.alive && !unit.acted) {
                        setSelectedUnitId(unit.id);
                        clearAction();
                      }
                    }} className={`w-full rounded border px-2 py-1 text-left text-xs ${selectedUnitId === unit.id ? 'border-primary bg-primary/10' : 'border-border'} ${!unit.alive ? 'opacity-40' : ''}`}>
                      {unit.npc ? '🛡 ' : ''}{unit.name} · {unit.hp}/{unit.maxHp} HP · {unit.npc ? 'NPC · ' : ''}{unit.acted ? 'Selesai' : 'Siap'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card p-3">
                <h3 className="font-semibold">Catatan pertarungan</h3>
                <ol className="mt-2 max-h-64 space-y-1 overflow-auto text-xs text-muted-foreground">
                  {battle.log.slice(-16).reverse().map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}
                </ol>
              </div>
            </aside>
          </div>
          {message && <p role="status" className="mt-3 rounded border border-border bg-card p-2 text-sm">{message}</p>}
        </>
      )}
    </main>
  );
}
