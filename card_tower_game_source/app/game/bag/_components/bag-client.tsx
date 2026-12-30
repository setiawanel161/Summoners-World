'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function BagClient() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch('/api/game/me').then(r => r.json()).then(d => setUser(d)).catch(() => {});
  }, []);

  const resources = [
    { name: 'Koin', emoji: '🪙', value: user?.coins ?? 0, desc: 'Mata uang utama. Digunakan untuk gacha, membeli resource, dan taruhan duel.' },
    { name: 'Gems', emoji: '💎', value: user?.gems ?? 0, desc: 'Mata uang premium. Didapat dari bos campaign.' },
    { name: 'Dust', emoji: '✨', value: user?.dust ?? 0, desc: 'Material sintesis. Digunakan untuk meningkatkan kartu.' },
  ];

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <button onClick={() => router.push('/game')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>
      <h1 className="text-lg font-bold font-display mb-4">Bag — Resource</h1>

      <div className="space-y-3">
        {resources.map(r => (
          <div key={r.name} className="p-4 rounded bg-card border border-border">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">{r.emoji}</span>
              <span className="text-sm font-bold">{r.name}</span>
              <span className="ml-auto text-lg font-mono font-bold">{r.value}</span>
            </div>
            <p className="text-xs text-muted-foreground">{r.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 p-3 rounded bg-card border border-border">
        <p className="text-xs text-muted-foreground">
          <strong>Lantai Campaign:</strong> {user?.campaignFloor ?? 1}<br />
          <strong>Benua:</strong> {user?.continent ?? '...'}
        </p>
      </div>
    </div>
  );
}
