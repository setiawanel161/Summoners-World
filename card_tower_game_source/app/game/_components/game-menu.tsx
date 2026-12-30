'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { Sword, Store, Users, BookOpen, Backpack, FlaskConical, Hexagon, LogOut } from 'lucide-react';

export default function GameMenu() {
  const { data: session } = useSession();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch('/api/game/me').then(r => r.json()).then(d => setUser(d)).catch(() => {});
  }, []);

  const menus = [
    { label: 'Campaign', icon: Sword, href: '/game/campaign', desc: 'Mendaki menara' },
    { label: 'Prototipe Hex', icon: Hexagon, href: '/game/hex-prototype', desc: 'Uji taktik turn-based' },
    { label: 'Store', icon: Store, href: '/game/store', desc: 'Gacha & Merchant' },
    { label: 'Duel', icon: Users, href: '/game/duel', desc: 'Lawan pemain lain' },
    { label: 'Character List', icon: BookOpen, href: '/game/characters', desc: 'Info karakter' },
    { label: 'Bag', icon: Backpack, href: '/game/bag', desc: 'Resource' },
    { label: 'Ruang Sintesis', icon: FlaskConical, href: '/game/synthesis', desc: 'Tingkatkan kartu' },
  ];

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold font-display tracking-tight">Menara Kartu</h1>
          <p className="text-xs text-muted-foreground">
            {user?.name ?? '...'} • {user?.continent ?? '...'} • Lantai {user?.campaignFloor ?? 1}
          </p>
        </div>
        <button onClick={() => signOut({ redirectTo: '/login' })}
          className="p-2 rounded-md bg-card border border-border hover:bg-accent" title="Keluar">
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Resource bar */}
      <div className="flex gap-3 mb-6 text-xs font-mono">
        <span className="bg-card px-2 py-1 rounded border border-border">🪙 {user?.coins ?? 0}</span>
        <span className="bg-card px-2 py-1 rounded border border-border">💎 {user?.gems ?? 0}</span>
        <span className="bg-card px-2 py-1 rounded border border-border">✨ {user?.dust ?? 0}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {menus.map(m => (
          <button key={m.label} onClick={() => router.push(m.href)}
            className="flex flex-col items-center gap-2 p-4 rounded-lg bg-card border border-border hover:border-primary transition-colors">
            <m.icon className="w-6 h-6 text-primary" />
            <span className="text-sm font-medium">{m.label}</span>
            <span className="text-xs text-muted-foreground">{m.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
