import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/** Supabase's client keeps retrying a dead server; nobody should wait that long to hear a save failed. */
const PATIENCE = 3000;

/**
 * Refreshes the sign-in cookie and guards the APIs that write to an account.
 * Pages never come through here: they're open to everyone, and asking the account
 * server first added up to a second to every page change. The browser keeps its
 * own sign-in fresh.
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const deny = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const signedIn = request.cookies.getAll().some((c) => c.name.startsWith('sb-'));
  if (!url || !key || !signedIn) return deny();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let late: ReturnType<typeof setTimeout> | undefined;
  const user = await Promise.race([
    supabase.auth.getUser().then(
      ({ data, error }) => (error?.name === 'AuthRetryableFetchError' ? 'unreachable' : data.user),
      () => 'unreachable' as const,
    ),
    new Promise<'unreachable'>((resolve) => {
      late = setTimeout(() => resolve('unreachable'), PATIENCE);
    }),
  ]);
  clearTimeout(late);

  if (user === 'unreachable') {
    return NextResponse.json({ error: 'Account server unavailable' }, { status: 503 });
  }
  if (!user) return deny();
  return response;
}

export const config = {
  matcher: ['/api/tracking/:path*', '/api/profile/:path*'],
};
