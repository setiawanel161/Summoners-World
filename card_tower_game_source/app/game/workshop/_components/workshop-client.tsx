'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Coins, FlaskRound, Hammer } from 'lucide-react';
import {
  POTION_GRADES, WEAPON_ATK_BONUS_PER_GRADE, WEAPON_GRADES, canEquipWeapon, getStarColor, heroStats, itemName, potionId,
  potionRecipe, potionSuccessRate, starLabel, weaponId, weaponRecipe, weaponSuccessRate,
} from '@/lib/game-data';

const pct = (rate: number) => `${Math.round(rate * 100)}%`;

export default function WorkshopClient() {
  const router = useRouter();
  const [tab, setTab] = useState<'item' | 'weapon'>('item');
  const [me, setMe] = useState<any>(null);
  const [cards, setCards] = useState<any[]>([]);
  const [equipGrade, setEquipGrade] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchAll = () => Promise.all([fetch('/api/game/me').then(r => r.json()), fetch('/api/game/cards').then(r => r.json())]);
  const applyData = ([meData, cardData]: any[]) => { setMe(meData); setCards(Array.isArray(cardData) ? cardData : []); };
  useEffect(() => { fetchAll().then(applyData).catch(error => console.error('workshop.load', error)); }, []);

  const send = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/game/workshop', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Aksi Workshop gagal.');
      setMsg(data.message);
      applyData(await fetchAll());
    } catch (error) { console.error('workshop.action', error); setMsg(error instanceof Error ? error.message : 'Aksi Workshop gagal. Muat ulang halaman.'); }
    finally { setBusy(false); }
  };
  const craft = (grade: number) => send({ action: 'craft-potion', grade });

  let failures: Record<string, number> = {};
  try { failures = JSON.parse(me?.craftFailures ?? '{}'); } catch { failures = {}; }
  const qty = (itemId: string) => me?.items?.find((i: any) => i.itemId === itemId)?.quantity ?? 0;
  const sortedCards = [...cards].sort((a, b) => b.star - a.star || b.level - a.level || a.template.name.localeCompare(b.template.name));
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
        <>
          <h2 className="text-sm font-bold mb-1">Tempa Senjata</h2>
          <p className="text-xs text-muted-foreground mb-2">
            Senjata Tempa ★N menambah ATK +{Math.round(WEAPON_ATK_BONUS_PER_GRADE * 100)}% × N dan hanya dapat dipakai hero berbintang minimal N.
            Gagal menempa menghanguskan bijih dan gold, tetapi menambah +5% peluang tempa yang sama berikutnya. Bijih dibeli di Merchant (sementara, sebelum dungeon dibuka).
          </p>
          <div className="space-y-2 mb-6">
            {WEAPON_GRADES.map(grade => {
              const recipe = weaponRecipe(grade);
              const enough = recipe.ingredients.every(i => qty(i.id) >= i.quantity) && (me?.coins ?? 0) >= recipe.gold;
              return (
                <div key={grade} className="p-2 rounded bg-card border border-border text-xs">
                  <div className="flex justify-between items-center mb-1">
                    <strong>Senjata Tempa ★{grade} <span className="font-normal text-muted-foreground">(dimiliki {qty(weaponId(grade))})</span></strong>
                    <span>Peluang {pct(weaponSuccessRate(grade, failures[weaponId(grade)] ?? 0))}</span>
                  </div>
                  <p className="text-muted-foreground mb-1">
                    {recipe.ingredients.map(i => `${i.quantity}× ${itemName(i.id)} (${qty(i.id)})`).join(' + ')} + {recipe.gold} gold
                    {' '}• ATK +{Math.round(WEAPON_ATK_BONUS_PER_GRADE * grade * 100)}%
                  </p>
                  <button disabled={busy || !enough} onClick={() => send({ action: 'forge-weapon', grade })}
                    className="w-full py-1.5 rounded bg-primary text-primary-foreground disabled:opacity-50">Tempa</button>
                </div>
              );
            })}
          </div>

          <h2 className="text-sm font-bold mb-1">Pasang Senjata</h2>
          <p className="text-xs text-muted-foreground mb-2">Senjata yang dilepas atau diganti kembali ke inventaris.</p>
          {!cards.length && <p className="text-xs text-muted-foreground">Belum punya karakter. Buka paket di Store.</p>}
          <div className="space-y-1">
            {sortedCards.map(c => {
              const options = WEAPON_GRADES.filter(g => canEquipWeapon(c.star, g) && qty(weaponId(g)) > 0 && g !== c.weaponGrade);
              const chosen = options.includes(equipGrade[c.id] as any) ? equipGrade[c.id] : options[options.length - 1];
              const stats = heroStats(c.template, c.star, c.level, c.weaponGrade);
              return (
                <div key={c.id} className="flex flex-wrap items-center gap-2 text-xs p-2 rounded bg-card border border-border">
                  <span className={getStarColor(c.star)}>{starLabel(c.star)}</span> {c.template.name} Lv.{c.level}
                  <span className="text-muted-foreground">ATK {stats.atk} • {c.weaponGrade ? `Senjata ★${c.weaponGrade}` : 'tanpa senjata'}</span>
                  <span className="ml-auto flex gap-1">
                    {options.length > 0 && (
                      <>
                        <select value={chosen} disabled={busy} onChange={e => setEquipGrade(prev => ({ ...prev, [c.id]: Number(e.target.value) }))}
                          className="rounded border border-border bg-background px-1">
                          {options.map(g => <option key={g} value={g}>★{g}</option>)}
                        </select>
                        <button disabled={busy || c.locked} onClick={() => send({ action: 'equip-weapon', cardId: c.id, grade: chosen })}
                          className="px-2 py-1 rounded bg-primary text-primary-foreground disabled:opacity-50">Pasang</button>
                      </>
                    )}
                    {c.weaponGrade && (
                      <button disabled={busy || c.locked} onClick={() => send({ action: 'unequip-weapon', cardId: c.id })}
                        className="px-2 py-1 rounded bg-secondary text-secondary-foreground disabled:opacity-50">Lepas</button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
