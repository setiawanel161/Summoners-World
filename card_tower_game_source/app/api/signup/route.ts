export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { CONTINENTS } from '@/lib/game-data';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, continent } = body ?? {};
    if (!email || !password) {
      return NextResponse.json({ error: 'Email dan kata sandi wajib diisi' }, { status: 400 });
    }
    if (!continent || !CONTINENTS.includes(continent)) {
      return NextResponse.json({ error: 'Pilih benua yang valid' }, { status: 400 });
    }
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email sudah terdaftar' }, { status: 409 });
    }
    const hashed = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashed,
        continent,
        name: email.split('@')[0],
        coins: 500,
        gems: 10,
        dust: 100,
        campaignFloor: 1,
        teamSlots: '[]',
        role: 'player',
      },
    });

    // Give starter cards: 4 R-tier cards
    const starterTemplates = ['rok', 'drak', 'shin', 'vesta'];
    for (const tid of starterTemplates) {
      await prisma.ownedCard.create({
        data: {
          templateId: tid,
          ownerId: user.id,
        },
      });
    }

    // Set initial team
    const cards = await prisma.ownedCard.findMany({ where: { ownerId: user.id } });
    const teamIds = cards.map((c: any) => c.id);
    await prisma.user.update({
      where: { id: user.id },
      data: { teamSlots: JSON.stringify(teamIds) },
    });

    return NextResponse.json({ success: true, userId: user.id });
  } catch (err: any) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Terjadi kesalahan saat mendaftar' }, { status: 500 });
  }
}
