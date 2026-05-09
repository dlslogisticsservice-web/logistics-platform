import { NextResponse } from 'next/server';
import { getServerSession, authOptions } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ success: false, message: 'Not authenticated' }, { status: 401 });
    }

    return NextResponse.json({ success: true, data: session.user });
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
