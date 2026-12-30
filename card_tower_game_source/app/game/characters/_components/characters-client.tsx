'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Users, ChevronDown, ChevronUp } from 'lucide-react';
import { getTierColor, getTierBg } from '@/lib/game-data';

export default function CharactersClient() {
  const router = useRouter();
  const [templates, setTemplates] = useState<any[]>([]);
  const [myCards, setMyCards] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/game/templates').then(r => r.json()).then(d => setTemplates(d ?? [])).catch(() => {});
    fetch('/api/game/cards').then(r => r.json()).then(d => setMyCards(d ?? [])).catch(() => {});
    fetch('/api/game/me').then(r => r.json()).then(d => {
      try { setTeamIds(JSON.parse(d?.teamSlots ?? '[]')); } catch { setTeamIds([]); }
    }).catch(() => {});
  }, []);

  const toggleTeam = (cardId: string) => {
    setTeamIds(prev => {
      if (prev.includes(cardId)) return prev.filter(id => id !== cardId);
      if (prev.length >= 4) return prev;
      return [...prev, cardId];
    });
  };

  const saveTeam = async () => {
    setSaving(true); setMsg('');
    try {
      const res = await fetch('/api/game/team', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardIds: teamIds }), signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Tim gagal disimpan.');
      setMsg('Tim disimpan!');
    } catch (error) { console.error('team.save', error); setMsg(error instanceof Error ? error.message : 'Tim gagal disimpan. Muat ulang halaman.'); }
    finally { setSaving(false); }
  };

  const owned = (tplId: string) => myCards.filter((c: any) => c?.templateId === tplId);

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-2">Character List</h1>
      <p className="text-xs text-muted-foreground mb-4">Ketuk karakter untuk detail. Kelola tim di bawah.</p>

      {/* Templates */}
      <div className="space-y-2 mb-6">
        {templates.map((t: any) => {
          const ownedCards = owned(t?.id);
          const isExpanded = expanded === t?.id;
          return (
            <div key={t?.id} className={`rounded border p-3 ${getTierBg(t?.tier)}`}>
              <button onClick={() => setExpanded(isExpanded ? null : t?.id)} className="w-full text-left">
                <div className="flex justify-between items-center">
                  <div>
                    <span className={`text-sm font-bold ${getTierColor(t?.tier)}`}>[{t?.tier}]</span>{' '}
                    <span className="text-sm font-medium">{t?.name}</span>{' '}
                    <span className="text-xs text-muted-foreground">— {t?.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono">{ownedCards.length}x</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </div>
                </div>
              </button>
              {isExpanded && (
                <div className="mt-2 text-xs space-y-1">
                  <p><strong>Peran:</strong> {t?.role} • <strong>Benua:</strong> {t?.continent}</p>
                  <p><strong>HP:</strong> {t?.baseHp} • <strong>ATK:</strong> {t?.baseAtk} • <strong>SPD:</strong> {t?.baseSpd}</p>
                  <p><strong>Serangan Dasar:</strong> {t?.basicAttack}</p>
                  <p><strong>Skill:</strong> {t?.skillName} ({t?.skillCost} energi) — {t?.skillDesc}</p>
                  <p><strong>Pasif:</strong> {t?.passiveName} — {t?.passiveDesc}</p>
                  <p className="text-muted-foreground italic">{t?.story}</p>
                  {(t?.globalQuota ?? -1) > 0 && (
                    <p className="text-yellow-500">Kuota: {t?.mintedCount ?? 0}/{t?.globalQuota} tercetak</p>
                  )}
                  {ownedCards.length > 0 && (
                    <div className="mt-2">
                      <p className="font-medium">Kartu dimiliki:</p>
                      {ownedCards.map((c: any) => (
                        <div key={c?.id} className="flex items-center gap-2 p-1 rounded bg-background/50">
                          <span className="font-mono text-xs">
                            Lv.{c?.level ?? 1}{c?.serialNumber ? ` #${c.serialNumber}/${t?.globalQuota}` : ''}
                          </span>
                          <span className="text-xs">HP+{c?.bonusHp ?? 0} ATK+{c?.bonusAtk ?? 0} SPD+{c?.bonusSpd ?? 0}</span>
                          {c?.locked && <span className="text-xs text-destructive">🔒</span>}
                          {/* Owner history */}
                          {(c?.ownerHistory ?? []).length > 0 && (
                            <span className="text-xs text-muted-foreground">({(c?.ownerHistory ?? []).length} riwayat)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Team management */}
      <div className="border-t border-border pt-4">
        <h2 className="text-sm font-bold mb-2 flex items-center gap-1"><Users className="w-4 h-4" /> Atur Tim (maks 4)</h2>
        {msg && <p className="text-xs mb-2 p-2 rounded bg-card border border-border">{msg}</p>}
        <div className="space-y-1 mb-3">
          {myCards.map((c: any) => (
            <label key={c?.id} className="flex items-center gap-2 text-xs p-2 rounded bg-card border border-border cursor-pointer">
              <input type="checkbox" disabled={saving || c.locked} checked={teamIds.includes(c?.id)}
                onChange={() => toggleTeam(c?.id)}
                className="rounded" />
              <span className={getTierColor(c?.template?.tier ?? 'R')}>[{c?.template?.tier}]</span>
              {c?.template?.name} Lv.{c?.level ?? 1}
              {c?.locked && <span className="text-destructive">🔒</span>}
            </label>
          ))}
        </div>
        <button onClick={saveTeam} disabled={saving || teamIds.length === 0}
          className="w-full py-2 rounded bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
          {saving ? 'Menyimpan...' : `Simpan Tim (${teamIds.length}/4)`}
        </button>
      </div>
    </div>
  );
}
