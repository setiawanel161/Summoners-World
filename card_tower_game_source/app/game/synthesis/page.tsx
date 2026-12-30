import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import SynthesisClient from './_components/synthesis-client';

export default async function SynthesisPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <SynthesisClient />;
}
