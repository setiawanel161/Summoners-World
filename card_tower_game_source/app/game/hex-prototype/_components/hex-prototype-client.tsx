'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Crosshair, Move, RotateCcw, Shield, Swords } from 'lucide-react';
import {
  DEFAULT_PLAYER_FORMATION,
  HEX_AREA_SKILL,
  HEX_RADIUS,
  HEX_ROLES,
  HEX_ROSTER,
  HEX_ROUND_LIMITS,
  attackHexTarget,
  castHexAreaSkill,
  createHexBattle,
  endHexPhase,
  getHexBoard,
  getHexAreaTargets,
  isHexInArea,
  getLegalHexTargets,
  getReachableHexes,
  isDeploymentHex,
  moveHexUnit,
  passHexUnit,
  sameHex,
  startHexBotIfNeeded,
  type HexBattleState,
  type HexCell,
  type HexRoundLimit,
  type HexTeam,
  type HexUnit,
} from '@/lib/hex-battle';

type ActionMode = 'move' | 'attack' | 'skill' | null;

const VIEW_WIDTH = 760;
const VIEW_HEIGHT = 500;
const CELL_STEP = 42;
const CELL_RADIUS = CELL_STEP / Math.sqrt(3);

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

function cellLabel(cell: HexCell): string {
  return `(${cell.q}, ${cell.r})`;
}

function crystalPercent(state: HexBattleState, team: HexTeam): number {
  const crystal = state.crystals[team];
  return Math.round((crystal.hp / crystal.maxHp) * 100);
}

function getTargetCell(
  state: HexBattleState,
  target: ReturnType<typeof getLegalHexTargets>[number],
): HexCell {
  if (target.type === 'crystal') return state.crystals[target.team].cell;
  return state.units.find(unit => unit.id === target.unitId)!.cell;
}

export default function HexPrototypeClient() {
  const router = useRouter();
  const board = useMemo(() => getHexBoard(HEX_RADIUS), []);
  const [deployment, setDeployment] = useState<HexCell[]>(
    () => DEFAULT_PLAYER_FORMATION.map(cell => ({ ...cell })),
  );
  const [selectedDeploymentUnit, setSelectedDeploymentUnit] = useState<string | null>('a1');
  const [crystalHp, setCrystalHp] = useState(32);
  const [firstTeam, setFirstTeam] = useState<HexTeam>('A');
  const [roundLimit, setRoundLimit] = useState<HexRoundLimit>(HEX_ROUND_LIMITS[0]);
  const [battle, setBattle] = useState<HexBattleState | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [message, setMessage] = useState('');
  const [previewCell, setPreviewCell] = useState<HexCell | null>(null);
  const [areaCenterId, setAreaCenterId] = useState<string | null>(null);

  const selectedUnit = battle?.units.find(unit => unit.id === selectedUnitId);
  const selectedRole = selectedUnit && HEX_ROLES[selectedUnit.role];
  const reachable = battle && selectedUnit && actionMode === 'move'
    ? getReachableHexes(battle, selectedUnit.id)
    : [];
  const legalTargets = battle && selectedUnit && actionMode === 'attack'
    ? getLegalHexTargets(battle, selectedUnit.id)
    : [];
  const areaTargets = battle && selectedUnit && actionMode === 'skill'
    ? getHexAreaTargets(battle, selectedUnit.id)
    : [];
  const areaCenter = areaTargets.find(unit => unit.id === areaCenterId);
  const previewTarget = areaCenter ?? (previewCell && areaTargets.find(unit => sameHex(unit.cell, previewCell)));
  const movementKeys = new Set(reachable.map(cell => `${cell.q},${cell.r}`));
  const targetKeys = new Set(legalTargets.map(target => {
    const cell = getTargetCell(battle!, target);
    return `${cell.q},${cell.r}`;
  }));
  for (const target of areaTargets) targetKeys.add(`${target.cell.q},${target.cell.r}`);
  const playerUnits = battle?.units.filter(unit => unit.team === 'A') ?? [];
  const botUnits = battle?.units.filter(unit => unit.team === 'B') ?? [];
  const playerCanAct = battle?.stage === 'battle' && battle.activeTeam === 'A';

  const applyBattleState = (next: HexBattleState) => {
    setBattle(startHexBotIfNeeded(next));
    setSelectedUnitId(null);
    setActionMode(null);
    setAreaCenterId(null);
    setMessage('');
  };

  const startBattle = () => {
    try {
      const state = createHexBattle(deployment, crystalHp, firstTeam, roundLimit);
      applyBattleState(state);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Deployment tidak valid.');
    }
  };

  const resetBattle = () => {
    setBattle(null);
    setDeployment(DEFAULT_PLAYER_FORMATION.map(cell => ({ ...cell })));
    setSelectedDeploymentUnit('a1');
    setSelectedUnitId(null);
    setActionMode(null);
    setMessage('');
  };

  const selectUnit = (unit: HexUnit) => {
    if (!playerCanAct || unit.team !== 'A' || !unit.alive || unit.acted) return;
    setSelectedUnitId(unit.id);
    setActionMode(null);
    setMessage(`${unit.name} (${HEX_ROLES[unit.role].label}) dipilih.`);
  };

  const commitPlayerAction = (next: HexBattleState) => {
    applyBattleState(next);
  };

  const handleHexClick = (cell: HexCell) => {
    if (!battle) {
      if (!selectedDeploymentUnit) return;
      const selectedIndex = Number(selectedDeploymentUnit.slice(1)) - 1;
      const occupied = deployment.some((position, index) =>
        index !== selectedIndex && sameHex(position, cell),
      );
      if (!isDeploymentHex(cell, 'A') || occupied) {
        setMessage('Pilih hex kosong di zona deployment A.');
        return;
      }
      setDeployment(previous => previous.map((position, index) =>
        index === selectedIndex ? { ...cell } : position,
      ));
      setMessage(`Unit A${selectedIndex + 1} ditempatkan di ${cellLabel(cell)}.`);
      return;
    }

    if (!playerCanAct) return;
    const unitAtCell = battle.units.find(unit => unit.alive && sameHex(unit.cell, cell));
    if (actionMode === 'move' && selectedUnitId) {
      if (!movementKeys.has(`${cell.q},${cell.r}`)) {
        setMessage('Hex itu bukan tujuan gerak yang legal.');
        return;
      }
      try {
        setBattle(moveHexUnit(battle, selectedUnitId, cell));
        setActionMode(null);
        setMessage('Gerakan selesai. Unit ini masih bisa menyerang, memakai skill, atau Tahan/Pass.');
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Gerakan tidak dapat dilakukan.');
      }
      return;
    }
    if (actionMode === 'skill' && selectedUnitId) {
      const target = areaTargets.find(unit => sameHex(unit.cell, cell));
      if (!target) {
        setMessage('Pilih unit lawan yang disorot sebagai pusat skill area.');
        return;
      }
      setAreaCenterId(target.id);
      setMessage('');
      return;
    }
    if (actionMode === 'attack' && selectedUnitId) {
      const legalTarget = legalTargets.find(target =>
        sameHex(getTargetCell(battle, target), cell),
      );
      if (!legalTarget) {
        setMessage('Tidak ada target serangan legal di hex itu.');
        return;
      }
      try {
        commitPlayerAction(attackHexTarget(battle, selectedUnitId, legalTarget));
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Serangan tidak dapat dilakukan.');
      }
      return;
    }
    if (unitAtCell?.team === 'A') selectUnit(unitAtCell);
  };

  const confirmAreaSkill = () => {
    if (!battle || !playerCanAct || !selectedUnitId || !areaCenter) return;
    try {
      commitPlayerAction(castHexAreaSkill(battle, selectedUnitId, areaCenter.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Skill tidak dapat dilakukan.');
    }
  };

  const endPlayerPhase = () => {
    if (!battle || !playerCanAct) return;
    try {
      applyBattleState(endHexPhase(battle));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Fase tidak dapat diakhiri.');
    }
  };

  const performPass = () => {
    if (!battle || !selectedUnitId || !playerCanAct) return;
    try {
      commitPlayerAction(passHexUnit(battle, selectedUnitId));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Aksi tidak dapat dilakukan.');
    }
  };

  const unitAt = (cell: HexCell) =>
    battle?.units.find(unit => unit.alive && sameHex(unit.cell, cell));
  const crystalAt = (cell: HexCell): HexTeam | null => {
    if (!battle) return null;
    if (sameHex(battle.crystals.A.cell, cell)) return 'A';
    if (sameHex(battle.crystals.B.cell, cell)) return 'B';
    return null;
  };

  const deploymentUnitAt = (cell: HexCell) => {
    const index = deployment.findIndex(position => sameHex(position, cell));
    return index >= 0 ? `A${index + 1}` : null;
  };

  return (
    <main className="min-h-screen bg-background px-3 py-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <button
          type="button"
          onClick={() => router.push('/game')}
          className="mb-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke menu
        </button>

        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Menara Hex</p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Vertical Slice — Pertarungan Crystal</h1>
            <p className="mt-1 text-sm text-muted-foreground">8 unit per tim • 4 peran • tanpa progresi</p>
          </div>
          {battle && (
            <button type="button" onClick={resetBattle} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-accent">
              <RotateCcw className="h-4 w-4" /> Pertarungan baru
            </button>
          )}
        </div>

        {message && <p role="status" className="mb-3 rounded-md border border-border bg-card px-3 py-2 text-sm">{message}</p>}

        {!battle ? (
          <section className="mb-4 grid gap-4 rounded-xl border border-border bg-card p-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <h2 className="font-semibold">Deployment Tim A</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pilih unit, lalu klik hex kosong di zona A untuk mengubah posisinya. Tim bot memakai formasi cermin.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {deployment.map((cell, index) => {
                  const unitId = `a${index + 1}`;
                  const selected = selectedDeploymentUnit === unitId;
                  const role = HEX_ROLES[HEX_ROSTER[index]];
                  return (
                    <button
                      type="button"
                      key={unitId}
                      onClick={() => { setSelectedDeploymentUnit(unitId); setMessage(`${unitId.toUpperCase()} dipilih.`); }}
                      className={`rounded-md border px-3 py-2 text-left text-xs ${selected ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-accent'}`}
                    >
                      <span className="block font-semibold">{unitId.toUpperCase()} · {role.label}</span>
                      <span>{role.hp} HP · Jarak {role.range} · {cellLabel(cell)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  HP crystal
                  <select
                    value={crystalHp}
                    onChange={event => setCrystalHp(Number(event.target.value))}
                    className="rounded-md border border-border bg-background px-2 py-1"
                  >
                    <option value={32}>32 (baseline)</option>
                    <option value={48}>48 (pembanding)</option>
                  </select>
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
                  <select
                    value={firstTeam}
                    onChange={event => setFirstTeam(event.target.value as HexTeam)}
                    className="rounded-md border border-border bg-background px-2 py-1"
                  >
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
              <h3 className="font-semibold">Aturan slice</h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                <li>• Radius papan 5; crystal berada di sisi berlawanan.</li>
                <li>• Gerak opsional satu kali, lalu Serang, Skill, atau Tahan/Pass.</li>
                <li>• Ledakan Area Mage mengenai unit kedua tim di dalam area, bukan crystal.</li>
                <li>• Ranger dan Mage bisa menyerang melewati unit, termasuk ke crystal.</li>
                <li>• Gerak hanya boleh melewati unit kawan dan tidak boleh berhenti di hex yang terisi; unit lawan dan crystal tidak bisa dilewati.</li>
                <li>• Hancurkan crystal lawan; setelah ronde {roundLimit}, bandingkan persentase HP.</li>
              </ul>
            </div>
          </section>
        ) : null}
          <section className={`mb-4 grid gap-4 ${battle ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''}`}>
            <div className="rounded-xl border border-border bg-card p-2 sm:p-4">
              {battle && <>
              <div className="mb-3 grid grid-cols-2 gap-2">
                {(['A', 'B'] as const).map(team => {
                  const crystal = battle.crystals[team];
                  const color = team === 'A' ? 'bg-sky-500' : 'bg-orange-500';
                  return (
                    <div key={team} className="rounded-lg border border-border bg-background p-3">
                      <div className="flex items-center justify-between text-sm font-semibold">
                        <span>Crystal {team} {team === 'A' ? '(Pemain)' : '(Bot)'}</span>
                        <span className="font-mono">{crystal.hp}/{crystal.maxHp}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                        <div className={`h-full ${color}`} style={{ width: `${crystalPercent(battle, team)}%` }} />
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
              </>}

              <svg
                viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
                className="block w-full rounded-lg bg-slate-950"
                role="img"
                aria-label="Papan pertarungan hex Menara Hex"
              >
                {board.map(cell => {
                  const key = `${cell.q},${cell.r}`;
                  const center = boardPoint(cell);
                  const unit = battle ? unitAt(cell) : undefined;
                  const crystalTeam = crystalAt(cell);
                  const deployName = !battle ? deploymentUnitAt(cell) : null;
                  const deployRole = deployName && HEX_ROLES[HEX_ROSTER[Number(deployName.slice(1)) - 1]];
                  const selected = (unit && unit.id === selectedUnitId) || deployName?.toLowerCase() === selectedDeploymentUnit;
                  const isMoveCell = movementKeys.has(key);
                  const isTargetCell = targetKeys.has(key);
                  const inArea = !!previewTarget && isHexInArea(previewTarget.cell, cell);
                  const friendlyFire = inArea && unit?.team === 'A';
                  const inDeployZone = !battle && isDeploymentHex(cell, 'A');
                  const fill = inArea
                    ? friendlyFire ? '#78350f' : '#581c87'
                    : isTargetCell
                    ? '#7f1d1d'
                    : isMoveCell
                      ? '#164e63'
                      : inDeployZone
                        ? '#102c3b'
                        : '#17212b';
                  const stroke = selected ? '#facc15' : inArea ? (friendlyFire ? '#fbbf24' : '#d8b4fe') : isTargetCell ? '#fb7185' : isMoveCell ? '#38bdf8' : '#334155';
                  const ariaLabel = unit
                    ? `${unit.name}, ${HEX_ROLES[unit.role].label}, ${unit.hp} HP, ${cellLabel(cell)}`
                    : crystalTeam
                      ? `Crystal ${crystalTeam}, ${cellLabel(cell)}`
                      : `Hex ${cellLabel(cell)}`;
                  return (
                    <g
                      key={key}
                      role="button"
                      tabIndex={0}
                      aria-label={inArea ? `${ariaLabel}, dalam area ledakan${friendlyFire ? ', sekutu terkena damage' : ''}` : ariaLabel}
                      onClick={() => handleHexClick(cell)}
                      onMouseEnter={() => { if (actionMode === 'skill') setPreviewCell(cell); }}
                      onMouseLeave={() => { if (actionMode === 'skill') setPreviewCell(null); }}
                      onFocus={() => { if (actionMode === 'skill') setPreviewCell(cell); }}
                      onBlur={() => { if (actionMode === 'skill') setPreviewCell(null); }}
                      onKeyDown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleHexClick(cell);
                        }
                      }}
                      className="cursor-pointer outline-none"
                    >
                      <polygon points={polygonPoints(cell)} fill={fill} stroke={stroke} strokeWidth={selected || isMoveCell || isTargetCell || inArea ? 2 : 1} />
                      {!unit && !crystalTeam && (
                        <text x={center.x} y={center.y + 3} textAnchor="middle" fill="#64748b" fontSize="7">
                          {cell.q},{cell.r}
                        </text>
                      )}
                      {crystalTeam && (
                        <>
                          <polygon points={polygonPoints(cell, CELL_RADIUS * 0.62)} fill={crystalTeam === 'A' ? '#0369a1' : '#c2410c'} stroke="#e2e8f0" strokeWidth="2" />
                          <text x={center.x} y={center.y + 5} textAnchor="middle" fill="white" fontSize="15" fontWeight="700">C</text>
                          <text x={center.x} y={center.y + 35} textAnchor="middle" fill="#e2e8f0" fontSize="9">{crystalTeam}</text>
                        </>
                      )}
                      {unit && (
                        <>
                          <circle cx={center.x} cy={center.y} r="13" fill={unit.team === 'A' ? '#0284c7' : '#ea580c'} stroke={selected ? '#facc15' : '#e2e8f0'} strokeWidth={selected ? 3 : 1.5} />
                          <text x={center.x} y={center.y + 3} textAnchor="middle" fill="white" fontSize="8" fontWeight="700">{unit.name}</text>
                          <text x={center.x} y={center.y + 22} textAnchor="middle" fill="#e2e8f0" fontSize="8">{unit.hp}</text>
                        </>
                      )}
                      {deployName && deployRole && !unit && (
                        <>
                          <circle cx={center.x} cy={center.y} r="13" fill="#0284c7" stroke={selected ? '#facc15' : '#e2e8f0'} strokeWidth={selected ? 3 : 1.5} />
                          <text x={center.x} y={center.y + 3} textAnchor="middle" fill="white" fontSize="8" fontWeight="700">{deployName}</text>
                          <text x={center.x} y={center.y + 22} textAnchor="middle" fill="#e2e8f0" fontSize="8">{deployRole.hp}</text>
                        </>
                      )}
                    </g>
                  );
                })}
                {battle && selectedUnit && actionMode === 'attack' && legalTargets.map((target, index) => {
                  const source = boardPoint(selectedUnit.cell);
                  const destination = boardPoint(getTargetCell(battle, target));
                  return (
                    <line
                      key={`los-${index}`}
                      x1={source.x}
                      y1={source.y}
                      x2={destination.x}
                      y2={destination.y}
                      stroke="#fde047"
                      strokeDasharray="5 5"
                      strokeWidth="2"
                      opacity="0.75"
                      pointerEvents="none"
                    />
                  );
                })}
              </svg>

              {battle && (battle.stage === 'battle' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted || selectedUnit.moved} onClick={() => setActionMode('move')} className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-40 ${actionMode === 'move' ? 'border-sky-400 bg-sky-500/10 text-sky-300' : 'border-border'}`}>
                    <Move className="h-4 w-4" /> Gerak{selectedRole ? ` (${selectedRole.movement})` : ''}
                  </button>
                  <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted} onClick={() => setActionMode('attack')} className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-40 ${actionMode === 'attack' ? 'border-red-400 bg-red-500/10 text-red-300' : 'border-border'}`}>
                    <Swords className="h-4 w-4" /> Serang{selectedRole ? ` (jarak ${selectedRole.range})` : ''}
                  </button>
                  {selectedUnit?.role === 'mage' && (
                    <button type="button" disabled={!playerCanAct || selectedUnit.acted} onClick={() => { setPreviewCell(null); setAreaCenterId(null); setActionMode('skill'); }} className={`rounded-md border px-3 py-2 text-sm disabled:opacity-40 ${actionMode === 'skill' ? 'border-purple-400 bg-purple-500/10 text-purple-300' : 'border-border'}`}>
                      {HEX_AREA_SKILL.name} (jarak {HEX_AREA_SKILL.range})
                    </button>
                  )}
                  {actionMode === 'skill' && areaCenter && (
                    <button type="button" onClick={confirmAreaSkill} className="rounded-md bg-purple-700 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-600">
                      Ledakkan di {areaCenter.name}
                    </button>
                  )}
                  <button type="button" disabled={!playerCanAct || !selectedUnit || selectedUnit.acted} onClick={performPass} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm disabled:opacity-40">
                    <Shield className="h-4 w-4" /> Tahan/Pass
                  </button>
                  <button type="button" disabled={!playerCanAct} onClick={endPlayerPhase} className="ml-auto rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">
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
              {battle?.stage === 'battle' && selectedUnit && selectedRole && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {actionMode === 'move'
                    ? 'Pilih hex biru. Setelah bergerak, unit masih bisa memilih satu aksi.'
                    : actionMode === 'attack'
                      ? 'Pilih target merah; garis kuning menunjukkan jalur serangan legal.'
                      : actionMode === 'skill'
                        ? `Pilih unit lawan sebagai pusat, lalu konfirmasi. Area ungu mencakup radius ${HEX_AREA_SKILL.radius} hex; kuning menandai unit sendiri yang ikut terkena. Semua unit di area menerima ${HEX_AREA_SKILL.damage} damage; crystal tidak terkena.`
                        : `Dipilih: ${selectedUnit.name} (${selectedRole.label}) • HP ${selectedUnit.hp}/${selectedUnit.maxHp} • damage ${selectedRole.damage}`}
                </p>
              )}
            </div>

            {battle && <aside className="space-y-4">
              <div className="rounded-xl border border-border bg-card p-3">
                <h2 className="mb-2 flex items-center gap-2 font-semibold"><Crosshair className="h-4 w-4 text-primary" /> Roster</h2>
                {([
                  { team: 'A' as const, units: playerUnits, label: 'Pemain' },
                  { team: 'B' as const, units: botUnits, label: 'Bot' },
                ]).map(group => (
                  <div key={group.team} className="mb-3 last:mb-0">
                    <p className={`mb-1 text-xs font-semibold ${group.team === 'A' ? 'text-sky-400' : 'text-orange-400'}`}>{group.label}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {group.units.map(unit => (
                        <button
                          key={unit.id}
                          type="button"
                          disabled={group.team !== 'A' || !playerCanAct || unit.acted || !unit.alive}
                          onClick={() => selectUnit(unit)}
                          className={`rounded border px-2 py-1 text-left text-xs disabled:cursor-default ${selectedUnitId === unit.id ? 'border-primary bg-primary/10' : 'border-border'} ${unit.alive ? '' : 'opacity-40'}`}
                        >
                          <span className="font-semibold">{unit.name} · {HEX_ROLES[unit.role].label}</span>
                          <span className="float-right font-mono">{unit.hp}/{unit.maxHp}</span>
                          <span className="block text-muted-foreground">
                            {!unit.alive ? 'Kalah' : unit.acted ? 'Selesai' : unit.moved ? 'Sudah gerak · aksi tersedia' : 'Siap'}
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
                  {[...battle.log].reverse().slice(0, 14).map((entry, index) => (
                    <p key={`${index}-${entry}`} className="text-xs text-muted-foreground">{entry}</p>
                  ))}
                </div>
              </div>
            </aside>}
          </section>

      </div>
    </main>
  );
}
