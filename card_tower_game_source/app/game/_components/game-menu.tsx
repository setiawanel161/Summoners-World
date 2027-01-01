'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { Store, BookOpen, Backpack, FlaskConical, Hammer, Hexagon, Map, LogOut } from 'lucide-react';

export default function GameMenu() {
  const { data: session } = useSession();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    fetch('/api/game/me').then(r => r.json()).then(d => setUser(d)).catch(() => {});
  }, []);

  const menus = [
    { label: 'Pertarungan Hex', icon: Hexagon, href: '/game/hex-prototype', desc: 'Bertarung dengan hero Anda' },
    { label: 'Campaign Hex', icon: Map, href: '/game/campaign', desc: 'Daki Menara Hex' },
    { label: 'Store', icon: Store, href: '/game/store', desc: 'Gacha & Merchant' },
    { label: 'Character List', icon: BookOpen, href: '/game/characters', desc: 'Info karakter & tim' },
    { label: 'Bag', icon: Backpack, href: '/game/bag', desc: 'Resource' },
    { label: 'Ruang Sintesis', icon: FlaskConical, href: '/game/synthesis', desc: 'XP & naik bintang' },
    { label: 'Workshop', icon: Hammer, href: '/game/workshop', desc: 'Racik item & tempa senjata' },
  ];

  return (
    <div className="min-h-screen bg-background p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold font-display tracking-tight">Menara Hex</h1>
          <p className="text-xs text-muted-foreground">
            {user?.name ?? '...'} • {user?.continent ?? '...'}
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
