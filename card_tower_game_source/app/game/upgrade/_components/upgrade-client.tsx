'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Coins, Sparkles } from 'lucide-react';
import {
  DISSOLVE_DUST, MAX_STAR_BY_START, STAR_LEVEL_CAPS, canPromote, getStarColor, heroStats, levelUpCost, promotionCost, starLabel,
} from '@/lib/game-data';
import { SkillList } from '../../characters/_components/characters-client';

export default function UpgradeClient() {
  const router = useRouter();
  const [cards, setCards] = useState<any[]>([]);
  const [me, setMe] = useState<any>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dissolveIds, setDissolveIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = async () => {
    const [cardsRes, meRes] = await Promise.all([fetch('/api/game/cards'), fetch('/api/game/me')]);
    const cardData = await cardsRes.json();
    setCards(Array.isArray(cardData) ? cardData : []);
    setMe(await meRes.json());
  };
  useEffect(() => {
    Promise.all([fetch('/api/game/cards').then(r => r.json()), fetch('/api/game/me').then(r => r.json())])
      .then(([cardData, meData]) => { setCards(Array.isArray(cardData) ? cardData : []); setMe(meData); })
      .catch(error => console.error('upgrade.load', error));
  }, []);

  const send = async (body: Record<string, unknown>) => {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/game/upgrade', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Aksi gagal.');
      setMsg(data.message);
      setDissolveIds([]);
      await load();
    } catch (error) { console.error('upgrade.action', error); setMsg(error instanceof Error ? error.message : 'Aksi gagal. Muat ulang halaman.'); }
    finally { setBusy(false); }
  };

  let teamIds: string[] = [];
  try { teamIds = JSON.parse(me?.teamSlots ?? '[]'); } catch { teamIds = []; }
  const sorted = [...cards].sort((a, b) => b.star - a.star || b.level - a.level || a.template.name.localeCompare(b.template.name));
  const selected = cards.find(c => c.id === selectedId);
  const copies = (templateId: string) => cards.filter(c => c.templateId === templateId).length;
  const dissolvable = sorted.filter(c => !c.locked && !teamIds.includes(c.id) && copies(c.templateId) > 1);
  const dissolveDust = cards.filter(c => dissolveIds.includes(c.id)).reduce((sum, c) => sum + DISSOLVE_DUST[c.template.startStar], 0);

  const renderSelected = () => {
    if (!selected) return null;
    const t = selected.template;
    const cap = STAR_LEVEL_CAPS[selected.star];
    const maxStar = MAX_STAR_BY_START[t.startStar];
    const stats = heroStats(t, selected.star, selected.level);
    const atCap = selected.level >= cap;
    const promotable = canPromote(t.startStar, selected.star, selected.level);
    return (
      <div className="rounded border border-primary bg-card p-3 mb-4 text-xs space-y-2">
        <p className="text-sm"><span className={getStarColor(selected.star)}>{starLabel(selected.star)}</span> <strong>{t.name}</strong> — Lv.{selected.level}/{cap}</p>
        <p>HP {stats.hp} • ATK {stats.atk} • {t.role} • {t.element} • Batas: {starLabel(maxStar)}</p>
        <SkillList skills={t.skills ?? []} star={selected.star} />
        <div className="flex gap-2">
          <button disabled={busy || atCap || selected.locked} onClick={() => send({ action: 'level', cardId: selected.id })}
            className="flex-1 py-2 rounded bg-primary text-primary-foreground disabled:opacity-50">
            {atCap ? 'Level maksimum' : `Naik Level (${levelUpCost(selected.star, selected.level)} gold)`}
          </button>
          <button disabled={busy || !promotable || selected.locked} onClick={() => send({ action: 'promote', cardId: selected.id })}
            className="flex-1 py-2 rounded bg-secondary text-secondary-foreground disabled:opacity-50">
            {selected.star >= maxStar ? 'Bintang maksimum' : `Naik ke ${starLabel(selected.star + 1)} (${promotionCost(selected.star)} Dust)`}
          </button>
        </div>
        {!promotable && selected.star < maxStar && <p className="text-muted-foreground">Capai Lv.{cap} untuk naik bintang. Level kembali ke 1, stat tetap.</p>}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-1">Ruang Peningkatan</h1>
      <p className="text-xs text-muted-foreground mb-2">Naikkan level dengan gold, naikkan bintang dengan Dust, dan lebur duplikat menjadi Dust.</p>
      <div className="flex gap-4 text-xs font-mono mb-3">
        <span className="flex items-center gap-1"><Coins className="w-3 h-3" /> {me?.coins ?? 0} gold</span>
        <span className="flex items-center gap-1"><Sparkles className="w-3 h-3" /> {me?.dust ?? 0} Dust</span>
      </div>
      {msg && <p className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}
      {renderSelected()}

      <h2 className="text-sm font-bold mb-2">Pilih Karakter</h2>
      {!cards.length && <p className="text-xs text-muted-foreground">Belum punya karakter. Buka paket di Store.</p>}
      <div className="space-y-1 mb-6">
        {sorted.map(c => (
          <button key={c.id} onClick={() => setSelectedId(c.id)}
            className={`w-full text-left text-xs p-2 rounded border ${c.id === selectedId ? 'border-primary' : 'border-border'} bg-card`}>
            <span className={getStarColor(c.star)}>{starLabel(c.star)}</span> {c.template.name} Lv.{c.level}/{STAR_LEVEL_CAPS[c.star]}
            {teamIds.includes(c.id) && <span className="text-muted-foreground"> • Tim</span>}
            {c.locked && <span className="text-destructive"> 🔒</span>}
          </button>
        ))}
      </div>

      <h2 className="text-sm font-bold mb-2">Lebur Duplikat</h2>
      <p className="text-xs text-muted-foreground mb-2">Satu salinan tiap karakter selalu disisakan. Karakter di tim tidak dapat dilebur.</p>
      <div className="space-y-1 mb-3">
        {!dissolvable.length && <p className="text-xs text-muted-foreground">Tidak ada duplikat yang dapat dilebur.</p>}
        {dissolvable.map(c => (
          <label key={c.id} className="flex items-center gap-2 text-xs p-2 rounded bg-card border border-border cursor-pointer">
            <input type="checkbox" disabled={busy} checked={dissolveIds.includes(c.id)}
              onChange={() => setDissolveIds(prev => prev.includes(c.id) ? prev.filter(id => id !== c.id) : [...prev, c.id])} />
            <span className={getStarColor(c.star)}>{starLabel(c.star)}</span> {c.template.name} Lv.{c.level} → {DISSOLVE_DUST[c.template.startStar]} Dust
          </label>
        ))}
      </div>
      <button disabled={busy || !dissolveIds.length} onClick={() => send({ action: 'dissolve', cardIds: dissolveIds })}
        className="w-full py-2 rounded bg-destructive text-destructive-foreground text-sm disabled:opacity-50">
        Lebur {dissolveIds.length} karakter (+{dissolveDust} Dust)
      </button>
    </div>
  );
}
