import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import BagClient from './_components/bag-client';

export default async function BagPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <BagClient />;
}
