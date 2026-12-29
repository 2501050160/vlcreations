import { NextRequest, NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getRequestSession(req);
  return NextResponse.json(session);
}
