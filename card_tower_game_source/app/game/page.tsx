import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import GameMenu from './_components/game-menu';

export default async function GamePage() {
  const session = await auth();
  if (!session?.user) redirect('/login');
  return <GameMenu />;
}
