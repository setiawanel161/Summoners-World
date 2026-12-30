import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import WorkshopClient from './_components/workshop-client';

export default async function WorkshopPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <WorkshopClient />;
}
