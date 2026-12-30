'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Users, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import {
  MAX_STAR_BY_START, STAR_LEVEL_CAPS, TEAM_SIZE, getStarColor, heroStats, isSkillUnlocked, starLabel, type HeroSkill,
} from '@/lib/game-data';

export function SkillList({ skills, star }: { skills: HeroSkill[]; star?: number }) {
  return (
    <ul className="space-y-1">
      {skills.map(skill => {
        const locked = star !== undefined && !isSkillUnlocked(skill, star);
        return (
          <li key={skill.name} className={locked ? 'text-muted-foreground' : ''}>
            {locked && <Lock className="inline w-3 h-3 mr-1" />}
            <strong>{skill.kind === 'active' ? 'Aktif' : 'Pasif'}: {skill.name}</strong>
            {skill.cooldown ? ` (cooldown ${skill.cooldown})` : ''} — {skill.desc}
            {star === undefined || locked ? <span className="text-muted-foreground"> [terbuka di {starLabel(skill.unlockStar)}]</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

export default function CharactersClient() {
  const router = useRouter();
  const [templates, setTemplates] = useState<any[]>([]);
  const [myCards, setMyCards] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/game/templates').then(r => r.json()).then(d => setTemplates(Array.isArray(d) ? d : [])).catch(() => {});
    fetch('/api/game/cards').then(r => r.json()).then(d => setMyCards(Array.isArray(d) ? d : [])).catch(() => {});
    fetch('/api/game/me').then(r => r.json()).then(d => {
      try { setTeamIds(JSON.parse(d?.teamSlots ?? '[]')); } catch { setTeamIds([]); }
    }).catch(() => {});
  }, []);

  const teamTemplates = new Set(myCards.filter(c => teamIds.includes(c.id)).map(c => c.templateId));
  const toggleTeam = (card: any) => {
    setTeamIds(prev => {
      if (prev.includes(card.id)) return prev.filter(id => id !== card.id);
      if (prev.length >= TEAM_SIZE || teamTemplates.has(card.templateId)) return prev;
      return [...prev, card.id];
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
  const sorted = [...templates].sort((a, b) => b.startStar - a.startStar || a.name.localeCompare(b.name));
  const sortedCards = [...myCards].sort((a, b) => b.star - a.star || b.level - a.level);

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-2">Character List</h1>
      <p className="text-xs text-muted-foreground mb-4">Bintang awal menentukan batas bintang dan skill. Ketuk karakter untuk detail.</p>

      <div className="space-y-2 mb-6">
        {sorted.map((t: any) => {
          const ownedCards = owned(t.id);
          const isExpanded = expanded === t.id;
          return (
            <div key={t.id} className="rounded border border-border bg-card p-3">
              <button onClick={() => setExpanded(isExpanded ? null : t.id)} className="w-full text-left">
                <div className="flex justify-between items-center">
                  <div>
                    <span className={`text-sm font-bold ${getStarColor(t.startStar)}`}>{starLabel(t.startStar)}</span>{' '}
                    <span className="text-sm font-medium">{t.name}</span>{' '}
                    <span className="text-xs text-muted-foreground">— {t.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono">{ownedCards.length}x</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </div>
                </div>
              </button>
              {isExpanded && (
                <div className="mt-2 text-xs space-y-1">
                  <p><strong>Role:</strong> {t.role} • <strong>Elemen:</strong> {t.element} • <strong>Benua:</strong> {t.continent}</p>
                  <p><strong>Bintang:</strong> {starLabel(t.startStar)} → maks. {starLabel(MAX_STAR_BY_START[t.startStar])}</p>
                  <p><strong>HP:</strong> {t.baseHp} • <strong>ATK:</strong> {t.baseAtk} • <strong>Gerak:</strong> {t.movement} • <strong>Jangkauan:</strong> {t.range}</p>
                  <p><strong>Serangan Dasar:</strong> {t.basicAttack}</p>
                  <SkillList skills={t.skills ?? []} />
                  <p className="text-muted-foreground italic">{t.story}</p>
                  {ownedCards.length > 0 && (
                    <div className="mt-2">
                      <p className="font-medium">Dimiliki:</p>
                      {ownedCards.map((c: any) => {
                        const stats = heroStats(t, c.star, c.level, c.weaponGrade);
                        return (
                          <div key={c.id} className="flex items-center gap-2 p-1 rounded bg-background/50 font-mono">
                            <span className={getStarColor(c.star)}>{starLabel(c.star)}</span>
                            Lv.{c.level}/{STAR_LEVEL_CAPS[c.star]} • HP {stats.hp} • ATK {stats.atk}{c.weaponGrade ? ` • Senjata ★${c.weaponGrade}` : ''}
                            {c.locked && <span className="text-destructive">🔒</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="border-t border-border pt-4">
        <h2 className="text-sm font-bold mb-2 flex items-center gap-1"><Users className="w-4 h-4" /> Atur Tim (maks {TEAM_SIZE}, karakter unik)</h2>
        {msg && <p className="text-xs mb-2 p-2 rounded bg-card border border-border">{msg}</p>}
        {!myCards.length && <p className="text-xs text-muted-foreground mb-2">Belum punya karakter. Buka paket di Store.</p>}
        <div className="space-y-1 mb-3">
          {sortedCards.map((c: any) => {
            const selected = teamIds.includes(c.id);
            const blocked = !selected && (teamIds.length >= TEAM_SIZE || teamTemplates.has(c.templateId));
            return (
              <label key={c.id} className="flex items-center gap-2 text-xs p-2 rounded bg-card border border-border cursor-pointer">
                <input type="checkbox" disabled={saving || c.locked || blocked} checked={selected}
                  onChange={() => toggleTeam(c)} className="rounded" />
                <span className={getStarColor(c.star)}>{starLabel(c.star)}</span>
                {c.template?.name} Lv.{c.level} • {c.template?.role} • {c.template?.element}
                {c.locked && <span className="text-destructive">🔒</span>}
              </label>
            );
          })}
        </div>
        <button onClick={saveTeam} disabled={saving || teamIds.length === 0}
          className="w-full py-2 rounded bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
          {saving ? 'Menyimpan...' : `Simpan Tim (${teamIds.length}/${TEAM_SIZE})`}
        </button>
      </div>
    </div>
  );
}
