'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { FORGE_ORES, HERB_INGREDIENTS, POTION_GRADES, WEAPON_GRADES, itemName, potionId, weaponId } from '@/lib/game-data';

export default function BagClient() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch('/api/game/me').then(r => r.json()).then(d => setUser(d)).catch(() => {});
  }, []);

  const resources = [
    { name: 'Gold', emoji: '🪙', value: user?.coins ?? 0, desc: 'Mata uang utama. Digunakan untuk gacha, Merchant, sintesis, dan meracik herbal.' },
    { name: 'Paket Awal', emoji: '🎁', value: user?.starterPacks ?? 0, desc: 'Paket gacha gratis berisi 10 karakter. Buka di Store.' },
    { name: 'Gems', emoji: '💎', value: user?.gems ?? 0, desc: 'Mata uang premium. Sumber perolehan akan ditentukan bersama mode campaign hex.' },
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

      <h2 className="text-sm font-bold mt-6 mb-2">Bahan, Racikan & Senjata</h2>
      <div className="grid grid-cols-2 gap-2 text-xs">
        {[...HERB_INGREDIENTS.map(h => h.id), ...POTION_GRADES.map(potionId), ...FORGE_ORES.map(o => o.id), ...WEAPON_GRADES.map(weaponId)].map(id => (
          <div key={id} className="flex justify-between p-2 rounded bg-card border border-border">
            <span>{itemName(id)}</span>
            <span className="font-mono font-bold">{user?.items?.find((i: any) => i.itemId === id)?.quantity ?? 0}</span>
          </div>
        ))}
      </div>

      <div className="mt-6 p-3 rounded bg-card border border-border">
        <p className="text-xs text-muted-foreground">
          <strong>Benua:</strong> {user?.continent ?? '...'}
        </p>
      </div>
    </div>
  );
}
