'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Coins } from 'lucide-react';
import {
  CONFIRM_FODDER_STAR, MAX_FODDER_PER_SYNTHESIS, MAX_STAR_BY_START, POTION_GRADES, SAME_ELEMENT_XP_BONUS, STAR_LEVEL_CAPS,
  applyXp, canPromote, fodderXp, getStarColor, heroStats, itemName, potionId, potionRecipe, potionSuccessRate, starLabel,
  synthesisGoldCost, xpToNextLevel,
} from '@/lib/game-data';
import { SkillList } from '../../characters/_components/characters-client';

const pct = (rate: number) => `${Math.round(rate * 100)}%`;

export default function SynthesisClient() {
  const router = useRouter();
  const [cards, setCards] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [fodderIds, setFodderIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchAll = () => Promise.all([fetch('/api/game/cards').then(r => r.json()), fetch('/api/game/me').then(r => r.json())]);
  const applyData = ([cardData, meData]: any[]) => { setCards(Array.isArray(cardData) ? cardData : []); setMe(meData); };
  useEffect(() => { fetchAll().then(applyData).catch(error => console.error('synthesis.load', error)); }, []);

  const send = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/game/synthesis', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Aksi gagal.');
      setMsg(data.message);
      if (body.action === 'synthesize') setFodderIds([]);
      applyData(await fetchAll());
    } catch (error) { console.error('synthesis.action', error); setMsg(error instanceof Error ? error.message : 'Aksi gagal. Muat ulang halaman.'); }
    finally { setBusy(false); }
  };

  let teamIds: string[] = [];
  try { teamIds = JSON.parse(me?.teamSlots ?? '[]'); } catch { teamIds = []; }
  let failures: Record<string, number> = {};
  try { failures = JSON.parse(me?.craftFailures ?? '{}'); } catch { failures = {}; }
  const qty = (itemId: string) => me?.items?.find((i: any) => i.itemId === itemId)?.quantity ?? 0;

  const sorted = [...cards].sort((a, b) => b.star - a.star || b.level - a.level || a.template.name.localeCompare(b.template.name));
  const target = cards.find(c => c.id === targetId);
  const xpOf = (c: any) => fodderXp({ startStar: c.template.startStar, star: c.star, level: c.level, xp: c.xp, element: c.template.element }, target?.template.element ?? '');
  const fodderChoices = target ? sorted.filter(c => c.id !== target.id && !c.locked && !teamIds.includes(c.id)) : [];
  const chosen = cards.filter(c => fodderIds.includes(c.id));
  const gain = target ? chosen.reduce((sum, c) => sum + xpOf(c), 0) : 0;
  const preview = target && gain ? applyXp(target.star, target.level, target.xp, gain) : null;

  const synthesize = () => {
    if (!target || !preview) return;
    const rare = chosen.filter(c => c.template.startStar >= CONFIRM_FODDER_STAR);
    if (rare.length && !window.confirm(`Bahan berisi hero langka: ${rare.map(c => `${c.template.name} (${starLabel(c.template.startStar)})`).join(', ')}. Lanjutkan?`)) return;
    const lastCopies = chosen.filter(c => cards.filter(o => o.templateId === c.templateId && !fodderIds.includes(o.id)).length === 0);
    if (lastCopies.length && !window.confirm(`Ini salinan terakhir: ${lastCopies.map(c => c.template.name).join(', ')}. Hero tersebut akan hilang dari koleksi. Lanjutkan?`)) return;
    if (preview.wasted && !window.confirm(`${preview.wasted} XP akan hangus karena mencapai level maksimum. Lanjutkan?`)) return;
    send({ action: 'synthesize', targetId: target.id, fodderIds, confirmRare: rare.length > 0, acceptWaste: preview.wasted > 0 });
  };

  const renderTarget = () => {
    if (!target) return <p className="text-xs text-muted-foreground mb-4">Pilih hero target di bawah.</p>;
    const t = target.template;
    const cap = STAR_LEVEL_CAPS[target.star];
    const atCap = target.level >= cap;
    const maxStar = MAX_STAR_BY_START[t.startStar];
    const stats = heroStats(t, target.star, target.level);
    const potions = target.star < 8 ? qty(potionId(target.star)) : 0;
    return (
      <div className="rounded border border-primary bg-card p-3 mb-4 text-xs space-y-2">
        <p className="text-sm"><span className={getStarColor(target.star)}>{starLabel(target.star)}</span> <strong>{t.name}</strong> — Lv.{target.level}/{cap}</p>
        <p>XP: {atCap ? 'maksimum' : `${target.xp}/${xpToNextLevel(target.star, target.level)}`} • HP {stats.hp} • ATK {stats.atk} • {t.role} • {t.element}</p>
        <SkillList skills={t.skills ?? []} star={target.star} />
        {target.star >= maxStar ? <p className="text-muted-foreground">Sudah mencapai bintang maksimum ({starLabel(maxStar)}).</p> : (
          <button disabled={busy || !canPromote(t.startStar, target.star, target.level) || potions < 1}
            onClick={() => send({ action: 'promote', cardId: target.id })}
            className="w-full py-2 rounded bg-secondary text-secondary-foreground disabled:opacity-50">
            Naik ke {starLabel(target.star + 1)} (1 Racikan Herbal ★{target.star} • dimiliki {potions})
          </button>
        )}
        {target.star < maxStar && !atCap && <p className="text-muted-foreground">Capai Lv.{cap} untuk naik bintang. Level kembali ke 1, stat tetap.</p>}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-1">Ruang Sintesis</h1>
      <p className="text-xs text-muted-foreground mb-2">Lebur hero bahan menjadi XP, racik Racikan Herbal, lalu naikkan bintang.</p>
      <p className="flex items-center gap-1 text-xs font-mono mb-3"><Coins className="w-3 h-3" /> {me?.coins ?? 0} gold</p>
      {msg && <p className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}
      {renderTarget()}

      {target && (
        <div className="mb-6">
          <h2 className="text-sm font-bold mb-1">Hero Bahan (maks {MAX_FODDER_PER_SYNTHESIS})</h2>
          <p className="text-xs text-muted-foreground mb-2">Elemen sama dengan target +{pct(SAME_ELEMENT_XP_BONUS)} XP. Hero di tim atau terkunci tidak dapat dipakai.</p>
          <div className="space-y-1 mb-2 max-h-72 overflow-y-auto">
            {!fodderChoices.length && <p className="text-xs text-muted-foreground">Tidak ada hero yang dapat dijadikan bahan.</p>}
            {fodderChoices.map(c => (
              <label key={c.id} className="flex items-center gap-2 text-xs p-2 rounded bg-card border border-border cursor-pointer">
                <input type="checkbox" disabled={busy || (!fodderIds.includes(c.id) && fodderIds.length >= MAX_FODDER_PER_SYNTHESIS)}
                  checked={fodderIds.includes(c.id)}
                  onChange={() => setFodderIds(prev => prev.includes(c.id) ? prev.filter(id => id !== c.id) : [...prev, c.id])} />
                <span className={getStarColor(c.star)}>{starLabel(c.star)}</span> {c.template.name} Lv.{c.level} • {c.template.element}
                <span className="ml-auto font-mono">+{xpOf(c)} XP{c.template.element === target.template.element ? ' ★' : ''}</span>
              </label>
            ))}
          </div>
          {preview && (
            <p className={`text-xs mb-2 ${preview.wasted ? 'text-destructive' : 'text-muted-foreground'}`}>
              +{gain} XP → Lv.{preview.level} • biaya {synthesisGoldCost(preview.applied)} gold
              {preview.wasted ? ` • ${preview.wasted} XP akan hangus` : ''}
            </p>
          )}
          <button disabled={busy || !fodderIds.length || target.level >= STAR_LEVEL_CAPS[target.star]} onClick={synthesize}
            className="w-full py-2 rounded bg-primary text-primary-foreground text-sm disabled:opacity-50">
            Sintesis {fodderIds.length} hero
          </button>
        </div>
      )}

      <h2 className="text-sm font-bold mb-2">Pilih Hero Target</h2>
      {!cards.length && <p className="text-xs text-muted-foreground">Belum punya karakter. Buka paket di Store.</p>}
      <div className="space-y-1 mb-6 max-h-72 overflow-y-auto">
        {sorted.map(c => (
          <button key={c.id} onClick={() => { setTargetId(c.id); setFodderIds([]); }}
            className={`w-full text-left text-xs p-2 rounded border ${c.id === targetId ? 'border-primary' : 'border-border'} bg-card`}>
            <span className={getStarColor(c.star)}>{starLabel(c.star)}</span> {c.template.name} Lv.{c.level}/{STAR_LEVEL_CAPS[c.star]}
            {teamIds.includes(c.id) && <span className="text-muted-foreground"> • Tim</span>}
            {c.locked && <span className="text-destructive"> 🔒</span>}
          </button>
        ))}
      </div>

      <h2 className="text-sm font-bold mb-1">Racik Herbal</h2>
      <p className="text-xs text-muted-foreground mb-2">Gagal meracik menghanguskan bahan dan gold, tetapi menambah +5% peluang racikan yang sama berikutnya. Bahan dibeli di Merchant (sementara, sebelum dungeon dibuka).</p>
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
              <button disabled={busy || !enough} onClick={() => send({ action: 'craft', grade })}
                className="w-full py-1.5 rounded bg-primary text-primary-foreground disabled:opacity-50">Racik</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
