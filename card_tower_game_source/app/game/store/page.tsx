import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import StoreClient from './_components/store-client';

export default async function StorePage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <StoreClient />;
}
