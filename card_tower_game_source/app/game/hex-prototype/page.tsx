import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import HexPrototypeClient from './_components/hex-prototype-client';

export default async function HexPrototypePage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <HexPrototypeClient />;
}
