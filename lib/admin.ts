import 'server-only';
import { createClient as openWithKey, type SupabaseClient, type User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createClient, isSupabaseConfigured } from './supabase/server';

/**
 * The super admin's side of ANNIE. Whoever signs in with ADMIN_EMAIL gets it, and every
 * request is checked here on the server; what the browser shows is only decoration.
 * The secret key opens everything in the project, so it must never leave the server.
 */

/** Supabase's client keeps retrying a dead server; nobody should wait that long. */
const PATIENCE = 6000;

/** What went wrong, for the page to tell apart. */
export type Trouble = 'signed-out' | 'not-admin' | 'no-key' | 'bad-key' | 'away' | 'refused';

export const refuse = (trouble: Trouble, status: number, message?: string) =>
  NextResponse.json({ trouble, message }, { status });

export function isAdmin(email: string | null | undefined): boolean {
  const admins = (process.env.ADMIN_EMAIL ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  return !!email && admins.includes(email.toLowerCase());
}

/** Whoever is signed in, asked of the account server and not read from the cookie. */
async function whoIsIt(): Promise<User | null | 'away'> {
  if (!isSupabaseConfigured()) return null;
  let late: ReturnType<typeof setTimeout> | undefined;
  const answer = await Promise.race([
    createClient()
      .auth.getUser()
      .then(
        ({ data, error }) => (error?.name === 'AuthRetryableFetchError' ? ('away' as const) : data.user),
        () => 'away' as const,
      ),
    new Promise<'away'>((resolve) => {
      late = setTimeout(() => resolve('away'), PATIENCE);
    }),
  ]);
  clearTimeout(late);
  return answer;
}

export async function amIAdmin(): Promise<boolean> {
  const user = await whoIsIt();
  return user !== null && user !== 'away' && isAdmin(user.email);
}

/** The way in for every admin request: a connection that may do anything, or the reason there is none. */
export async function openAdmin(): Promise<{ db: SupabaseClient; me: User } | NextResponse> {
  const me = await whoIsIt();
  if (me === 'away') return refuse('away', 503);
  if (!me) return refuse('signed-out', 401);
  if (!isAdmin(me.email)) return refuse('not-admin', 403);
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return refuse('no-key', 501);
  const db = openWithKey(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(PATIENCE * 2) }),
    },
  });
  return { db, me };
}

/** Supabase's own errors, in words that say what to do. */
export function explain(error: { name?: string; status?: number; code?: string; message: string }): NextResponse {
  if (error.status === 401 || error.status === 403) return refuse('bad-key', 502);
  if (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 502) return refuse('away', 503);
  if (error.code === 'email_exists' || error.code === 'user_already_exists') {
    return refuse('refused', 409, 'Someone already has an account with that email.');
  }
  if (error.code === 'weak_password') return refuse('refused', 422, 'That password is too easy to guess. Try a longer one.');
  if (error.code === 'email_address_invalid' || error.code === 'validation_failed') {
    return refuse('refused', 422, 'That doesn’t look like a real email address.');
  }
  if (error.code === 'user_not_found') return refuse('refused', 404, 'That account is already gone.');
  return refuse('refused', 422, `The account server said no: ${error.message}`);
}

export interface Person {
  id: string;
  email: string;
  name: string | null;
  joined: string;
  /** The last time they signed in with their password. */
  seen: string | null;
  admin: boolean;
}

export const toPerson = (u: User, name?: string | null): Person => ({
  id: u.id,
  email: u.email ?? '',
  name: name || (u.user_metadata?.display_name as string | undefined) || null,
  joined: u.created_at,
  seen: u.last_sign_in_at ?? null,
  admin: isAdmin(u.email),
});

/** Supabase takes six; eight is the least anyone should have. It can't read past 72. */
export const goodPassword = (p: unknown): p is string => typeof p === 'string' && p.length >= 8 && p.length <= 72;
