import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import CharactersClient from './_components/characters-client';

export default async function CharactersPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <CharactersClient />;
}
