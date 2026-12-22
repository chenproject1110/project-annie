import { NextResponse } from 'next/server';
import { amIAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

/** Whether to show the way in to the admin's page. The page itself checks again. */
export async function GET() {
  return NextResponse.json({ admin: await amIAdmin() });
}
