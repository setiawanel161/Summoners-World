'use client';
import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CONTINENTS } from '@/lib/game-data';

export default function SignupClient() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [continent, setContinent] = useState('Asia');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, continent }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? 'Gagal mendaftar'); setLoading(false); return; }
      // Auto login
      const result = await signIn('credentials', { email, password, redirect: false });
      if (result?.error) { setError('Akun dibuat tapi gagal masuk, coba login manual'); setLoading(false); return; }
      router.push('/game');
    } catch {
      setError('Terjadi kesalahan');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold font-display tracking-tight">Menara Kartu</h1>
          <p className="text-sm text-muted-foreground mt-1">Buat akun baru</p>
        </div>
        <form onSubmit={handleSignup} className="space-y-4">
          <input type="email" placeholder="Email" value={email}
            onChange={e => setEmail(e.target.value)} required
            className="w-full px-3 py-2 rounded-md bg-card border border-border text-sm" />
          <input type="password" placeholder="Kata Sandi (min 6 karakter)" value={password}
            onChange={e => setPassword(e.target.value)} required minLength={6}
            className="w-full px-3 py-2 rounded-md bg-card border border-border text-sm" />
          <div>
            <label className="text-xs text-muted-foreground">Server Benua</label>
            <select value={continent} onChange={e => setContinent(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-card border border-border text-sm mt-1">
              {CONTINENTS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {error && <p className="text-destructive text-xs">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {loading ? 'Mendaftar...' : 'Daftar'}
          </button>
        </form>
        <p className="text-center text-xs text-muted-foreground">
          Sudah punya akun?{' '}
          <Link href="/login" className="text-primary underline">Masuk</Link>
        </p>
      </div>
    </div>
  );
}
