import { NextResponse } from 'next/server';
import { explain, goodPassword, isAdmin, openAdmin, refuse } from '@/lib/admin';

export const dynamic = 'force-dynamic';

interface Context {
  params: { id: string };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const nobody = () => refuse('refused', 404, 'That account is already gone.');

/** A new password, for someone who forgot theirs. */
export async function PATCH(request: Request, { params }: Context) {
  const gate = await openAdmin();
  if (gate instanceof NextResponse) return gate;
  if (!UUID.test(params.id)) return nobody();
  const body = await request.json().catch(() => null);
  if (!goodPassword(body?.password)) return refuse('refused', 422, 'The password needs 8 to 72 characters.');
  const { error } = await gate.db.auth.admin.updateUserById(params.id, { password: body.password });
  return error ? explain(error) : NextResponse.json({ ok: true });
}

/** An account and the list that belongs to it, for good. Never an admin's own. */
export async function DELETE(_: Request, { params }: Context) {
  const gate = await openAdmin();
  if (gate instanceof NextResponse) return gate;
  const { db, me } = gate;
  if (!UUID.test(params.id)) return nobody();
  const them = await db.auth.admin.getUserById(params.id);
  if (them.error) return explain(them.error);
  if (params.id === me.id || isAdmin(them.data.user.email)) {
    return refuse('refused', 403, 'An admin’s account can’t be removed from here.');
  }

  let { error } = await db.auth.admin.deleteUser(params.id);
  if (error && (error.status ?? 0) >= 500) {
    // Supabase keeps an account that something still points at, so what's theirs goes first.
    const list = await db.from('anime_tracking').delete().eq('user_id', params.id);
    const profile = await db.from('profiles').delete().eq('id', params.id);
    if (list.error || profile.error) return refuse('away', 503);
    ({ error } = await db.auth.admin.deleteUser(params.id));
  }
  return error ? explain(error) : NextResponse.json({ ok: true });
}
