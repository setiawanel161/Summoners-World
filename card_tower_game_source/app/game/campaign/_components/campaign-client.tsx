'use client';
import { useEffect, useRef, useState } from 'react';
import { getLegalTargetIndices, skillUsesSelectedTarget, type BattleAction } from '@/lib/battle-engine';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Swords, Shield, Zap } from 'lucide-react';

export default function CampaignClient() {
  const router = useRouter();
  const [phase, setPhase] = useState<'idle' | 'battle' | 'victory' | 'defeat'>('idle');
  const [battleState, setBattleState] = useState<any>(null);
  const [floor, setFloor] = useState(0);
  const [reward, setReward] = useState<any>(null);
  const [battleId, setBattleId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [actedCards, setActedCards] = useState<Set<number>>(new Set());
  const [targets, setTargets] = useState<Record<number, number>>({});
  const [error, setError] = useState('');
  const busy = useRef(false);

  const requestAction = async (body: any, apply: (data: any) => void) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/game/campaign', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) throw new Error(data?.error ?? 'Respons server tidak valid. Silakan coba lagi.');
      apply(data);
    } catch (err) {
      console.error('campaign.request', err);
      setError(err instanceof Error && err.name !== 'TimeoutError' ? err.message : 'Koneksi terputus atau waktu tunggu habis. Silakan coba lagi.');
    } finally {
      busy.current = false; setLoading(false);
    }
  };

  const applyBattle = (data: any) => {
    if (!data.battleState) throw new Error('Data pertarungan tidak tersedia.');
    setBattleState(data.battleState); setBattleId(data.battleId); setRevision(data.revision);
    setFloor(data.floor); setReward(data.reward ?? null);
    setActedCards(new Set(data.battleState.actedA ?? []));
    setPhase(data.battleState.finished ? data.battleState.winner === 'A' ? 'victory' : 'defeat' : 'battle');
  };

  const refreshBattle = () => requestAction({ action: 'status' }, data => { if (data.battleState) applyBattle(data); });
  useEffect(() => { void refreshBattle(); }, []);

  const startBattle = () => requestAction({ action: 'start' }, data => {
    applyBattle(data); setTargets({});
  });

  const doAction = (cardIndex: number, actionType: BattleAction) => {
    if (busy.current || actedCards.has(cardIndex)) return;
    const card = battleState.teamA[cardIndex];
    if (actionType === 'skill' && battleState.energyA < card.skillCost) return;
    const usesTarget = actionType === 'attack' || (actionType === 'skill' && skillUsesSelectedTarget(card));
    const legal = getLegalTargetIndices(card, battleState.teamB, actionType);
    const targetIndex = usesTarget ? (legal.includes(targets[cardIndex]) ? targets[cardIndex] : legal[0]) : undefined;
    return requestAction({ action: 'playerAction', battleId, revision, cardIndex, actionType, targetIndex }, applyBattle);
  };

  const endPlayerTurn = () => requestAction({ action: 'endPlayerTurn', battleId, revision }, applyBattle);

  const claimReward = () => requestAction({ action: 'claimReward', battleId, revision }, applyBattle);
  const abandonBattle = () => {
    if (window.confirm('Tinggalkan pertarungan tanpa hadiah?')) void requestAction({ action: 'abandon', battleId, revision }, applyBattle);
  };

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-4">Campaign — Mendaki Menara</h1>
      {error && <div role="alert" className="text-xs text-destructive mb-3">{error} <button disabled={loading} onClick={refreshBattle} className="underline">Muat ulang status</button></div>}

      {phase === 'idle' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Kalahkan musuh di setiap lantai untuk mendapat resource.</p>
          <button onClick={startBattle} disabled={loading}
            className="w-full py-3 rounded-md bg-primary text-primary-foreground font-medium disabled:opacity-50">
            {loading ? 'Memulai...' : 'Mulai Pertarungan'}
          </button>
        </div>
      )}

      {phase === 'battle' && battleState && (
        <div className="space-y-4">
          <div className="text-xs font-mono text-muted-foreground">Lantai {floor} • Giliran {battleState?.turn ?? 1} • Energi: {battleState?.energyA ?? 0}</div>

          <p className="text-xs text-muted-foreground">Pilih sasaran di baris depan. Baris belakang baru terbuka setelah baris depan kalah, kecuali kemampuan khusus. Bertahan mengurangi damage serangan 50% hingga giliran berikutnya.</p>
          {loading && <p role="status" className="text-xs">Memproses aksi…</p>}

          {/* Enemy team */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-destructive">Musuh</p>
            {(battleState?.teamB ?? []).map((c: any, i: number) => (
              <div key={i} className={`text-xs p-2 rounded bg-card border border-border flex justify-between ${!c?.alive ? 'opacity-30' : ''}`}>
                <span>{c?.name} ({c?.position === 'front' ? 'Depan' : 'Belakang'})</span>
                <span className="font-mono">HP {c?.hp ?? 0}/{c?.maxHp ?? 0} ATK {c?.atk ?? 0}</span>
              </div>
            ))}
          </div>

          {/* Player team */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary">Tim Kamu</p>
            {(battleState?.teamA ?? []).map((c: any, i: number) => {
              const legal = getLegalTargetIndices(c, battleState.teamB, 'attack');
              const selectedTarget = legal.includes(targets[i]) ? targets[i] : legal[0];
              return (
              <div key={i} data-testid={`hero-${i}`} className={`text-xs p-2 rounded bg-card border border-border ${!c?.alive ? 'opacity-30' : ''}`}>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">{c?.name} ({c?.position === 'front' ? 'Depan' : 'Belakang'})</span>
                  <span className="font-mono">HP {c?.hp ?? 0}/{c?.maxHp ?? 0}</span>
                </div>
                {c?.alive && !actedCards.has(i) && (
                  <div>
                    <label className="block mt-2">Sasaran serangan{skillUsesSelectedTarget(c) ? ' / skill' : ''}:
                      <select aria-label={`Sasaran ${c.name}`} disabled={loading} value={selectedTarget ?? ''}
                        onChange={event => setTargets(prev => ({ ...prev, [i]: Number(event.target.value) }))}
                        className="w-full p-1 mt-1 rounded bg-card border border-border text-foreground">
                        {legal.map(index => <option key={index} value={index}>{battleState.teamB[index].name} — {battleState.teamB[index].position === 'front' ? 'Depan' : 'Belakang'} (HP {battleState.teamB[index].hp})</option>)}
                      </select>
                    </label>
                    <p className="mt-1 text-muted-foreground">{c.skillName}: {c.skillDesc || 'Menyerang satu musuh.'}{!skillUsesSelectedTarget(c) ? ' Sasaran skill otomatis sesuai deskripsi.' : ''}</p>
                    {c.templateId === 'lyra' && <p className="text-muted-foreground">Mata Elang: bisa membidik baris belakang.</p>}
                    {battleState.energyA < c.skillCost && <p className="text-muted-foreground">Energi kurang: pilih Serang atau Bertahan.</p>}
                  <div className="flex gap-1 mt-1">
                    <button disabled={loading} onClick={() => doAction(i, 'attack')}
                      className="px-2 py-1 rounded bg-primary/20 text-primary text-xs flex items-center gap-1">
                      <Swords className="w-3 h-3" /> Serang
                    </button>
                    <button disabled={loading || battleState.energyA < c.skillCost} onClick={() => doAction(i, 'skill')}
                      className="px-2 py-1 rounded bg-yellow-500/20 text-yellow-400 text-xs flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                      title={`${c?.skillName} (${c?.skillCost} energi)`}>
                      <Zap className="w-3 h-3" /> Skill ({c?.skillCost})
                    </button>
                    <button disabled={loading} onClick={() => doAction(i, 'defend')}
                      className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-xs flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Bertahan
                    </button>
                  </div>
                  </div>
                )}
                {actedCards.has(i) && c?.alive && <span className="text-xs text-muted-foreground italic">{c.defending ? 'Bertahan — damage serangan berkurang 50%' : 'Sudah bertindak — tanpa pengurangan Bertahan'}</span>}
              </div>
            ); })}
          </div>

          {!battleState?.finished && (
            <button disabled={loading} onClick={endPlayerTurn}
              className="w-full py-2 rounded-md bg-secondary text-secondary-foreground text-sm font-medium">
              Akhiri Giliran
            </button>
          )}

          <button disabled={loading} onClick={abandonBattle} className="text-xs text-destructive underline">Tinggalkan pertarungan</button>

          {/* Battle log */}
          <div className="bg-card border border-border rounded p-2 max-h-40 overflow-y-auto">
            <p className="text-xs font-medium mb-1">Log Pertarungan</p>
            {(battleState?.log ?? []).slice(-10).map((l: string, i: number) => (
              <p key={i} className="text-xs text-muted-foreground">{l}</p>
            ))}
          </div>
        </div>
      )}

      {phase === 'victory' && (
        <div className="space-y-4 text-center">
          <p className="text-lg font-bold text-green-500">Menang! Lantai {floor} selesai!</p>
          {!reward ? (
            <button disabled={loading} onClick={claimReward}
              className="py-2 px-6 rounded-md bg-primary text-primary-foreground font-medium">Klaim Hadiah</button>
          ) : (
            <div className="space-y-2">
              <p className="text-sm">+{reward?.coins ?? 0} Koin • +{reward?.dust ?? 0} Dust • +{reward?.gems ?? 0} Gems</p>
              <button onClick={() => { setPhase('idle'); setReward(null); setBattleState(null); }}
                className="py-2 px-6 rounded-md bg-secondary text-secondary-foreground font-medium">Lanjut</button>
            </div>
          )}
        </div>
      )}

      {phase === 'defeat' && (
        <div className="space-y-4 text-center">
          <p className="text-lg font-bold text-destructive">Kalah! Coba lagi.</p>
          <button onClick={() => { setPhase('idle'); setBattleState(null); }}
            className="py-2 px-6 rounded-md bg-secondary text-secondary-foreground font-medium">Kembali</button>
        </div>
      )}
    </div>
  );
}
