import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import CampaignClient from './_components/campaign-client';

export default async function CampaignPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <CampaignClient />;
}
