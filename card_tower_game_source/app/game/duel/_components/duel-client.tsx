'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { getLegalTargetIndices, skillUsesSelectedTarget, type BattleAction } from '@/lib/battle-engine';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Swords, Shield, Zap, Users } from 'lucide-react';

export default function DuelClient() {
  const router = useRouter();
  const [tab, setTab] = useState<'lobby' | 'create' | 'battle'>('lobby');
  const [duelType, setDuelType] = useState<'friendly' | 'professional'>('friendly');
  const [availableDuels, setAvailableDuels] = useState<any[]>([]);
  const [myDuels, setMyDuels] = useState<any[]>([]);
  const [battleState, setBattleState] = useState<any>(null);
  const [duelId, setDuelId] = useState<string | null>(null);
  const [actedCards, setActedCards] = useState<Set<number>>(new Set());
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [myCards, setMyCards] = useState<any[]>([]);
  const [stakeCardIds, setStakeCardIds] = useState<string[]>([]);
  const [stakeCoins, setStakeCoins] = useState(0);
  const [match, setMatch] = useState<any>(null);
  const [offer, setOffer] = useState<any>(null);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [targets, setTargets] = useState<Record<number, number>>({});
  const busy = useRef(false);
  const side = match?.side ?? 'A';
  const allies = side === 'A' ? battleState?.teamA : battleState?.teamB;
  const enemies = side === 'A' ? battleState?.teamB : battleState?.teamA;
  const energy = side === 'A' ? battleState?.energyA : battleState?.energyB;
  const myTurn = match?.status === 'active' && (battleState?.activeTeam ?? 'A') === side;
  const stakeText = (d: any) => (d.stakes ?? []).map((s: any) => s.cardId ? `[${s.card?.template?.tier ?? '?'}] ${s.card?.template?.name ?? 'Kartu'}` : `${s.coins} koin`).join(', ') || 'Tanpa taruhan';

  const api = async (body: any) => {
    const res = await fetch('/api/game/duel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error ?? 'Permintaan duel gagal.');
    return data;
  };
  const loadDuels = useCallback(async () => {
    try {
      const [avail, mine, cards, me] = await Promise.all([
        api({ action: 'list' }), api({ action: 'myDuels' }),
        fetch('/api/game/cards').then(async r => { if (!r.ok) throw new Error('Daftar kartu gagal dimuat.'); return r.json(); }),
        fetch('/api/game/me').then(async r => { if (!r.ok) throw new Error('Profil gagal dimuat.'); return r.json(); }),
      ]);
      setAvailableDuels(avail); setMyDuels(mine); setMyCards(cards); setTeamIds(JSON.parse(me.teamSlots));
    } catch (error) { console.error('duel.load', error); setMsg('Daftar duel gagal dimuat. Coba Refresh.'); }
  }, []);
  useEffect(() => { void loadDuels(); }, [loadDuels]);
  const applyMatch = (data: any) => {
    setMatch(data); setDuelId(data.duelId); setBattleState(data.battleState);
    setActedCards(new Set(data.side === 'A' ? data.battleState?.actedA ?? [] : data.battleState?.actedB ?? []));
    setTab('battle');
  };
  const requestAction = async (body: any, apply: (data: any) => void) => {
    if (busy.current) return;
    busy.current = true; setLoading(true); setMsg('');
    try { apply(await api(body)); }
    catch (error) { console.error('duel.request', error); setMsg(error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'Koneksi terputus. Muat ulang status sebelum mencoba lagi.'); }
    finally { busy.current = false; setLoading(false); }
  };
  const openDuel = (id: string) => requestAction({ action: 'status', duelId: id }, applyMatch);
  useEffect(() => {
    if (tab !== 'battle' || !duelId || !['active', 'confirming'].includes(match?.status)) return;
    const timer = setInterval(() => { void openDuel(duelId); }, 5000);
    return () => clearInterval(timer);
  }, [tab, duelId, match?.status]);
  const createDuel = () => requestAction({ action: offer ? 'accept' : 'create', duelId: offer?.id, type: duelType,
    stakeCardIds: duelType === 'professional' ? stakeCardIds : [], stakeCoins: duelType === 'professional' ? stakeCoins : 0 }, data => {
    setOffer(null); setStakeCardIds([]); setStakeCoins(0);
    if (data.battleState) applyMatch(data);
    else { setMsg('Duel dibuat! Menunggu lawan. Tim dan taruhan dikunci sampai duel selesai atau dibatalkan.'); setTab('lobby'); void loadDuels(); }
  });
  const acceptDuel = (d: any) => {
    if (d.type === 'professional') { setOffer(d); setDuelType('professional'); setStakeCardIds([]); setStakeCoins(0); setTab('create'); }
    else void requestAction({ action: 'accept', duelId: d.id }, applyMatch);
  };
  const cancelDuel = (id: string) => requestAction({ action: 'cancel', duelId: id }, () => { setTab('lobby'); setMatch(null); void loadDuels(); });
  const doAction = (cardIndex: number, actionType: BattleAction) => {
    if (!myTurn || actedCards.has(cardIndex)) return;
    const card = allies[cardIndex];
    const legal = getLegalTargetIndices(card, enemies, actionType);
    const usesTarget = actionType === 'attack' || (actionType === 'skill' && skillUsesSelectedTarget(card));
    const targetIndex = usesTarget ? (legal.includes(targets[cardIndex]) ? targets[cardIndex] : legal[0]) : undefined;
    return requestAction({ action: 'turn', duelId, revision: match.revision, cardIndex, actionType, targetIndex }, applyMatch);
  };
  const endTurn = () => requestAction({ action: 'endTurn', duelId, revision: match.revision }, applyMatch);
  const surrender = () => { if (window.confirm('Menyerah? Jika duel profesional, taruhan menjadi milik lawan.')) void requestAction({ action: 'surrender', duelId, revision: match.revision }, applyMatch); };

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-4">Duel</h1>

      {msg && <p className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}

      {tab === 'lobby' && (
        <div className="space-y-4">
          <button disabled={loading} onClick={() => { setOffer(null); setStakeCardIds([]); setStakeCoins(0); setTab('create'); }}
            className="w-full py-2 rounded bg-primary text-primary-foreground text-sm font-medium">
            Buat Duel Baru
          </button>

          {/* My pending duels */}
          {myDuels.length > 0 && (
            <div>
              <p className="text-xs font-medium mb-1">Duel Saya</p>
              {myDuels.map((d: any) => (
                <div key={d?.id} className="flex items-center justify-between p-2 rounded bg-card border border-border mb-1 text-xs">
                  <span>{d?.type === 'professional' ? '⚔️ Pro' : '🤝 Friendly'} • {d?.status}</span>
                  {d?.status === 'pending' && (
                    <button disabled={loading} onClick={() => cancelDuel(d?.id)} className="text-destructive underline">Batalkan</button>
                  )}
                  {['active', 'confirming'].includes(d?.status) && (
                    <button disabled={loading} onClick={() => openDuel(d.id)} className="text-primary underline">{d.status === 'confirming' ? 'Tinjau taruhan' : 'Lanjutkan'}</button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Available duels */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-medium">Duel Tersedia ({availableDuels.length})</p>
              <button onClick={loadDuels} className="text-xs text-primary underline">Refresh</button>
            </div>
            {availableDuels.length === 0 && <p className="text-xs text-muted-foreground">Tidak ada duel terbuka.</p>}
            {availableDuels.map((d: any) => (
              <div key={d?.id} className="flex items-center justify-between p-2 rounded bg-card border border-border mb-1 text-xs">
                <div>
                  <span className="font-medium">{d?.challenger?.name ?? '?'}</span>
                  <span className="text-muted-foreground"> • {d?.type === 'professional' ? '⚔️ Pro' : '🤝 Friendly'}</span>
                  {d?.stakes?.length > 0 && <p className="text-yellow-500">Taruhan pembuat: {stakeText(d)}</p>}
                </div>
                <button onClick={() => acceptDuel(d)} disabled={loading}
                  className="px-2 py-1 rounded bg-primary text-primary-foreground disabled:opacity-50">Terima</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'create' && (
        <div className="space-y-4">
          {offer && <p className="text-xs">Taruhan lawan: {stakeText(offer)}. Pilih taruhanmu; pembuat duel akan meninjau sebelum pertandingan dimulai.</p>}
          <div className="flex gap-2">
            <button disabled={!!offer || loading} onClick={() => setDuelType('friendly')}
              className={`flex-1 py-2 rounded text-sm border ${duelType === 'friendly' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border'}`}>
              Friendly
            </button>
            <button disabled={!!offer || loading} onClick={() => setDuelType('professional')}
              className={`flex-1 py-2 rounded text-sm border ${duelType === 'professional' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border'}`}>
              Profesional
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            {duelType === 'friendly' ? 'Duel tanpa taruhan, untuk latihan.' : 'Duel dengan taruhan kartu atau resource. Pemenang mendapat taruhan lawan.'}
          </p>

          {duelType === 'professional' && (
            <div className="space-y-2">
              <div>
                <label className="text-xs font-medium">Taruhan Koin</label>
                <input type="number" min={0} value={stakeCoins}
                  onChange={e => setStakeCoins(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded bg-card border border-border text-sm mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium">Taruhan Kartu Cadangan (sisakan minimal 4 kartu)</label>
                <div className="space-y-1 max-h-32 overflow-y-auto mt-1">
                  {myCards.filter((c: any) => !c?.locked && !teamIds.includes(c.id)).map((c: any) => (
                    <label key={c?.id} className="flex items-center gap-2 text-xs p-1 cursor-pointer">
                      <input type="checkbox" checked={stakeCardIds.includes(c?.id)}
                        onChange={() => setStakeCardIds(prev => prev.includes(c?.id) ? prev.filter((x: string) => x !== c?.id) : [...prev, c?.id])} />
                      [{c?.template?.tier}] {c?.template?.name} Lv.{c?.level ?? 1}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={() => setTab('lobby')}
              className="flex-1 py-2 rounded bg-secondary text-secondary-foreground text-sm">Batal</button>
            <button onClick={createDuel} disabled={loading}
              className="flex-1 py-2 rounded bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              {loading ? 'Memproses...' : offer ? 'Setujui dan Ajukan Taruhan' : 'Buat Duel'}
            </button>
          </div>
        </div>
      )}

      {tab === 'battle' && battleState && (
        <div className="space-y-4">
          <div className="text-xs font-mono text-muted-foreground">Putaran {battleState?.turn ?? 1} • Energi: {energy ?? 0} • {myTurn ? 'Giliran kamu' : 'Menunggu lawan'}</div>
          <button disabled={loading} onClick={() => duelId && openDuel(duelId)} className="text-xs text-primary underline">Muat ulang status</button>
          {match?.status === 'confirming' && <div className="space-y-2 text-xs">
            <p>Taruhan kedua pemain:</p>
            {(match.stakes ?? []).map((s: any, i: number) => <p key={i}>{s.userId === match.challengerId ? 'Pembuat duel' : 'Penerima duel'}: {stakeText({ stakes: [s] })}</p>)}
            {side === 'A' ? <button disabled={loading} onClick={() => requestAction({ action: 'confirm', duelId }, applyMatch)} className="px-3 py-2 rounded bg-primary text-primary-foreground">Setujui Taruhan dan Mulai</button> : <p>Menunggu pembuat menyetujui taruhanmu.</p>}
            <button disabled={loading} onClick={() => duelId && cancelDuel(duelId)} className="block text-destructive underline">Batalkan dan Kembalikan Taruhan</button>
          </div>}
          {match?.status === 'cancelled' && <p className="text-xs">Duel dibatalkan; taruhan dikembalikan. <button onClick={() => { setTab('lobby'); void loadDuels(); }} className="underline">Kembali ke Lobby</button></p>}

          {/* Enemy */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-destructive">Lawan</p>
            {(enemies ?? []).map((c: any, i: number) => (
              <div key={i} className={`text-xs p-2 rounded bg-card border border-border flex justify-between ${!c?.alive ? 'opacity-30' : ''}`}>
                <span>{c?.name}</span>
                <span className="font-mono">HP {c?.hp ?? 0}/{c?.maxHp ?? 0}</span>
              </div>
            ))}
          </div>

          {/* Player */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary">Tim Kamu</p>
            {(allies ?? []).map((c: any, i: number) => (
              <div key={i} className={`text-xs p-2 rounded bg-card border border-border ${!c?.alive ? 'opacity-30' : ''}`}>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">{c?.name}</span>
                  <span className="font-mono">HP {c?.hp ?? 0}/{c?.maxHp ?? 0}</span>
                </div>
                {c?.alive && !actedCards.has(i) && !battleState?.finished && myTurn && (
                  <div>
                    <label className="block mt-2">Sasaran:
                      <select aria-label={`Sasaran ${c.name}`} disabled={loading}
                        value={getLegalTargetIndices(c, enemies, 'attack').includes(targets[i]) ? targets[i] : getLegalTargetIndices(c, enemies, 'attack')[0] ?? ''}
                        onChange={e => setTargets(prev => ({ ...prev, [i]: Number(e.target.value) }))} className="w-full p-1 rounded bg-card text-foreground border border-border">
                        {getLegalTargetIndices(c, enemies, 'attack').map(index => <option key={index} value={index}>{enemies[index].name} — {enemies[index].position === 'front' ? 'Depan' : 'Belakang'}</option>)}
                      </select>
                    </label>
                  <div className="flex gap-1 mt-1">
                    <button disabled={loading} onClick={() => doAction(i, 'attack')} className="px-2 py-1 rounded bg-primary/20 text-primary text-xs"><Swords className="w-3 h-3 inline" /> Serang</button>
                    <button disabled={loading || energy < c.skillCost} onClick={() => doAction(i, 'skill')} className="px-2 py-1 rounded bg-yellow-500/20 text-yellow-400 text-xs"><Zap className="w-3 h-3 inline" /> Skill ({c?.skillCost})</button>
                    <button disabled={loading} onClick={() => doAction(i, 'defend')} className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-xs"><Shield className="w-3 h-3 inline" /> Bertahan</button>
                  </div>
                  </div>
                )}
                {actedCards.has(i) && <p className="text-muted-foreground">Sudah bertindak.</p>}
              </div>
            ))}
          </div>

          {!battleState?.finished && match?.status === 'active' && (
            <div className="space-y-2">
              <button disabled={loading || !myTurn} onClick={endTurn} className="w-full py-2 rounded bg-secondary text-secondary-foreground text-sm font-medium disabled:opacity-50">Akhiri Giliran</button>
              <button disabled={loading} onClick={surrender} className="text-xs text-destructive underline">Menyerah</button>
            </div>
          )}

          {battleState?.finished && (
            <div className="text-center space-y-2">
              <p className={`text-lg font-bold ${battleState?.winner === side ? 'text-green-500' : 'text-destructive'}`}>
                {battleState?.winner === null ? 'Pertarungan Seri' : battleState?.winner === side ? 'Kamu Menang!' : 'Kamu Kalah!'}
              </p>
              <button onClick={() => { setTab('lobby'); setBattleState(null); loadDuels(); }}
                className="py-2 px-6 rounded bg-secondary text-secondary-foreground text-sm">Kembali ke Lobby</button>
            </div>
          )}

          {/* Log */}
          <div className="bg-card border border-border rounded p-2 max-h-32 overflow-y-auto">
            <p className="text-xs font-medium mb-1">Log</p>
            {(battleState?.log ?? []).slice(-8).map((l: string, i: number) => (
              <p key={i} className="text-xs text-muted-foreground">{l}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
