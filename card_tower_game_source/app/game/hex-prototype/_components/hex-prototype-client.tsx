'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Crosshair, Move, RotateCcw, Shield, Sparkles, Swords } from 'lucide-react';
import { getHeroTemplate, getStarColor, starLabel } from '@/lib/game-data';
import {
  DEFAULT_PLAYER_FORMATION,
  ELEMENT_ADVANTAGE_BONUS,
  HEX_MAX_UNITS,
  HEX_PASSIVE_INFO,
  HEX_RADIUS,
  HEX_ROUND_LIMITS,
  attackHexTarget,
  createHexBattle,
  endHexPhase,
  getBasicAttackRange,
  getHexBoard,
  getHexSkill,
  getHexSkillArea,
  getHexSkillTargets,
  getLegalHexTargets,
  getReachableHexes,
  getSkillReadyIn,
  getSkillTargetCell,
  getUnitMovement,
  hasHexStatus,
  isDeploymentHex,
  moveHexUnit,
  passHexUnit,
  sameHex,
  startHexBotIfNeeded,
  castHexSkill,
  type HexBattleState,
  type HexCell,
  type HexRoundLimit,
  type HexSkillTarget,
  type HexStatus,
  type HexTarget,
  type HexTeam,
  type HexUnit,
} from '@/lib/hex-battle';
import {
  HEX_CRYSTAL_HITS,
  HEX_STAT_MODE_LABELS,
  heroToHexSpec,
  teamCrystalHp,
  type HexCrystalHits,
  type HexHeroCard,
  type HexStatMode,
} from '@/lib/hex-heroes';

type ActionMode = 'move' | 'attack' | 'skill' | null;

const VIEW_WIDTH = 760;
const VIEW_HEIGHT = 500;
const CELL_STEP = 42;
const CELL_RADIUS = CELL_STEP / Math.sqrt(3);

const ELEMENT_COLORS: Record<string, string> = {
  Api: '#f97316', Air: '#38bdf8', Tanah: '#a16207', Angin: '#4ade80', Cahaya: '#fde047', Kegelapan: '#a855f7',
};
const STATUS_LABELS: Record<HexStatus['kind'], string> = {
  ward: 'Terlindung', slow: 'Lambat', root: 'Terikat', silence: 'Bisu',
};

function boardPoint(cell: HexCell) {
  return {
    x: VIEW_WIDTH / 2 + (cell.q + cell.r / 2) * CELL_STEP,
    y: VIEW_HEIGHT / 2 + (Math.sqrt(3) / 2) * cell.r * CELL_STEP,
  };
}

function polygonPoints(cell: HexCell, radius = CELL_RADIUS): string {
  const center = boardPoint(cell);
  return Array.from({ length: 6 }, (_, index) => {
    const angle = ((30 + index * 60) * Math.PI) / 180;
    return `${center.x + radius * Math.cos(angle)},${center.y + radius * Math.sin(angle)}`;
  }).join(' ');
}

const keyOf = (cell: HexCell) => `${cell.q},${cell.r}`;
const cellLabel = (cell: HexCell) => `(${cell.q}, ${cell.r})`;

function crystalPercent(state: HexBattleState, team: HexTeam): number {
  const crystal = state.crystals[team];
  return Math.round((crystal.hp / crystal.maxHp) * 100);
}

function targetCellOf(state: HexBattleState, target: HexTarget): HexCell {
  if (target.type === 'crystal') return state.crystals[target.team].cell;
  return state.units.find(unit => unit.id === target.unitId)!.cell;
}

function sameSkillTarget(a: HexSkillTarget, b: HexSkillTarget): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'self') return true;
  if (a.type === 'cell' && b.type === 'cell') return sameHex(a.cell, b.cell);
  if (a.type === 'unit' && b.type === 'unit') return a.unitId === b.unitId;
  return a.type === 'crystal' && b.type === 'crystal' && a.team === b.team;
}

function unitStatusText(unit: HexUnit): string {
  if (!unit.alive) return 'Kalah';
  if (unit.acted) return 'Selesai';
  return unit.moved ? 'Sudah gerak · aksi tersedia' : 'Siap';
}

interface TeamCard extends HexHeroCard {
  name: string;
}

export default function HexPrototypeClient() {
  const router = useRouter();
  const board = useMemo(() => getHexBoard(HEX_RADIUS), []);
  const [team, setTeam] = useState<TeamCard[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [mode, setMode] = useState<HexStatMode>('hero');
  const [deployment, setDeployment] = useState<HexCell[]>([]);
  const [selectedDeployIndex, setSelectedDeployIndex] = useState(0);
  const [crystalHits, setCrystalHits] = useState<HexCrystalHits>(HEX_CRYSTAL_HITS[0]);
  const [firstTeam, setFirstTeam] = useState<HexTeam>('A');
  const [roundLimit, setRoundLimit] = useState<HexRoundLimit>(HEX_ROUND_LIMITS[0]);
  const [battle, setBattle] = useState<HexBattleState | null>(null);
  const [battleMode, setBattleMode] = useState<HexStatMode>('hero');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [skillId, setSkillId] = useState<string | null>(null);
  const [pendingTarget, setPendingTarget] = useState<HexSkillTarget | null>(null);
  const [hoverCell, setHoverCell] = useState<HexCell | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/game/me').then(response => response.json()),
      fetch('/api/game/cards').then(response => response.json()),
    ]).then(([me, cards]) => {
      let ids: string[] = [];
      try { ids = JSON.parse(me?.teamSlots ?? '[]'); } catch { ids = []; }
      const owned = Array.isArray(cards) ? cards : [];
      const members: TeamCard[] = ids.slice(0, HEX_MAX_UNITS).flatMap(id => {
        const card = owned.find((candidate: { id: string }) => candidate.id === id);
        const template = card && getHeroTemplate(card.templateId);
        return card && template
          ? [{ id: card.id, templateId: card.templateId, star: card.star, level: card.level, weaponGrade: card.weaponGrade, name: template.name }]
          : [];
      });
      setTeam(members);
      setDeployment(DEFAULT_PLAYER_FORMATION.slice(0, members.length).map(cell => ({ ...cell })));
    }).catch(() => setLoadError('Tim gagal dimuat. Muat ulang halaman.'));
  }, []);

  const specs = useMemo(() => (team ?? []).map(card => heroToHexSpec(card, mode)), [team, mode]);
  const crystalHp = teamCrystalHp(specs, crystalHits);

  const selectedUnit = battle?.units.find(unit => unit.id === selectedUnitId);
  const selectedSkill = selectedUnit && skillId ? getHexSkill(selectedUnit, skillId) : undefined;
  const reachable = battle && selectedUnit && actionMode === 'move' ? getReachableHexes(battle, selectedUnit.id) : [];
  const legalTargets = battle && selectedUnit && actionMode === 'attack' ? getLegalHexTargets(battle, selectedUnit.id) : [];
  const skillTargets = battle && selectedUnit && actionMode === 'skill' && skillId
    ? getHexSkillTargets(battle, selectedUnit.id, skillId)
    : [];
  const skillTargetAt = (cell: HexCell) =>
    skillTargets.find(target => battle && selectedUnit && sameHex(getSkillTargetCell(battle, selectedUnit.id, target), cell));
  const previewTarget = pendingTarget ?? (hoverCell ? skillTargetAt(hoverCell) : undefined);
  const areaKeys = new Set(battle && selectedUnit && skillId && previewTarget
    ? getHexSkillArea(battle, selectedUnit.id, skillId, previewTarget).map(keyOf)
    : []);
  const movementKeys = new Set(reachable.map(keyOf));
  const targetKeys = new Set([
    ...legalTargets.map(target => keyOf(targetCellOf(battle!, target))),
    ...skillTargets.map(target => keyOf(getSkillTargetCell(battle!, selectedUnit!.id, target))),
  ]);
  const hazardKeys = new Map((battle?.hazards ?? []).map(hazard => [keyOf(hazard.cell), hazard.team]));
  const playerCanAct = battle?.stage === 'battle' && battle.activeTeam === 'A';

  const clearAction = () => {
    setActionMode(null);
    setSkillId(null);
    setPendingTarget(null);
    setHoverCell(null);
  };

  const applyBattleState = (next: HexBattleState) => {
    setBattle(startHexBotIfNeeded(next));
    setSelectedUnitId(null);
    clearAction();
    setMessage('');
  };

  const runAction = (action: () => HexBattleState, fallback: string) => {
    try {
      applyBattleState(action());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : fallback);
    }
  };

  const startBattle = () => {
    setBattleMode(mode);
    runAction(() => createHexBattle(specs, deployment, crystalHp, firstTeam, roundLimit), 'Deployment tidak valid.');
  };

  const resetBattle = () => {
    setBattle(null);
    setDeployment(DEFAULT_PLAYER_FORMATION.slice(0, team?.length ?? 0).map(cell => ({ ...cell })));
    setSelectedDeployIndex(0);
    setSelectedUnitId(null);
    clearAction();
    setMessage('');
  };

  const selectUnit = (unit: HexUnit) => {
    if (!playerCanAct || unit.team !== 'A' || !unit.alive || unit.acted) return;
    setSelectedUnitId(unit.id);
    clearAction();
    setMessage(`${unit.name} (${unit.role}) dipilih.`);
  };

  const chooseSkill = (id: string) => {
    if (!battle || !selectedUnit) return;
    const targets = getHexSkillTargets(battle, selectedUnit.id, id);
    setActionMode('skill');
    setSkillId(id);
    setHoverCell(null);
    setPendingTarget(targets.length === 1 && targets[0].type === 'self' ? targets[0] : null);
    setMessage(targets.length === 0 ? 'Tidak ada target legal untuk skill ini.' : '');
  };

  const handleHexClick = (cell: HexCell) => {
    if (!battle) {
      const occupied = deployment.some((position, index) => index !== selectedDeployIndex && sameHex(position, cell));
      if (!isDeploymentHex(cell, 'A') || occupied) {
        setMessage('Pilih hex kosong di zona deployment A.');
        return;
      }
      setDeployment(previous => previous.map((position, index) => (index === selectedDeployIndex ? { ...cell } : position)));
      setMessage(`${team?.[selectedDeployIndex]?.name ?? 'Unit'} ditempatkan di ${cellLabel(cell)}.`);
      return;
    }
    if (!playerCanAct) return;

    if (actionMode === 'move' && selectedUnitId) {
      if (!movementKeys.has(keyOf(cell))) {
        setMessage('Hex itu bukan tujuan gerak yang legal.');
        return;
      }
      try {
        setBattle(moveHexUnit(battle, selectedUnitId, cell));
        clearAction();
        setMessage('Gerakan selesai. Unit ini masih bisa menyerang, memakai skill, atau Tahan/Pass.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Gerakan tidak dapat dilakukan.');
      }
      return;
    }
    if (actionMode === 'attack' && selectedUnitId) {
      const target = legalTargets.find(candidate => sameHex(targetCellOf(battle, candidate), cell));
      if (!target) {
        setMessage('Tidak ada target serangan legal di hex itu.');
        return;
      }
      runAction(() => attackHexTarget(battle, selectedUnitId, target), 'Serangan tidak dapat dilakukan.');
      return;
    }
    if (actionMode === 'skill' && selectedUnitId) {
      const target = skillTargetAt(cell);
      if (!target) {
        setMessage('Pilih hex target yang disorot.');
        return;
      }
      setPendingTarget(target);
      setMessage('');
      return;
    }
    const unitAtCell = battle.units.find(unit => unit.alive && sameHex(unit.cell, cell));
    if (unitAtCell?.team === 'A') selectUnit(unitAtCell);
  };

  const confirmSkill = () => {
    if (!battle || !selectedUnitId || !skillId || !pendingTarget) return;
    runAction(() => castHexSkill(battle, selectedUnitId, skillId, pendingTarget), 'Skill tidak dapat dipakai.');
  };

  const unitAt = (cell: HexCell) => battle?.units.find(unit => unit.alive && sameHex(unit.cell, cell));
  const crystalAt = (cell: HexCell): HexTeam | null => {
    if (!battle) return null;
    if (sameHex(battle.crystals.A.cell, cell)) return 'A';
    if (sameHex(battle.crystals.B.cell, cell)) return 'B';
    return null;
  };
  const deployIndexAt = (cell: HexCell) => deployment.findIndex(position => sameHex(position, cell));

  const backButton = (
    <button type="button" onClick={() => router.push('/game')} className="mb-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Kembali ke menu
    </button>
  );

  if (loadError || team === null || team.length === 0) {
    return (
      <main className="min-h-screen bg-background px-3 py-4 sm:px-6">
        <div className="mx-auto max-w-xl">
          {backButton}
          <h1 className="font-display text-2xl font-bold">Pertarungan Hex</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {loadError || (team === null ? 'Memuat tim…' : 'Tim Anda masih kosong. Pilih hingga 8 hero di Character List terlebih dahulu.')}
          </p>
          {team?.length === 0 && (
            <button type="button" onClick={() => router.push('/game/characters')} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
              Atur tim
            </button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-3 py-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        {backButton}

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Menara Hex · Fase B</p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Pertarungan Hex — Hero Anda</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {team.length} hero • {HEX_STAT_MODE_LABELS[battle ? battleMode : mode]} • lawan: Bayangan tim Anda
            </p>
          </div>
          {battle && (
            <button type="button" onClick={resetBattle} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">
              <RotateCcw className="h-4 w-4" /> Pertarungan baru
            </button>
          )}
        </div>

        {message && <p role="status" className="mb-3 rounded-md border border-border bg-card px-3 py-2 text-sm">{message}</p>}

        {!battle && (
          <section className="mb-4 grid gap-4 rounded-xl border border-border bg-card p-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <h2 className="font-semibold">Deployment Tim A</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pilih hero, lalu klik hex kosong di zona A untuk mengubah posisinya. Bot memakai salinan tim Anda dengan formasi cermin.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {specs.map((spec, index) => (
                  <button
                    type="button"
                    key={spec.heroId}
                    onClick={() => { setSelectedDeployIndex(index); setMessage(`${spec.name} dipilih.`); }}
                    className={`rounded-md border px-3 py-2 text-left text-xs ${selectedDeployIndex === index ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
                  >
                    <span className="block font-semibold">
                      {spec.name} <span className={getStarColor(spec.star ?? 1)}>{starLabel(spec.star ?? 1)}</span> Lv{spec.level}
                    </span>
                    <span className="block text-muted-foreground">
                      {spec.role} · <span style={{ color: ELEMENT_COLORS[spec.element ?? ''] }}>{spec.element}</span> · {spec.maxHp} HP · {spec.atk} ATK
                      {spec.weaponGrade ? ` · Senjata ★${spec.weaponGrade}` : ''}
                    </span>
                    <span className="block text-muted-foreground">
                      {spec.skills.length} skill · {spec.passives.length} pasif · {deployment[index] ? cellLabel(deployment[index]) : '-'}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  Mode stat
                  <select value={mode} onChange={event => setMode(event.target.value as HexStatMode)} className="rounded-md border border-border bg-background px-2 py-1">
                    {(Object.keys(HEX_STAT_MODE_LABELS) as HexStatMode[]).map(option => (
                      <option key={option} value={option}>{HEX_STAT_MODE_LABELS[option]}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  Crystal
                  <select
                    value={crystalHits}
                    onChange={event => {
                      const choice = HEX_CRYSTAL_HITS.find(hits => String(hits) === event.target.value);
                      if (choice !== undefined) setCrystalHits(choice);
                    }}
                    className="rounded-md border border-border bg-background px-2 py-1"
                  >
                    <option value={32}>Standar</option>
                    <option value={48}>Panjang</option>
                  </select>
                  <span className="font-mono text-xs text-muted-foreground">{crystalHp} HP</span>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  Batas ronde
                  <select
                    value={roundLimit}
                    onChange={event => {
                      const choice = HEX_ROUND_LIMITS.find(limit => String(limit) === event.target.value);
                      if (choice !== undefined) setRoundLimit(choice);
                    }}
                    className="rounded-md border border-border bg-background px-2 py-1"
                  >
                    {HEX_ROUND_LIMITS.map(limit => <option key={limit} value={limit}>{limit}</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  Pihak pertama
                  <select value={firstTeam} onChange={event => setFirstTeam(event.target.value as HexTeam)} className="rounded-md border border-border bg-background px-2 py-1">
                    <option value="A">Pemain</option>
                    <option value="B">Bot</option>
                  </select>
                </label>
              </div>
              <button type="button" onClick={startBattle} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Mulai pertarungan
              </button>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3 text-sm">
              <h3 className="font-semibold">Aturan Fase B</h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                <li>• <strong>Stat Hero</strong>: HP/ATK dari bintang, level, dan senjata. <strong>Stat Setara</strong>: semua hero memakai stat dasar role agar taktik yang diuji.</li>
                <li>• Skill aktif dan pasif yang terbuka sesuai bintang hero ikut bertarung. Cooldown dihitung per giliran tim.</li>
                <li>• Keunggulan elemen +{Math.round(ELEMENT_ADVANTAGE_BONUS * 100)}% damage: Api › Angin › Tanah › Air › Api; Cahaya ⇄ Kegelapan. Tidak berlaku ke crystal.</li>
                <li>• Gerak opsional sekali, lalu Serang, Skill, atau Tahan/Pass.</li>
                <li>• Ranger, Mage, dan Support bisa menyerang melewati unit, tetapi tidak melewati crystal.</li>
                <li>• Gerak hanya boleh melewati unit kawan; lawan dan crystal menghalangi.</li>
                <li>• HP crystal disesuaikan dengan kekuatan ATK tim, jadi jumlah serangan yang diperlukan tetap sama.</li>
                <li>• Hancurkan crystal lawan; setelah ronde {roundLimit}, bandingkan persentase HP.</li>
              </ul>
            </div>
          </section>
        )}

        <section className={`mb-4 grid gap-4 ${battle ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
          <div className="rounded-xl border border-border bg-card p-2 sm:p-4">
            {battle && (
              <>
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {(['A', 'B'] as const).map(side => {
                    const crystal = battle.crystals[side];
                    return (
                      <div key={side} className="rounded-lg border border-border bg-background p-3">
                        <div className="flex items-center justify-between text-sm font-semibold">
                          <span>Crystal {side} {side === 'A' ? '(Pemain)' : '(Bot)'}</span>
                          <span className="font-mono">{crystal.hp}/{crystal.maxHp}</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                          <div className={`h-full ${side === 'A' ? 'bg-sky-500' : 'bg-orange-500'}`} style={{ width: `${crystalPercent(battle, side)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono">Ronde {battle.round}/{battle.roundLimit}</span>
                  <span className={playerCanAct ? 'font-semibold text-sky-400' : 'font-semibold text-orange-400'}>
                    {battle.stage === 'finished'
                      ? battle.draw ? 'Draw' : `Tim ${battle.winner} menang`
                      : battle.activeTeam === 'A' ? 'Fase pemain' : 'Bot sedang bertindak'}
                  </span>
                  <span className="text-muted-foreground">Mulai: Tim {battle.firstTeam}</span>
                </div>
              </>
            )}

            <svg viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} className="block w-full rounded-lg bg-slate-950" role="img" aria-label="Papan pertarungan hex Menara Hex">
              {board.map(cell => {
                const key = keyOf(cell);
                const center = boardPoint(cell);
                const unit = unitAt(cell);
                const crystalTeam = crystalAt(cell);
                const deployIndex = !battle ? deployIndexAt(cell) : -1;
                const deploySpec = deployIndex >= 0 ? specs[deployIndex] : undefined;
                const selected = (unit && unit.id === selectedUnitId) || (deploySpec && deployIndex === selectedDeployIndex);
                const isMoveCell = movementKeys.has(key);
                const isTargetCell = targetKeys.has(key);
                const inArea = areaKeys.has(key);
                const allyInArea = inArea && unit?.team === 'A';
                const hazardTeam = hazardKeys.get(key);
                const fill = inArea
                  ? allyInArea ? '#78350f' : '#581c87'
                  : isTargetCell ? '#7f1d1d'
                    : isMoveCell ? '#164e63'
                      : hazardTeam ? (hazardTeam === 'A' ? '#7c2d12' : '#9a3412')
                        : !battle && isDeploymentHex(cell, 'A') ? '#102c3b' : '#17212b';
                const stroke = selected ? '#facc15' : inArea ? (allyInArea ? '#fbbf24' : '#d8b4fe') : isTargetCell ? '#fb7185' : isMoveCell ? '#38bdf8' : hazardTeam ? '#fb923c' : '#334155';
                const ariaLabel = unit
                  ? `${unit.name}, ${unit.role}, ${unit.hp} HP, ${cellLabel(cell)}`
                  : crystalTeam ? `Crystal ${crystalTeam}, ${cellLabel(cell)}` : `Hex ${cellLabel(cell)}${hazardTeam ? ', api' : ''}`;
                const tracksHover = actionMode === 'skill' && !pendingTarget;
                const displayed = unit ?? deploySpec;
                return (
                  <g
                    key={key}
                    role="button"
                    tabIndex={0}
                    aria-label={inArea ? `${ariaLabel}, dalam area skill${allyInArea ? ', kawan ikut terkena' : ''}` : ariaLabel}
                    onClick={() => handleHexClick(cell)}
                    onMouseEnter={() => { if (tracksHover) setHoverCell(cell); }}
                    onMouseLeave={() => { if (tracksHover) setHoverCell(null); }}
                    onFocus={() => { if (tracksHover) setHoverCell(cell); }}
                    onBlur={() => { if (tracksHover) setHoverCell(null); }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleHexClick(cell);
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <polygon points={polygonPoints(cell)} fill={fill} stroke={stroke} strokeWidth={selected || isMoveCell || isTargetCell || inArea ? 2 : 1} />
                    {!displayed && !crystalTeam && (
                      <text x={center.x} y={center.y + 3} textAnchor="middle" fill={hazardTeam ? '#fed7aa' : '#64748b'} fontSize="7">
                        {hazardTeam ? '🔥' : `${cell.q},${cell.r}`}
                      </text>
                    )}
                    {crystalTeam && (
                      <>
                        <polygon points={polygonPoints(cell, CELL_RADIUS * 0.62)} fill={crystalTeam === 'A' ? '#0369a1' : '#c2410c'} stroke="#e2e8f0" strokeWidth="2" />
                        <text x={center.x} y={center.y + 5} textAnchor="middle" fill="white" fontSize="15" fontWeight="700">C</text>
                      </>
                    )}
                    {displayed && (
                      <>
                        <circle
                          cx={center.x}
                          cy={center.y}
                          r="14"
                          fill={unit?.team === 'B' ? '#ea580c' : '#0284c7'}
                          stroke={selected ? '#facc15' : ELEMENT_COLORS[displayed.element ?? ''] ?? '#e2e8f0'}
                          strokeWidth={selected ? 3 : 2}
                        />
                        <text x={center.x} y={center.y + 3} textAnchor="middle" fill="white" fontSize="8" fontWeight="700">{displayed.label}</text>
                        <text x={center.x} y={center.y + 23} textAnchor="middle" fill="#e2e8f0" fontSize="8">
                          {unit ? `${unit.hp}${unit.shield ? `+${unit.shield}` : ''}` : displayed.maxHp}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
              {battle && selectedUnit && actionMode === 'attack' && legalTargets.map((target, index) => {
                const source = boardPoint(selectedUnit.cell);
                const destination = boardPoint(targetCellOf(battle, target));
                return (
                  <line key={`los-${index}`} x1={source.x} y1={source.y} x2={destination.x} y2={destination.y}
                    stroke="#fde047" strokeDasharray="5 5" strokeWidth="2" opacity="0.75" pointerEvents="none" />
                );
              })}
            </svg>

            {battle && (battle.stage === 'battle' ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted || selectedUnit.moved} onClick={() => { clearAction(); setActionMode('move'); }} className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-40 ${actionMode === 'move' ? 'border-sky-400 bg-sky-500/10 text-sky-300' : 'border-border'}`}>
                  <Move className="h-4 w-4" /> Gerak{selectedUnit ? ` (${getUnitMovement(selectedUnit)})` : ''}
                </button>
                <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted} onClick={() => { clearAction(); setActionMode('attack'); }} className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-40 ${actionMode === 'attack' ? 'border-red-400 bg-red-500/10 text-red-300' : 'border-border'}`}>
                  <Swords className="h-4 w-4" /> Serang{selectedUnit ? ` (jarak ${getBasicAttackRange(selectedUnit)})` : ''}
                </button>
                <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted} onClick={() => selectedUnitId && runAction(() => passHexUnit(battle, selectedUnitId), 'Aksi tidak dapat dilakukan.')} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">
                  <Shield className="h-4 w-4" /> Tahan/Pass
                </button>
                <button type="button" disabled={!playerCanAct} onClick={() => runAction(() => endHexPhase(battle), 'Fase tidak dapat diakhiri.')} className="ml-auto rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">
                  Akhiri fase
                </button>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-primary/40 bg-primary/10 p-3 text-center text-sm font-semibold">
                {battle.draw ? `Hasil seri pada batas ${battle.roundLimit} ronde.` : `Tim ${battle.winner} menang.`}
                <p className="mt-1 text-xs font-normal text-muted-foreground">
                  {battle.draw ? 'Persentase HP crystal sama.' : battle.crystals.A.hp === 0 || battle.crystals.B.hp === 0
                    ? 'Crystal lawan mencapai 0 HP.'
                    : `Persentase HP crystal lebih tinggi setelah ronde ${battle.roundLimit}.`}
                </p>
              </div>
            ))}
            {battle?.stage === 'battle' && selectedUnit && actionMode && (
              <p className="mt-2 text-xs text-muted-foreground">
                {actionMode === 'move'
                  ? 'Pilih hex biru. Setelah bergerak, unit masih bisa memilih satu aksi.'
                  : actionMode === 'attack'
                    ? 'Pilih target merah; garis kuning menunjukkan jalur serangan legal.'
                    : `${selectedSkill?.name}: pilih target merah, lalu konfirmasi. Area ungu menunjukkan jangkauan efek; oranye menandai kawan di dalam area.`}
              </p>
            )}
          </div>

          {battle && (
            <aside className="space-y-4">
              {selectedUnit && (
                <div className="rounded-xl border border-primary/50 bg-card p-3 text-xs">
                  <h2 className="text-sm font-semibold">
                    {selectedUnit.name}{' '}
                    {selectedUnit.star && <span className={getStarColor(selectedUnit.star)}>{starLabel(selectedUnit.star)}</span>}
                    {selectedUnit.level ? ` Lv${selectedUnit.level}` : ''}
                  </h2>
                  <p className="text-muted-foreground">
                    {selectedUnit.role} · <span style={{ color: ELEMENT_COLORS[selectedUnit.element ?? ''] }}>{selectedUnit.element}</span>
                    {' '}· HP {selectedUnit.hp}/{selectedUnit.maxHp}{selectedUnit.shield ? ` (+${selectedUnit.shield} perisai)` : ''} · ATK {selectedUnit.atk}
                  </p>
                  {selectedUnit.statuses.length > 0 && (
                    <p className="mt-1 text-amber-300">Status: {selectedUnit.statuses.map(status => STATUS_LABELS[status.kind]).join(', ')}</p>
                  )}
                  {selectedUnit.passives.map(passive => (
                    <p key={passive} className="mt-1 text-muted-foreground">Pasif: {HEX_PASSIVE_INFO[passive]}</p>
                  ))}
                  <div className="mt-2 grid gap-1">
                    {selectedUnit.skills.map(skill => {
                      const wait = getSkillReadyIn(battle, selectedUnit, skill.id);
                      const silenced = hasHexStatus(selectedUnit, 'silence');
                      const active = actionMode === 'skill' && skillId === skill.id;
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          title={skill.desc}
                          disabled={!playerCanAct || selectedUnit.acted || wait > 0 || silenced}
                          onClick={() => chooseSkill(skill.id)}
                          className={`rounded-md border px-2 py-1 text-left disabled:opacity-40 ${active ? 'border-purple-400 bg-purple-500/10 text-purple-200' : 'border-border hover:bg-accent'}`}
                        >
                          <span className="flex items-center gap-1 font-semibold">
                            <Sparkles className="h-3 w-3" /> {skill.name}
                            <span className="ml-auto font-normal text-muted-foreground">
                              {silenced ? 'Bisu' : wait > 0 ? `${wait} giliran` : `CD ${skill.cooldown}`}
                            </span>
                          </span>
                          <span className="block text-muted-foreground">{skill.desc}</span>
                        </button>
                      );
                    })}
                    {selectedUnit.skills.length === 0 && <p className="text-muted-foreground">Belum ada skill aktif yang terbuka.</p>}
                  </div>
                  {actionMode === 'skill' && pendingTarget && (
                    <button type="button" onClick={confirmSkill} className="mt-2 w-full rounded-md bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-600">
                      Pakai {selectedSkill?.name}
                      {pendingTarget.type === 'unit' ? ` pada ${battle.units.find(unit => unit.id === pendingTarget.unitId)?.name}` : ''}
                    </button>
                  )}
                  {actionMode === 'skill' && pendingTarget && !skillTargets.some(target => sameSkillTarget(target, pendingTarget)) && (
                    <p className="mt-1 text-red-400">Target tidak lagi legal.</p>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-border bg-card p-3">
                <h2 className="mb-2 flex items-center gap-2 font-semibold"><Crosshair className="h-4 w-4 text-primary" /> Roster</h2>
                {(['A', 'B'] as const).map(side => (
                  <div key={side} className="mb-3 last:mb-0">
                    <p className={`mb-1 text-xs font-semibold ${side === 'A' ? 'text-sky-400' : 'text-orange-400'}`}>{side === 'A' ? 'Pemain' : 'Bot'}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {battle.units.filter(unit => unit.team === side).map(unit => (
                        <button
                          key={unit.id}
                          type="button"
                          disabled={side !== 'A' || !playerCanAct || unit.acted || !unit.alive}
                          onClick={() => selectUnit(unit)}
                          className={`rounded border px-2 py-1 text-left text-xs disabled:cursor-default ${selectedUnitId === unit.id ? 'border-primary bg-primary/10' : 'border-border'} ${unit.alive ? '' : 'opacity-40'}`}
                        >
                          <span className="block truncate font-semibold">{unit.name}</span>
                          <span className="block text-muted-foreground">
                            {unit.role} · <span style={{ color: ELEMENT_COLORS[unit.element ?? ''] }}>{unit.element}</span>
                            <span className="float-right font-mono text-foreground">{unit.hp}/{unit.maxHp}</span>
                          </span>
                          <span className="block text-muted-foreground">
                            {unitStatusText(unit)}
                            {unit.statuses.length > 0 ? ` · ${unit.statuses.map(status => STATUS_LABELS[status.kind]).join(', ')}` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-border bg-card p-3">
                <h2 className="mb-2 font-semibold">Log pertarungan</h2>
                <div className="max-h-64 space-y-1 overflow-y-auto" aria-live="polite">
                  {[...battle.log].reverse().slice(0, 20).map((entry, index) => (
                    <p key={`${index}-${entry}`} className="text-xs text-muted-foreground">{entry}</p>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </section>
      </div>
    </main>
  );
}
