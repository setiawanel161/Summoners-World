import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { CAMPAIGN_STAGES, isStageUnlocked, parseCampaignSave } from '@/lib/hex-campaign';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { campaignFloor: true, campaignBattle: true },
  });
  if (!user) return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });

  const progress = parseCampaignSave(user.campaignBattle);
  return NextResponse.json({
    campaignFloor: user.campaignFloor,
    stages: CAMPAIGN_STAGES.map(stage => ({
      ...stage,
      unlocked: isStageUnlocked(stage, progress),
      progress: progress.clears[stage.id] ?? null,
    })),
  });
}
