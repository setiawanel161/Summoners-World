'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  DEFAULT_PLAYER_FORMATION,
  attackHexTarget,
  createHexBattle,
  endHexPhase,
  getHexBoard,
  getHexSkillArea,
  getHexSkillTargets,
  getLegalHexTargets,
  getReachableHexes,
  getSkillTargetCell,
  isDeploymentHex,
  moveHexUnit,
  passHexUnit,
  sameHex,
  startHexBotIfNeeded,
  castHexSkill,
  type HexBattleState,
  type HexCell,
} from '@/lib/hex-battle';
import { heroToHexSpec, type HexHeroCard, type HexStatMode } from '@/lib/hex-heroes';
import { getHeroTemplate, getStarColor, starLabel } from '@/lib/game-data';
import { getObjectiveLabel, type CampaignObjective, type CampaignStage } from '@/lib/hex-campaign';

type OwnedHero = HexHeroCard & {
  name: string;
  role: string;
  element: string;
};
type ActionMode = 'move' | 'attack' | 'skill' | null;
type CampaignView = {
  campaignFloor: number;
  stages: Array<CampaignStage & {
    unlocked: boolean;
    progress: { clearCount: number; bestRounds: number } | null;
  }>;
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
    case 'crystal': return 'Hancurkan Crystal lawan.';
    case 'eliminate': return 'Kalahkan seluruh unit lawan.';
    case 'escort': return 'Antarkan hero pertama ke hex tujuan dan jaga tetap hidup.';
    case 'boss': return 'Kalahkan Boss Monster; pengawal tidak wajib dikalahkan.';
  }
}

export default function CampaignClient() {
  const [campaign, setCampaign] = useState<CampaignView | null>(null);
  const [heroes, setHeroes] = useState<OwnedHero[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stage, setStage] = useState<CampaignStage | null>(null);
  const [battle, setBattle] = useState<HexBattleState | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [mode, setMode] = useState<HexStatMode>('hero');
  const [message, setMessage] = useState('');
  const [rewardMessage, setRewardMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const board = useMemo(() => getHexBoard(), []);
  const selectedHeroes = selectedIds.flatMap(id => {
    const hero = heroes.find(candidate => candidate.id === id);
    return hero ? [hero] : [];
  });
  const specs = useMemo(() => selectedHeroes.map(hero => heroToHexSpec(hero, mode)), [selectedHeroes, mode]);
  const currentUnit = battle?.units.find(unit => unit.id === selectedUnitId);
  const playerCanAct = battle?.stage === 'battle' && battle.activeTeam === 'A';
  const reachable = battle && currentUnit && actionMode === 'move' ? getReachableHexes(battle, currentUnit.id) : [];
  const legalTargets = battle && currentUnit && actionMode === 'attack' ? getLegalHexTargets(battle, currentUnit.id) : [];
  const skillTargets = battle && currentUnit && actionMode === 'skill' && skillId
    ? getHexSkillTargets(battle, currentUnit.id, skillId)
    : [];
  const selectedSkill = currentUnit?.skills.find(skill => skill.id === skillId);
  const area = battle && currentUnit && selectedSkill && skillTargets.length === 1
    ? getHexSkillArea(battle, currentUnit.id, selectedSkill.id, skillTargets[0])
    : [];

  useEffect(() => {
    Promise.all([
      fetch('/api/game/campaign').then(response => {
        if (!response.ok) throw new Error('Progres Campaign tidak dapat dimuat.');
        return response.json();
      }),
      fetch('/api/game/cards').then(response => {
        if (!response.ok) throw new Error('Daftar hero tidak dapat dimuat.');
        return response.json();
      }),
      fetch('/api/game/me').then(response => response.json()),
    ]).then(([campaignData, cards, me]) => {
      const owned: OwnedHero[] = (Array.isArray(cards) ? cards : []).flatMap(card => {
        const template = getHeroTemplate(card.templateId);
        return template ? [{
          id: card.id,
          templateId: card.templateId,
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
      try {
        const teamSlots = JSON.parse(me?.teamSlots ?? '[]');
        setSelectedIds(Array.isArray(teamSlots) ? teamSlots.filter((id: string) => owned.some(hero => hero.id === id)) : []);
      } catch {
        setSelectedIds([]);
      }
    }).catch(error => setLoadError(error instanceof Error ? error.message : 'Data Campaign gagal dimuat.'));
  }, []);

  const clearAction = () => {
    setActionMode(null);
    setSkillId(null);
  };
  const startBattle = () => {
    if (!stage || selectedHeroes.length !== stage.partySize) return;
    const available = board.filter(cell => isDeploymentHex(cell, 'A'));
    const formation = [
      ...DEFAULT_PLAYER_FORMATION,
      ...available.filter(cell => !DEFAULT_PLAYER_FORMATION.some(defaultCell => sameHex(defaultCell, cell))),
    ].slice(0, selectedHeroes.length);
    const hp = stage.crystalHp ?? 9999;
    try {
      const initial = createHexBattle(specs, formation, hp, 'A', stage.maxRounds as 36 | 48, {
        enemies: stage.enemies,
        obstacles: stage.obstacles,
        objective: stage.objective === 'escort'
          ? { type: 'escort', targetUnitId: 'a1', goal: stage.escortTargetHex! }
          : { type: stage.objective },
        strictObjective: true,
      });
      setBattle(startHexBotIfNeeded(initial));
      setSelectedUnitId(null);
      setRewardMessage('');
      setMessage('');
      clearAction();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Pertarungan tidak dapat dimulai.');
    }
  };
  const applyBattle = (next: HexBattleState) => {
    setBattle(startHexBotIfNeeded(next));
    setSelectedUnitId(null);
    clearAction();
  };
  const finishBattle = async () => {
    if (!stage || !battle || battle.winner !== 'A' || saving || rewardMessage) return;
    setSaving(true);
    try {
      const response = await fetch('/api/game/campaign/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stageId: stage.id, cardIds: selectedIds, battle }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Hadiah Campaign gagal disimpan.');
      setRewardMessage(
        `${result.rewards.firstClear ? 'Pertama kali selesai — ' : 'Stage diulang — '}` +
        `${result.rewards.xpPerHero} XP per hero, ${result.rewards.coins} Gold` +
        (result.rewards.gems ? `, ${result.rewards.gems} Gems.` : '.'),
      );
      const updated = await fetch('/api/game/campaign').then(response => response.json());
      setCampaign(updated);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Hadiah Campaign gagal disimpan.');
    } finally {
      setSaving(false);
    }
  };
  const handleCellClick = (cell: HexCell) => {
    if (!battle || !playerCanAct) return;
    if (actionMode === 'move' && currentUnit) {
      if (!reachable.some(candidate => sameHex(candidate, cell))) {
        setMessage('Hex tujuan tidak dapat dicapai.');
        return;
      }
      try {
        setBattle(moveHexUnit(battle, currentUnit.id, cell));
        clearAction();
        setMessage('');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Gerakan tidak dapat dilakukan.');
      }
      return;
    }
    if (actionMode === 'attack' && currentUnit) {
      const target = legalTargets.find(candidate => {
        if (candidate.type === 'crystal') return sameHex(battle.crystals[candidate.team].cell, cell);
        return sameHex(battle.units.find(unit => unit.id === candidate.unitId)!.cell, cell);
      });
      if (target) applyBattle(attackHexTarget(battle, currentUnit.id, target));
      else setMessage('Tidak ada target legal di hex tersebut.');
      return;
    }
    if (actionMode === 'skill' && currentUnit && skillId) {
      const target = skillTargets.find(candidate => sameHex(getSkillTargetCell(battle, currentUnit.id, candidate), cell));
      if (!target) {
        setMessage('Pilih target skill yang legal.');
        return;
      }
      try {
        applyBattle(castHexSkill(battle, currentUnit.id, skillId, target));
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Skill tidak dapat digunakan.');
      }
      return;
    }
    const unit = battle.units.find(candidate => candidate.team === 'A' && candidate.alive && sameHex(candidate.cell, cell));
    if (unit && !unit.acted) {
      setSelectedUnitId(unit.id);
      setMessage(`${unit.name} dipilih.`);
    }
  };

  if (loadError) return <main className="mx-auto max-w-3xl p-6"><p role="alert">{loadError}</p></main>;
  if (!campaign) return <main className="mx-auto max-w-3xl p-6 text-muted-foreground">Memuat Campaign...</main>;

  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <Link href="/game" className="text-sm text-muted-foreground hover:text-foreground">← Menu utama</Link>
          <h1 className="mt-2 text-2xl font-bold">Campaign — Menara Hex</h1>
          <p className="text-sm text-muted-foreground">Lantai 1 · Tier Dasar · Satu objektif untuk setiap stage</p>
        </div>
        {!battle && <span className="rounded border border-border px-3 py-2 text-sm">Lantai terbuka: {campaign.campaignFloor}</span>}
      </div>

      {!battle && !stage && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {campaign.stages.map(item => (
            <article key={item.id} className={`rounded-xl border p-4 ${item.unlocked ? 'border-border bg-card' : 'border-border/50 bg-card/40 opacity-70'}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{item.id} · {item.name}</h2>
                {item.progress && <span className="text-xs text-emerald-400">Selesai {item.progress.clearCount}×</span>}
              </div>
              <p className="mt-2 text-sm text-primary">{getObjectiveLabel(item.objective)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{item.briefing}</p>
              <p className="mt-3 text-xs text-muted-foreground">{item.partySize} hero · {item.enemies.length} lawan · maks. {item.maxRounds} ronde</p>
              <p className="mt-1 text-xs text-muted-foreground">Hadiah pertama: {item.rewards.firstClearGems} Gems · replay: XP & Gold</p>
              <button
                type="button"
                disabled={!item.unlocked || heroes.length < item.partySize}
                onClick={() => {
                  setStage(item);
                  setSelectedIds(current => {
                    const valid = current.filter(id => heroes.some(hero => hero.id === id));
                    return heroes.length >= item.partySize
                      ? [...valid, ...heroes.filter(hero => !valid.includes(hero.id)).map(hero => hero.id)].slice(0, item.partySize)
                      : valid;
                  });
                }}
                className="mt-4 w-full rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
              >
                {!item.unlocked ? 'Terkunci' : heroes.length < item.partySize ? `Butuh ${item.partySize} hero` : 'Pilih party'}
              </button>
            </article>
          ))}
        </section>
      )}

      {!battle && stage && (
        <section className="mx-auto max-w-4xl rounded-xl border border-border bg-card p-4 sm:p-6">
          <button type="button" onClick={() => setStage(null)} className="text-sm text-muted-foreground hover:text-foreground">← Kembali ke stage</button>
          <h2 className="mt-3 text-xl font-bold">{stage.id} · {stage.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{objectiveDescription(stage.objective)}</p>
          {stage.objective === 'escort' && <p className="mt-1 text-xs text-amber-300">Hero pertama dalam party menjadi target pengawalan.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="text-sm">Stat hero
              <select value={mode} onChange={event => setMode(event.target.value as HexStatMode)} className="ml-2 rounded border border-border bg-background px-2 py-1">
                <option value="hero">Stat Hero</option><option value="equal">Stat Setara</option>
              </select>
            </label>
            <span className="text-sm text-muted-foreground">Pilih tepat {stage.partySize} hero ({selectedIds.length}/{stage.partySize})</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {heroes.map(hero => {
              const chosen = selectedIds.includes(hero.id);
              return (
                <button
                  type="button"
                  key={hero.id}
                  aria-pressed={chosen}
                  onClick={() => setSelectedIds(current => chosen
                    ? current.filter(id => id !== hero.id)
                    : current.length < stage.partySize ? [...current, hero.id] : current)}
                  className={`rounded-md border p-3 text-left text-sm ${chosen ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
                >
                  <span className="font-semibold">{hero.name} <span className={getStarColor(hero.star)}>{starLabel(hero.star)}</span> Lv{hero.level}</span>
                  <span className="block text-xs text-muted-foreground">{hero.role} · {hero.element}{hero.weaponGrade ? ` · Senjata ★${hero.weaponGrade}` : ''}</span>
                </button>
              );
            })}
          </div>
          {message && <p role="status" className="mt-3 text-sm text-rose-300">{message}</p>}
          <button type="button" disabled={selectedIds.length !== stage.partySize} onClick={startBattle} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">
            Mulai Stage
          </button>
        </section>
      )}

      {battle && stage && (
        <>
          <section className="mb-3 grid gap-3 sm:grid-cols-[1fr_auto]">
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="font-semibold">{stage.id} · {stage.name} — {getObjectiveLabel(stage.objective)}</p>
              <p className="text-sm text-muted-foreground">{objectiveDescription(stage.objective)}</p>
              {stage.objective === 'escort' && <p className="text-xs text-amber-300">Tujuan: ({stage.escortTargetHex?.q}, {stage.escortTargetHex?.r}) · lindungi {battle.units.find(unit => unit.id === 'a1')?.name}</p>}
            </div>
            <div className="rounded-lg border border-border bg-card p-3 text-sm">
              Ronde {battle.round}/{battle.roundLimit} · {battle.activeTeam === 'A' ? 'Fase pemain' : 'Bot'}
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="rounded-xl border border-border bg-card p-2">
              <svg viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`} className="w-full rounded-lg bg-slate-950" role="img" aria-label="Papan Campaign Menara Hex">
                {board.map(cell => {
                  const point = center(cell);
                  const unit = battle.units.find(candidate => candidate.alive && sameHex(candidate.cell, cell));
                  const crystalSide = battle.objective.type === 'crystal'
                    ? (['A', 'B'] as const).find(side => sameHex(battle.crystals[side].cell, cell))
                    : undefined;
                  const obstacle = battle.obstacles.some(block => sameHex(block, cell));
                  const goal = battle.objective.type === 'escort' && sameHex(battle.objective.goal, cell);
                  const activeTarget = actionMode === 'attack'
                    ? legalTargets.some(target => target.type === 'unit' && battle.units.some(enemy => enemy.id === target.unitId && sameHex(enemy.cell, cell)))
                    : actionMode === 'skill' && currentUnit && skillId
                      ? skillTargets.some(target => sameHex(getSkillTargetCell(battle, currentUnit.id, target), cell))
                      : false;
                  const movable = reachable.some(destination => sameHex(destination, cell));
                  const inArea = area.some(hex => sameHex(hex, cell));
                  const fill = obstacle ? '#475569' : goal ? '#854d0e' : inArea ? '#6b21a8' : activeTarget ? '#991b1b' : movable ? '#164e63' : '#17212b';
                  const stroke = selectedUnitId === unit?.id ? '#facc15' : goal ? '#fbbf24' : activeTarget ? '#fb7185' : movable ? '#38bdf8' : '#334155';
                  return (
                    <g key={keyOf(cell)} onClick={() => handleCellClick(cell)} className="cursor-pointer">
                      <polygon points={hexPoints(cell)} fill={fill} stroke={stroke} strokeWidth={selectedUnitId === unit?.id || goal || activeTarget || movable ? 2 : 1} />
                      {obstacle && <text x={point.x} y={point.y + 5} textAnchor="middle" fill="#e2e8f0" fontSize="14">◆</text>}
                      {goal && <text x={point.x} y={point.y + 5} textAnchor="middle" fill="#fff7ed" fontSize="11" fontWeight="700">GOAL</text>}
                      {crystalSide && <text x={point.x} y={point.y + 5} textAnchor="middle" fill="#e2e8f0" fontSize="13" fontWeight="700">C{crystalSide}</text>}
                      {unit && (
                        <>
                          <circle cx={point.x} cy={point.y} r="13" fill={unit.team === 'A' ? '#0284c7' : '#ea580c'} stroke={stroke} strokeWidth="2" />
                          <text x={point.x} y={point.y + 3} textAnchor="middle" fill="white" fontSize="7" fontWeight="700">{unit.label}</text>
                          <text x={point.x} y={point.y + 21} textAnchor="middle" fill="white" fontSize="8">{unit.hp}{unit.objectiveTarget ? ' ★' : ''}</text>
                        </>
                      )}
                      {!unit && !obstacle && !goal && !crystalSide && <text x={point.x} y={point.y + 3} textAnchor="middle" fill="#64748b" fontSize="7">{cell.q},{cell.r}</text>}
                    </g>
                  );
                })}
              </svg>
              {battle.stage === 'battle' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted || currentUnit.moved} onClick={() => { setActionMode('move'); setSkillId(null); }} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Gerak</button>
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted} onClick={() => { setActionMode('attack'); setSkillId(null); }} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Serang</button>
                  <button type="button" disabled={!playerCanAct || !currentUnit || currentUnit.acted} onClick={() => currentUnit && setBattle(passHexUnit(battle, currentUnit.id))} className="rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">Tahan</button>
                  <button type="button" disabled={!playerCanAct} onClick={() => setBattle(startHexBotIfNeeded(endHexPhase(battle)))} className="ml-auto rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">Akhiri fase</button>
                </div>
              ) : (
                <div className="mt-3 rounded-lg border border-border p-3 text-center">
                  <p className="font-semibold">{battle.winner === 'A' ? 'Stage berhasil!' : 'Stage gagal.'}</p>
                  <p className="text-sm text-muted-foreground">{battle.log.at(-1)}</p>
                  {battle.winner === 'A' && <button type="button" disabled={saving || Boolean(rewardMessage)} onClick={finishBattle} className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">{saving ? 'Menyimpan...' : rewardMessage ? 'Hadiah tersimpan' : 'Klaim hadiah'}</button>}
                  {rewardMessage && <p role="status" className="mt-2 text-sm text-emerald-400">{rewardMessage}</p>}
                  <button type="button" onClick={() => { setBattle(null); setStage(null); setRewardMessage(''); setMessage(''); }} className="ml-2 mt-3 rounded-md border border-border px-4 py-2 text-sm">Daftar stage</button>
                </div>
              )}
            </div>
            <aside className="space-y-3">
              <div className="rounded-xl border border-border bg-card p-3">
                <h3 className="font-semibold">Unit pemain</h3>
                <div className="mt-2 space-y-1">
                  {battle.units.filter(unit => unit.team === 'A').map(unit => (
                    <button type="button" key={unit.id} onClick={() => {
                      if (playerCanAct && unit.alive && !unit.acted) {
                        setSelectedUnitId(unit.id);
                        clearAction();
                      }
                    }} className={`w-full rounded border px-2 py-1 text-left text-xs ${selectedUnitId === unit.id ? 'border-primary bg-primary/10' : 'border-border'} ${!unit.alive ? 'opacity-40' : ''}`}>
                      {unit.name} · {unit.hp}/{unit.maxHp} HP · {unit.acted ? 'Selesai' : 'Siap'}
                    </button>
                  ))}
                </div>
              </div>
              {currentUnit && (
                <div className="rounded-xl border border-border bg-card p-3">
                  <h3 className="font-semibold">{currentUnit.name}</h3>
                  <p className="text-xs text-muted-foreground">{currentUnit.role} · {currentUnit.hp}/{currentUnit.maxHp} HP · {currentUnit.atk} ATK</p>
                  <div className="mt-2 space-y-1">
                    {currentUnit.skills.map(skill => (
                      <button key={skill.id} type="button" disabled={!playerCanAct || currentUnit.acted} onClick={() => { setActionMode('skill'); setSkillId(skill.id); }} className={`w-full rounded border px-2 py-1 text-left text-xs ${skillId === skill.id ? 'border-primary bg-primary/10' : 'border-border'} disabled:opacity-40`}>
                        {skill.name} · CD {skill.cooldown}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="rounded-xl border border-border bg-card p-3">
                <h3 className="font-semibold">Catatan pertarungan</h3>
                <ol className="mt-2 max-h-64 space-y-1 overflow-auto text-xs text-muted-foreground">
                  {battle.log.slice(-14).reverse().map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}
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
