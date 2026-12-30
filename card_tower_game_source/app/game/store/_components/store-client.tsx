'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Sparkles, ShoppingBag, Lock } from 'lucide-react';
import { GACHA_COST, PACK_COST, PACK_SIZE, STAR_GACHA_RATES, getStarColor, starLabel } from '@/lib/game-data';

export default function StoreClient() {
  const router = useRouter();
  const [tab, setTab] = useState<'gacha' | 'merchant' | 'trade'>('gacha');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);
  const [merchantItems, setMerchantItems] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [templates, setTemplates] = useState<any[]>([]);
  const [starterPacks, setStarterPacks] = useState(0);

  const loadMe = () => fetch('/api/game/me').then(r => r.json()).then(d => setStarterPacks(d?.starterPacks ?? 0)).catch(() => {});

  useEffect(() => {
    loadMe();
    fetch('/api/game/merchant').then(r => r.json()).then(d => setMerchantItems(d ?? [])).catch(() => {});
    fetch('/api/game/templates').then(r => r.json()).then(d => setTemplates(d ?? [])).catch(() => {});
  }, []);

  const doGacha = async (type: string) => {
    setLoading(true); setResults(null); setMsg('');
    try {
      const res = await fetch('/api/game/gacha', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (data?.error) setMsg(data.error);
      else setResults(data?.results ?? []);
      await loadMe();
    } catch (error) { console.error('gacha', error); setMsg('Gacha gagal. Muat ulang halaman.'); }
    finally { setLoading(false); }
  };

  const buyMerchant = async (itemId: string, quantity = 1) => {
    setMsg('');
    const res = await fetch('/api/game/merchant', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, quantity }),
    });
    const data = await res.json();
    setMsg(data?.error ?? `Berhasil membeli ${data?.item ?? ''}!`);
  };

  const tabs = [
    { key: 'gacha', label: 'Gacha', icon: Sparkles },
    { key: 'merchant', label: 'Merchant', icon: ShoppingBag },
    { key: 'trade', label: 'Trade/Lelang', icon: Lock },
  ] as const;

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-4">Store</h1>

      <div className="flex gap-2 mb-4">
        {tabs.map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setMsg(''); setResults(null); }}
            className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium border ${
              tab === t.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border'
            }`}>
            <t.icon className="w-3 h-3" /> {t.label}
          </button>
        ))}
      </div>

      {msg && <p className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}

      {tab === 'gacha' && (
        <div className="space-y-4">
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Peluang bintang awal: {STAR_GACHA_RATES.map(r => `${starLabel(r.star)} ${r.label}`).join(' • ')}</p>
            <div className="mt-2">
              <p className="font-medium text-foreground">Sisa Kuota Global (kartu terbatas):</p>
              {templates.filter((t: any) => (t?.globalQuota ?? -1) > 0).map((t: any) => (
                <p key={t.id}>{t.name} [{starLabel(t.startStar)}]: {Math.max(0, (t?.globalQuota ?? 0) - (t?.mintedCount ?? 0))}/{t.globalQuota}</p>
              ))}
            </div>
          </div>
          {starterPacks > 0 && (
            <button onClick={() => doGacha('starter')} disabled={loading}
              className="w-full py-2 rounded bg-secondary text-secondary-foreground text-sm font-medium disabled:opacity-50">
              Buka Paket Awal Gratis ({PACK_SIZE} karakter • {starterPacks} tersisa)
            </button>
          )}
          <div className="flex gap-2">
            <button onClick={() => doGacha('single')} disabled={loading}
              className="flex-1 py-2 rounded bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              Gacha 1 ({GACHA_COST} 🪙)
            </button>
            <button onClick={() => doGacha('pack')} disabled={loading}
              className="flex-1 py-2 rounded bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              Paket {PACK_SIZE} ({PACK_COST} 🪙)
            </button>
          </div>
          {results && (
            <div className="space-y-1">
              <p className="text-xs font-medium">Hasil:</p>
              {results.map((r: any, i: number) => (
                <div key={i} className="text-xs p-2 rounded bg-card border border-border">
                  <span className={`font-bold ${getStarColor(r?.startStar ?? 1)}`}>{starLabel(r?.startStar ?? 1)}</span>{' '}
                  {r?.name ?? 'Karakter'}
                  {r?.serial ? ` #${r.serial}` : ''}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'merchant' && (
        <div className="space-y-2">
          {merchantItems.map((item: any) => (
            <div key={item.id} className="flex items-center justify-between p-3 rounded bg-card border border-border">
              <div>
                <p className="text-sm font-medium">{item?.name}</p>
                <p className="text-xs text-muted-foreground">{item?.desc}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => buyMerchant(item.id)}
                  className="px-3 py-1 rounded bg-primary text-primary-foreground text-xs">
                  {item?.price} 🪙
                </button>
                {item?.kind === 'item' && (
                  <button onClick={() => buyMerchant(item.id, 5)}
                    className="px-3 py-1 rounded bg-secondary text-secondary-foreground text-xs">
                    ×5
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'trade' && (
        <div className="p-6 rounded bg-card border border-border text-center space-y-2">
          <Lock className="w-8 h-8 mx-auto text-muted-foreground" />
          <p className="text-sm font-medium">Trade & Lelang Terkunci</p>
          <p className="text-xs text-muted-foreground">
            Fitur ini memerlukan sistem verifikasi identitas per negara yang belum tersedia.
            Akan dibuka di pembaruan mendatang.
          </p>
        </div>
      )}
    </div>
  );
}
