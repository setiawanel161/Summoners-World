'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { getTierColor } from '@/lib/game-data';

export default function SynthesisClient() {
  const router = useRouter();
  const [cards, setCards] = useState<any[]>([]);
  const [mainCardId, setMainCardId] = useState<string | null>(null);
  const [sacrificeIds, setSacrificeIds] = useState<string[]>([]);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmMode, setConfirmMode] = useState(false);
  const busy = useRef(false);

  const loadData = async () => {
    const [cardResponse, userResponse] = await Promise.all([fetch('/api/game/cards'), fetch('/api/game/me')]);
    if (!cardResponse.ok || !userResponse.ok) throw new Error('Daftar kartu gagal dimuat. Muat ulang halaman.');
    const [cardData, userData] = await Promise.all([cardResponse.json(), userResponse.json()]);
    setCards(cardData);
    setTeamIds(JSON.parse(userData.teamSlots ?? '[]'));
  };

  useEffect(() => { loadData().catch(error => { console.error(error); setMsg(error.message); }); }, []);

  const availableAsMain = cards.filter((c: any) => c?.ownerId && !c?.locked);
  const availableAsSacrifice = cards.filter((c: any) =>
    c?.ownerId && c?.id !== mainCardId && !c?.locked && !teamIds.includes(c?.id)
  );

  const toggleSacrifice = (cardId: string) => {
    setConfirmMode(false);
    setSacrificeIds(prev => prev.includes(cardId) ? prev.filter(id => id !== cardId) : [...prev, cardId]);
  };

  const limitedSacrifices = sacrificeIds.filter(id => {
    const c = cards.find((x: any) => x?.id === id);
    return (c?.template?.globalQuota ?? -1) > 0;
  });

  const preview = () => {
    let hp = 0, atk = 0, spd = 0;
    for (const sid of sacrificeIds) {
      const c = cards.find((x: any) => x?.id === sid);
      const tierBonus = c?.template?.tier === 'SSR' ? 3 : c?.template?.tier === 'SR' ? 2 : 1;
      hp += 10 * tierBonus * (c?.level ?? 1);
      atk += 3 * tierBonus * (c?.level ?? 1);
      spd += 1 * tierBonus * (c?.level ?? 1);
    }
    return { hp, atk, spd, levels: sacrificeIds.length };
  };

  const doSynthesis = async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true); setMsg('');
    try {
      const res = await fetch('/api/game/synthesis', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mainCardId, sacrificeCardIds: sacrificeIds }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error ?? 'Respons sintesis tidak valid. Muat ulang daftar kartu untuk memeriksa hasil.');
      setMsg(`Sintesis berhasil! ${data.name}: Level ${data.previousLevel} → ${data.newLevel}. HP +${data.hpGain}, ATK +${data.atkGain}, SPD +${data.spdGain}.${data.destroyedLimited > 0 ? ` ${data.destroyedLimited} kartu terbatas hilang selamanya.` : ''}`);
      setSacrificeIds([]); setMainCardId(null); setConfirmMode(false);
      try { await loadData(); } catch (error) {
        console.error(error);
        setMsg(prev => `${prev} Daftar kartu belum diperbarui; muat ulang halaman.`);
      }
    } catch (error) {
      console.error('synthesis.request', error);
      setMsg(error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'Koneksi terputus atau waktu tunggu habis. Muat ulang halaman untuk memeriksa hasil sebelum mengulang sintesis.');
      setConfirmMode(false);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const p = preview();

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-2">Ruang Sintesis</h1>
      <p className="text-xs text-muted-foreground mb-4">Korbankan kartu untuk menaikkan level dan stat kartu utama. Kartu korban hilang permanen.</p>

      {msg && <p role="status" className="text-xs mb-3 p-2 rounded bg-card border border-border">{msg}</p>}

      {/* Select main card */}
      <div className="mb-4">
        <p className="text-xs font-medium mb-1">Kartu Utama (yang ditingkatkan):</p>
        <select disabled={loading} value={mainCardId ?? ''} onChange={e => { setMainCardId(e.target.value || null); setSacrificeIds([]); setConfirmMode(false); }}
          className="w-full px-3 py-2 rounded bg-card border border-border text-sm">
          <option value="">Pilih kartu...</option>
          {availableAsMain.map((c: any) => (
            <option key={c?.id} value={c?.id}>
              [{c?.template?.tier}] {c?.template?.name} Lv.{c?.level ?? 1}
              {c?.serialNumber ? ` #${c.serialNumber}` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Select sacrifices */}
      {mainCardId && (
        <div className="mb-4">
          <p className="text-xs font-medium mb-1">Kartu Korban (centang untuk memilih):</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {availableAsSacrifice.map((c: any) => (
              <label key={c?.id} className="flex items-center gap-2 text-xs p-2 rounded bg-card border border-border cursor-pointer">
                <input type="checkbox" disabled={loading} checked={sacrificeIds.includes(c?.id)}
                  onChange={() => toggleSacrifice(c?.id)} className="rounded" />
                <span className={getTierColor(c?.template?.tier ?? 'R')}>[{c?.template?.tier}]</span>
                {c?.template?.name} Lv.{c?.level ?? 1}
                {c?.serialNumber ? ` #${c.serialNumber}` : ''}
                {(c?.template?.globalQuota ?? -1) > 0 && <span className="text-yellow-500 text-xs">⚠ Terbatas</span>}
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Preview */}
      {mainCardId && sacrificeIds.length > 0 && (
        <div className="p-3 rounded bg-card border border-border mb-4 text-xs">
          <p className="font-medium mb-1">Pratinjau Kenaikan:</p>
          <p>Level +{p.levels} • HP +{p.hp} • ATK +{p.atk} • SPD +{p.spd}</p>
          {limitedSacrifices.length > 0 && (
            <div className="mt-2 p-2 rounded bg-destructive/10 border border-destructive/30 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-destructive">
                PERINGATAN: {limitedSacrifices.length} kartu terbatas akan hilang SELAMANYA dan tidak akan dicetak ulang!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Confirm */}
      {mainCardId && sacrificeIds.length > 0 && !confirmMode && (
        <button onClick={() => setConfirmMode(true)}
          className="w-full py-2 rounded bg-destructive text-destructive-foreground text-sm font-medium">
          Sintesis ({sacrificeIds.length} korban)
        </button>
      )}
      {confirmMode && (
        <div className="space-y-2">
          <p className="text-xs text-destructive font-bold text-center">Yakin? Kartu korban akan HILANG PERMANEN!</p>
          <div className="flex gap-2">
            <button disabled={loading} onClick={() => setConfirmMode(false)}
              className="flex-1 py-2 rounded bg-secondary text-secondary-foreground text-sm">Batal</button>
            <button onClick={doSynthesis} disabled={loading}
              className="flex-1 py-2 rounded bg-destructive text-destructive-foreground text-sm font-bold disabled:opacity-50">
              {loading ? 'Memproses...' : 'YA, KORBANKAN'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
