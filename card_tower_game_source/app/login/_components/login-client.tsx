'use client';
import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginClient() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await signIn('credentials', { email, password, redirect: false });
    if (result?.error) {
      setError('Email atau kata sandi salah');
      setLoading(false);
    } else {
      router.push('/game');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold font-display tracking-tight">Menara Kartu</h1>
          <p className="text-sm text-muted-foreground mt-1">Masuk ke akunmu</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="email" placeholder="Email" value={email}
            onChange={e => setEmail(e.target.value)} required
            className="w-full px-3 py-2 rounded-md bg-card border border-border text-sm"
          />
          <input
            type="password" placeholder="Kata Sandi" value={password}
            onChange={e => setPassword(e.target.value)} required
            className="w-full px-3 py-2 rounded-md bg-card border border-border text-sm"
          />
          {error && <p className="text-destructive text-xs">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {loading ? 'Masuk...' : 'Masuk'}
          </button>
        </form>
        <p className="text-center text-xs text-muted-foreground">
          Belum punya akun?{' '}
          <Link href="/signup" className="text-primary underline">Daftar</Link>
        </p>
      </div>
    </div>
  );
}
