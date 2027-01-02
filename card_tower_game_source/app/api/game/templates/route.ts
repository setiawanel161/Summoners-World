export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';

export async function GET() {
  // Fixed roster identities are internal component sources now. Players only receive generated cards.
  return NextResponse.json([]);
}
