// Server-side battle engine

export interface BattleCard {
  id: string;
  templateId: string;
  name: string;
  role: string;
  hp: number;
  maxHp: number;
  atk: number;
  spd: number;
  skillName: string;
  skillDesc: string;
  skillCost: number;
  passiveName: string;
  passiveDesc: string;
  basicAttack: string;
  position: 'front' | 'back';
  alive: boolean;
  shield: number;
  buffs: Buff[];
  debuffs: Debuff[];
  hasActedFirst: boolean;
  survivedLethal: boolean;
  dodgeNext: boolean;
  defending?: boolean;
}

interface Buff {
  type: string;
  value: number;
  turns: number;
}

interface Debuff {
  type: string;
  value: number;
  turns: number;
}

export interface BattleState {
  teamA: BattleCard[];
  teamB: BattleCard[];
  energyA: number;
  energyB: number;
  turn: number;
  log: string[];
  finished: boolean;
  winner: 'A' | 'B' | null;
  actedA?: number[];
  actedB?: number[];
  activeTeam?: 'A' | 'B';
}

export function initBattleState(teamACards: any[], teamBCards: any[]): BattleState {
  const mapCards = (cards: any[]): BattleCard[] => {
    return (cards ?? []).map((c: any, i: number) => ({
      id: c?.id ?? `card-${i}`,
      templateId: c?.templateId ?? c?.id ?? '',
      name: c?.name ?? 'Unknown',
      role: c?.role ?? 'DPS',
      hp: (c?.baseHp ?? 800) + (c?.bonusHp ?? 0),
      maxHp: (c?.baseHp ?? 800) + (c?.bonusHp ?? 0),
      atk: (c?.baseAtk ?? 100) + (c?.bonusAtk ?? 0),
      spd: (c?.baseSpd ?? 50) + (c?.bonusSpd ?? 0),
      skillName: c?.skillName ?? 'Skill',
      skillDesc: c?.skillDesc ?? '',
      skillCost: c?.skillCost ?? 3,
      passiveName: c?.passiveName ?? '',
      passiveDesc: c?.passiveDesc ?? '',
      basicAttack: c?.basicAttack ?? 'Serangan',
      position: i < 2 ? 'front' as const : 'back' as const,
      alive: true,
      shield: 0,
      buffs: [],
      debuffs: [],
      hasActedFirst: false,
      survivedLethal: false,
      dodgeNext: false,
    }));
  };

  return {
    teamA: mapCards(teamACards),
    teamB: mapCards(teamBCards),
    energyA: 2,
    energyB: 2,
    turn: 1,
    log: ['Pertarungan dimulai!'],
    finished: false,
    winner: null,
  };
}

function isTeamDead(team: BattleCard[]): boolean {
  return (team ?? []).every((c: BattleCard) => !c?.alive);
}

function getAlive(team: BattleCard[]): BattleCard[] {
  return (team ?? []).filter((c: BattleCard) => c?.alive);
}

function getFrontAlive(team: BattleCard[]): BattleCard[] {
  return getAlive(team).filter((c: BattleCard) => c?.position === 'front');
}

function getTarget(team: BattleCard[]): BattleCard | null {
  const front = getFrontAlive(team);
  if (front?.length > 0) return front[Math.floor(Math.random() * front.length)] ?? null;
  const alive = getAlive(team);
  if (alive?.length > 0) return alive[Math.floor(Math.random() * alive.length)] ?? null;
  return null;
}

function getLowestHpTarget(team: BattleCard[]): BattleCard | null {
  const alive = getAlive(team);
  if (!alive?.length) return null;
  return alive.reduce((min: BattleCard, c: BattleCard) => (c?.hp < min?.hp ? c : min), alive[0]) ?? null;
}

function dealDamage(target: BattleCard, rawDmg: number, log: string[]): void {
  if (!target?.alive) return;
  if (target?.dodgeNext) {
    log.push(`${target?.name} menghindar!`);
    target.dodgeNext = false;
    return;
  }
  let multiplier = target.defending ? 0.5 : 1;
  if (target.templateId === 'rok') multiplier *= 0.9;
  const protection = Math.max(0, ...(target.buffs ?? []).filter(b => b.type === 'dmgReduce').map(b => b.value));
  multiplier *= 1 - Math.min(1, protection);
  let dmg = Math.max(0, Math.round(rawDmg * multiplier));
  if (target?.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }
  log.push(`${target.name} menerima ${dmg} damage${target.defending ? ' (Bertahan: pengurangan 50%)' : ''}.`);
  target.hp -= dmg;
  if (target.hp <= 0) {
    // Check Orion passive
    if (target?.templateId === 'orion' && !target?.survivedLethal) {
      target.hp = 1;
      target.survivedLethal = true;
      log.push(`${target?.name} bertahan dengan Tekad Ksatria! (1 HP)`);
    } else {
      target.hp = 0;
      target.alive = false;
      log.push(`${target?.name} kalah!`);
    }
  }
}

function applyBurn(team: BattleCard[], log: string[]): void {
  for (const c of (team ?? [])) {
    if (!c?.alive) continue;
    const burnIdx = (c?.debuffs ?? []).findIndex((d: Debuff) => d?.type === 'burn');
    if (burnIdx >= 0) {
      const burn = c.debuffs[burnIdx];
      const dmg = Math.round((c?.maxHp ?? 0) * (burn?.value ?? 0));
      c.hp = Math.max(0, (c?.hp ?? 0) - dmg);
      log.push(`${c?.name} terbakar! (-${dmg} HP)`);
      if (c.hp <= 0) { c.alive = false; log.push(`${c?.name} kalah karena luka bakar!`); }
      // Duration is decremented once by tickBuffsDebuffs at round end.
    }
  }
}

function tickBuffsDebuffs(team: BattleCard[]): void {
  for (const c of (team ?? [])) {
    c.buffs = (c?.buffs ?? []).map((b: Buff) => ({ ...b, turns: b.turns - 1 })).filter((b: Buff) => b.turns > 0);
    c.debuffs = (c?.debuffs ?? []).map((d: Debuff) => ({ ...d, turns: d.turns - 1 })).filter((d: Debuff) => d.turns > 0);
  }
}

function getEffectiveAtk(card: BattleCard): number {
  let atk = card?.atk ?? 0;
  // Drak passive
  if (card?.templateId === 'drak' && (card?.hp ?? 0) < (card?.maxHp ?? 1) * 0.5) {
    atk = Math.round(atk * 1.2);
  }
  // Elara passive - simplified (count mage-role allies not implemented in simple version)
  for (const b of (card?.buffs ?? [])) {
    if (b?.type === 'atkUp') atk = Math.round(atk * (1 + (b?.value ?? 0)));
  }
  return atk;
}

function getEffectiveSpd(card: BattleCard): number {
  let spd = card?.spd ?? 0;
  for (const b of (card?.buffs ?? [])) {
    if (b?.type === 'spdUp') spd = Math.round(spd * (1 + (b?.value ?? 0)));
  }
  for (const d of (card?.debuffs ?? [])) {
    if (d?.type === 'spdDown') spd = Math.round(spd * (1 - (d?.value ?? 0)));
  }
  return spd;
}

export type BattleAction = 'attack' | 'skill' | 'defend';

export class BattleActionError extends Error {}

export function skillUsesSelectedTarget(card: BattleCard): boolean {
  return !['lyra', 'rok', 'senna', 'zephyr', 'mira', 'nyx', 'orion', 'vesta', 'shin', 'elara'].includes(card.templateId);
}

// Mata Elang reaches the back row; execution and area spells can bypass the front.
export function getLegalTargetIndices(card: BattleCard, enemies: BattleCard[], action: BattleAction): number[] {
  const canReachBack = card.templateId === 'lyra' ||
    (action === 'skill' && ['nyx', 'senna', 'elara'].includes(card.templateId));
  const frontAlive = enemies.some(c => c.alive && c.position === 'front');
  return enemies.flatMap((c, i) => c.alive && (canReachBack || !frontAlive || c.position === 'front') ? [i] : []);
}

function validateAction(state: BattleState, team: 'teamA' | 'teamB', index: number, action: BattleAction, targetIndex?: number) {
  if (state.finished) throw new BattleActionError('Pertarungan sudah selesai.');
  if (!['attack', 'skill', 'defend'].includes(action)) throw new BattleActionError('Aksi tidak dikenal.');
  const card = state[team]?.[index];
  if (!Number.isInteger(index) || !card?.alive) throw new BattleActionError('Kartu tidak dapat bertindak.');
  if (state.activeTeam && state.activeTeam !== (team === 'teamA' ? 'A' : 'B')) throw new BattleActionError('Belum giliran tim kamu.');
  if ((team === 'teamA' ? state.actedA : state.actedB)?.includes(index)) throw new BattleActionError('Kartu sudah bertindak pada giliran ini.');
  const energy = team === 'teamA' ? state.energyA : state.energyB;
  if (action === 'skill' && energy < card.skillCost) throw new BattleActionError('Energi tidak cukup. Pilih Serang atau Bertahan.');
  if (targetIndex !== undefined) {
    const enemies = team === 'teamA' ? state.teamB : state.teamA;
    if (action === 'defend' || (action === 'skill' && !skillUsesSelectedTarget(card))) {
      throw new BattleActionError('Aksi ini menentukan sasarannya secara otomatis.');
    }
    if (!Number.isInteger(targetIndex) || !getLegalTargetIndices(card, enemies, action).includes(targetIndex)) {
      throw new BattleActionError('Target tidak valid. Musuh belakang terlindungi selama baris depan masih hidup.');
    }
  }
}

// Execute one action for a card
export function executeAction(
  state: BattleState,
  actorTeamKey: 'teamA' | 'teamB',
  cardIndex: number,
  action: 'attack' | 'skill' | 'defend',
  targetIndex?: number
): BattleState {
  validateAction(state, actorTeamKey, cardIndex, action, targetIndex);
  const s: BattleState = structuredClone(state);
  const actorTeam = actorTeamKey === 'teamA' ? s.teamA : s.teamB;
  const enemyTeam = actorTeamKey === 'teamA' ? s.teamB : s.teamA;
  const energyKey = actorTeamKey === 'teamA' ? 'energyA' : 'energyB';
  const card = actorTeam?.[cardIndex];
  if (!card?.alive) return s;

  const atk = getEffectiveAtk(card);
  card.defending = false;
  const acted = actorTeamKey === 'teamA' ? s.actedA : s.actedB;
  if (acted) acted.push(cardIndex);
  const chooseTarget = () => {
    if (targetIndex !== undefined) return enemyTeam[targetIndex];
    const legal = getLegalTargetIndices(card, enemyTeam, action);
    return enemyTeam[legal[Math.floor(Math.random() * legal.length)]];
  };

  if (action === 'attack') {
    // Basic attack + gain 1 energy
    const target = chooseTarget();
    if (!target) return s;
    let dmg = atk;
    // Kael passive - first attack is critical
    if (card?.templateId === 'kael' && !card?.hasActedFirst) {
      dmg = Math.round(dmg * 1.5);
      s.log.push(`${card?.name}: Langkah Senyap! Serangan kritikal!`);
    }
    card.hasActedFirst = true;
    s.log.push(`${card?.name} menggunakan ${card?.basicAttack} pada ${target?.name}.`);
    dealDamage(target, dmg, s.log);
    s[energyKey] = Math.min(10, (s[energyKey] ?? 0) + 1);

    // Mira passive
    if (target?.templateId === 'mira' && target?.alive) {
      card.debuffs.push({ type: 'spdDown', value: 0.1, turns: 1 });
      s.log.push(`Aura Dingin Mira! ${card?.name} SPD turun 10%.`);
    }

    // Nyx passive
    if (card?.templateId === 'nyx' && !target?.alive) {
      card.dodgeNext = true;
      s.log.push(`${card?.name} menghilang setelah membunuh!`);
    }
  } else if (action === 'skill') {
    if ((s[energyKey] ?? 0) < (card?.skillCost ?? 99)) {
      s.log.push(`Energi tidak cukup untuk ${card?.skillName}!`);
      return s;
    }
    s[energyKey] -= card?.skillCost ?? 0;
    card.hasActedFirst = true;

    // Specific skill implementations
    switch (card?.templateId) {
      case 'kael': {
        const target = chooseTarget();
        if (target) {
          const dmg = Math.round(atk * 1.3); // ignore 30% DEF simplified
          s.log.push(`${card?.name}: ${card?.skillName} pada ${target?.name}!`);
          dealDamage(target, dmg, s.log);
        }
        break;
      }
      case 'lyra': {
        for (let i = 0; i < 3; i++) {
          const candidates = getLegalTargetIndices(card, enemyTeam, 'skill').map(i => enemyTeam[i]);
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          if (target) {
            const dmg = Math.round(atk * 0.7);
            dealDamage(target, dmg, s.log);
          }
        }
        s.log.push(`${card?.name}: ${card?.skillName}! 3 panah menghantam musuh!`);
        break;
      }
      case 'rok': {
        for (const ally of getAlive(actorTeam)) {
          ally.buffs.push({ type: 'dmgReduce', value: 0.4, turns: 2 });
        }
        s.log.push(`${card?.name}: ${card?.skillName}! Tim terlindungi 40% selama 2 giliran.`);
        break;
      }
      case 'senna': {
        const alive = getAlive(enemyTeam);
        let killedAny = false;
        for (const e of alive) {
          const dmg = Math.round(atk * 1.2);
          dealDamage(e, dmg, s.log);
          e.debuffs.push({ type: 'burn', value: 0.05, turns: 2 });
          if (!e?.alive) killedAny = true;
        }
        s.log.push(`${card?.name}: ${card?.skillName}! Ledakan menghantam seluruh musuh!`);
        if (killedAny) {
          s[energyKey] = Math.min(10, (s[energyKey] ?? 0) + 2);
          s.log.push('Reaksi Berantai! Energi +2!');
        }
        break;
      }
      case 'zephyr': {
        for (const ally of getAlive(actorTeam)) {
          ally.buffs.push({ type: 'spdUp', value: 0.2, turns: 3 });
        }
        s.log.push(`${card?.name}: ${card?.skillName}! SPD tim +20% selama 3 giliran.`);
        break;
      }
      case 'mira': {
        const target = getAlive(actorTeam).reduce(
          (min: BattleCard | null, c: BattleCard) => (!min || c.hp < min.hp ? c : min), null
        );
        if (target) {
          const heal = Math.round((card?.maxHp ?? 0) * 0.35);
          target.hp = Math.min(target?.maxHp ?? 0, (target?.hp ?? 0) + heal);
          s.log.push(`${card?.name}: ${card?.skillName}! ${target?.name} +${heal} HP.`);
        }
        break;
      }
      case 'drak': {
        const target = chooseTarget();
        if (target) {
          for (let i = 0; i < 2; i++) {
            const dmg = Math.round(atk * 0.9);
            dealDamage(target, dmg, s.log);
          }
          const selfDmg = Math.round((card?.maxHp ?? 0) * 0.1);
          card.hp = Math.max(1, (card?.hp ?? 0) - selfDmg);
          s.log.push(`${card?.name}: ${card?.skillName}! 2 tebasan pada ${target?.name}! Drak -${selfDmg} HP.`);
        }
        break;
      }
      case 'nyx': {
        const target = getLowestHpTarget(enemyTeam);
        if (target) {
          let dmg = atk;
          if ((target?.hp ?? 0) < (target?.maxHp ?? 1) * 0.3) dmg *= 2;
          s.log.push(`${card?.name}: ${card?.skillName} pada ${target?.name}!`);
          dealDamage(target, Math.round(dmg), s.log);
          if (!target?.alive) {
            card.dodgeNext = true;
            s.log.push(`${card?.name} menghilang!`);
          }
        }
        break;
      }
      case 'orion': {
        for (const ally of getAlive(actorTeam)) {
          ally.shield += Math.round((card?.maxHp ?? 0) * 0.2);
        }
        s.log.push(`${card?.name}: ${card?.skillName}! Perisai untuk seluruh tim.`);
        break;
      }
      case 'vesta': {
        for (const ally of getAlive(actorTeam)) {
          const heal = Math.round((ally?.maxHp ?? 0) * 0.15);
          ally.hp = Math.min(ally?.maxHp ?? 0, (ally?.hp ?? 0) + heal);
          ally.debuffs = [];
        }
        s.log.push(`${card?.name}: ${card?.skillName}! Tim dipulihkan dan debuff hilang.`);
        break;
      }
      case 'shin': {
        const targets = getLegalTargetIndices(card, enemyTeam, 'skill').map(i => enemyTeam[i]);
        if (targets?.length === 1) {
          // Konsentrasi passive
          const t = targets[0];
          for (let i = 0; i < 4; i++) {
            dealDamage(t, Math.round(atk * 0.4), s.log);
          }
          s.log.push(`${card?.name}: ${card?.skillName} + Konsentrasi! 4 pukulan pada ${t?.name}!`);
        } else {
          for (let i = 0; i < 4; i++) {
            const available = getLegalTargetIndices(card, enemyTeam, 'skill').map(i => enemyTeam[i]);
            const t = available[Math.floor(Math.random() * available.length)];
            if (t) dealDamage(t, Math.round(atk * 0.4), s.log);
          }
          s.log.push(`${card?.name}: ${card?.skillName}! 4 pukulan acak!`);
        }
        break;
      }
      case 'elara': {
        for (const e of getAlive(enemyTeam)) {
          dealDamage(e, Math.round(atk * 1.5), s.log);
        }
        s.log.push(`${card?.name}: ${card?.skillName}! Supernova menghancurkan musuh!`);
        break;
      }
      default: {
        const target = chooseTarget();
        if (target) {
          dealDamage(target, atk, s.log);
          s.log.push(`${card?.name}: ${card?.skillName}!`);
        }
      }
    }
  } else if (action === 'defend') {
    card.defending = true;
    card.hasActedFirst = true;
    s.log.push(`${card.name} bertahan! Damage serangan berkurang 50% sampai giliran berikutnya.`);
    s[energyKey] = Math.min(10, (s[energyKey] ?? 0) + 1);
  }

  // Check win
  if (isTeamDead(s.teamB)) {
    s.finished = true;
    s.winner = 'A';
    s.log.push('Tim A menang!');
  } else if (isTeamDead(s.teamA)) {
    s.finished = true;
    s.winner = 'B';
    s.log.push('Tim B menang!');
  }

  return s;
}

// AI turn for campaign enemies
export function executeAITurn(state: BattleState): BattleState {
  if (state.finished) return state;
  let s: BattleState = structuredClone(state);
  s.log.push('Giliran musuh dimulai.');
  for (const card of s.teamB) card.defending = false;
  const alive = getAlive(s.teamB);
  for (const card of alive) {
    if (s.finished) break;
    const idx = s.teamB.findIndex(c => c.id === card.id);
    // Simple AI: use skill if energy >= cost, else attack
    if ((s?.energyB ?? 0) >= (card?.skillCost ?? 99)) {
      s = executeAction(s, 'teamB', idx, 'skill');
    } else {
      s = executeAction(s, 'teamB', idx, 'attack');
    }
  }
  if (s.finished) return s;
  // End of turn effects
  applyBurn(s.teamA, s.log);
  applyBurn(s.teamB, s.log);
  tickBuffsDebuffs(s.teamA);
  tickBuffsDebuffs(s.teamB);
  s.turn++;
  for (const card of s.teamA) card.defending = false;
  if (s.actedA) s.actedA = [];
  s.log.push(`Giliran ${s.turn}: tim kamu siap bertindak.`);

  if (isTeamDead(s.teamB)) {
    s.finished = true;
    s.winner = 'A';
    s.log.push('Tim A menang!');
  } else if (isTeamDead(s.teamA)) {
    s.finished = true;
    s.winner = 'B';
    s.log.push('Tim B menang!');
  }

  return s;
}

// Generate campaign enemies for a floor
export function generateCampaignEnemies(floor: number): any[] {
  const templates = [
    { id: 'enemy_grunt', name: 'Prajurit', role: 'DPS', baseHp: 400, baseAtk: 60, baseSpd: 40, skillName: 'Serang Kuat', skillDesc: '', skillCost: 3, passiveName: '', passiveDesc: '', basicAttack: 'Tebasan', templateId: 'enemy_grunt' },
    { id: 'enemy_guard', name: 'Pengawal', role: 'Tank', baseHp: 700, baseAtk: 40, baseSpd: 30, skillName: 'Perisai', skillDesc: '', skillCost: 3, passiveName: '', passiveDesc: '', basicAttack: 'Hantaman', templateId: 'enemy_guard' },
    { id: 'enemy_mage', name: 'Penyihir', role: 'DPS', baseHp: 300, baseAtk: 80, baseSpd: 50, skillName: 'Bola Api', skillDesc: '', skillCost: 2, passiveName: '', passiveDesc: '', basicAttack: 'Percikan', templateId: 'enemy_mage' },
    { id: 'enemy_healer', name: 'Tabib', role: 'Healer', baseHp: 350, baseAtk: 30, baseSpd: 45, skillName: 'Penyembuhan', skillDesc: '', skillCost: 3, passiveName: '', passiveDesc: '', basicAttack: 'Pukulan', templateId: 'enemy_healer' },
  ];

  const scale = 1 + (floor - 1) * 0.15;
  const isBoss = floor % 5 === 0;
  const count = isBoss ? 4 : Math.min(4, 2 + Math.floor(floor / 5));

  const enemies: any[] = [];
  for (let i = 0; i < count; i++) {
    const t = templates[i % templates.length];
    const bossScale = isBoss && i === 0 ? 2 : 1;
    enemies.push({
      ...t,
      id: `enemy_${floor}_${i}`,
      name: isBoss && i === 0 ? `Bos Lt.${floor}` : t?.name,
      baseHp: Math.round((t?.baseHp ?? 400) * scale * bossScale),
      baseAtk: Math.round((t?.baseAtk ?? 60) * scale * bossScale),
      baseSpd: Math.round((t?.baseSpd ?? 40) * scale),
      bonusHp: 0, bonusAtk: 0, bonusSpd: 0,
    });
  }
  return enemies;
}

// Floor reward
export function getFloorReward(floor: number): { coins: number; dust: number; gems: number } {
  const isBoss = floor % 5 === 0;
  return {
    coins: 30 + floor * 5 + (isBoss ? 50 : 0),
    dust: 10 + floor * 2 + (isBoss ? 20 : 0),
    gems: isBoss ? 5 : 0,
  };
}

// PvP uses the same actions, but never executes the other player's actions as AI.
export function endDuelTurn(state: BattleState, team: 'A' | 'B'): BattleState {
  if (state.finished) throw new BattleActionError('Pertarungan sudah selesai.');
  if (state.activeTeam !== team) throw new BattleActionError('Belum giliran tim kamu.');
  const s = structuredClone(state);
  if (team === 'B') {
    applyBurn(s.teamA, s.log); applyBurn(s.teamB, s.log);
    tickBuffsDebuffs(s.teamA); tickBuffsDebuffs(s.teamB);
    s.turn++;
    if (isTeamDead(s.teamA) || isTeamDead(s.teamB)) {
      s.finished = true;
      s.winner = isTeamDead(s.teamA) && isTeamDead(s.teamB) ? null : isTeamDead(s.teamB) ? 'A' : 'B';
      s.log.push(s.winner ? `Tim ${s.winner} menang!` : 'Pertarungan seri.');
      return s;
    }
  }
  s.activeTeam = team === 'A' ? 'B' : 'A';
  if (s.activeTeam === 'A') s.actedA = []; else s.actedB = [];
  for (const card of s.activeTeam === 'A' ? s.teamA : s.teamB) card.defending = false;
  s.log.push(`Giliran tim ${s.activeTeam}.`);
  return s;
}
