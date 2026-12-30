'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Coins, FlaskRound, Hammer, Lock } from 'lucide-react';
import { POTION_GRADES, itemName, potionId, potionRecipe, potionSuccessRate, starLabel } from '@/lib/game-data';

const pct = (rate: number) => `${Math.round(rate * 100)}%`;

export default function WorkshopClient() {
  const router = useRouter();
  const [tab, setTab] = useState<'item' | 'weapon'>('item');
  const [me, setMe] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchMe = () => fetch('/api/game/me').then(r => r.json());
  useEffect(() => { fetchMe().then(setMe).catch(error => console.error('workshop.load', error)); }, []);

  const craft = async (grade: number) => {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/game/workshop', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'craft-potion', grade }), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Racikan gagal diproses.');
      setMsg(data.message);
      setMe(await fetchMe());
    } catch (error) { console.error('workshop.craft', error); setMsg(error instanceof Error ? error.message : 'Racikan gagal diproses. Muat ulang halaman.'); }
    finally { setBusy(false); }
  };

  let failures: Record<string, number> = {};
  try { failures = JSON.parse(me?.craftFailures ?? '{}'); } catch { failures = {}; }
  const qty = (itemId: string) => me?.items?.find((i: any) => i.itemId === itemId)?.quantity ?? 0;
  const tabs = [
    { key: 'item', label: 'Buat Item', icon: FlaskRound },
    { key: 'weapon', label: 'Tempa Senjata', icon: Hammer },
  ] as const;

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-1">Workshop</h1>
      <p className="flex items-center gap-1 text-xs font-mono mb-3"><Coins className="w-3 h-3" /> {me?.coins ?? 0} gold</p>

      <div className="flex gap-2 mb-4">
        {tabs.map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setMsg(''); }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium border ${
              tab === t.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border'
            }`}>
            <t.icon className="w-3 h-3" /> {t.label}
          </button>
        ))}
      </div>
      {msg && <p className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}

      {tab === 'item' && (
        <>
          <h2 className="text-sm font-bold mb-1">Racik Obat — Racikan Herbal</h2>
          <p className="text-xs text-muted-foreground mb-2">
            Racikan Herbal dipakai untuk naik bintang di Ruang Sintesis. Gagal meracik menghanguskan bahan dan gold,
            tetapi menambah +5% peluang racikan yang sama berikutnya. Bahan dibeli di Merchant (sementara, sebelum dungeon dibuka).
          </p>
          <div className="space-y-2">
            {POTION_GRADES.map(grade => {
              const recipe = potionRecipe(grade);
              const enough = recipe.ingredients.every(i => qty(i.id) >= i.quantity) && (me?.coins ?? 0) >= recipe.gold;
              return (
                <div key={grade} className="p-2 rounded bg-card border border-border text-xs">
                  <div className="flex justify-between items-center mb-1">
                    <strong>Racikan Herbal ★{grade} <span className="font-normal text-muted-foreground">(dimiliki {qty(potionId(grade))})</span></strong>
                    <span>Peluang {pct(potionSuccessRate(grade, failures[grade] ?? 0))}</span>
                  </div>
                  <p className="text-muted-foreground mb-1">
                    {recipe.ingredients.map(i => `${i.quantity}× ${itemName(i.id)} (${qty(i.id)})`).join(' + ')} + {recipe.gold} gold
                    {' '}• untuk {starLabel(grade)} → {starLabel(grade + 1)}
                  </p>
                  <button disabled={busy || !enough} onClick={() => craft(grade)}
                    className="w-full py-1.5 rounded bg-primary text-primary-foreground disabled:opacity-50">Racik</button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'weapon' && (
        <div className="p-6 rounded bg-card border border-border text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-muted-foreground" />
          <p className="text-sm font-medium">Tempa Senjata Segera Hadir</p>
          <p className="text-xs text-muted-foreground">Sistem senjata sedang dirancang dan akan dibuka setelah disetujui.</p>
        </div>
      )}
    </div>
  );
}
