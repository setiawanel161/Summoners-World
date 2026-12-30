import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import UpgradeClient from './_components/upgrade-client';

export default async function UpgradePage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <UpgradeClient />;
}
