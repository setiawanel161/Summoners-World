import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import DuelClient from './_components/duel-client';

export default async function DuelPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <DuelClient />;
}
