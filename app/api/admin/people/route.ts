import { NextResponse } from 'next/server';
import { explain, goodPassword, openAdmin, refuse, toPerson } from '@/lib/admin';

export const dynamic = 'force-dynamic';

const NAME = 50;

/** Everyone with an account, newest first. */
export async function GET() {
  const gate = await openAdmin();
  if (gate instanceof NextResponse) return gate;
  const [users, profiles] = await Promise.all([
    gate.db.auth.admin.listUsers({ perPage: 1000 }),
    gate.db.from('profiles').select('id, display_name'),
  ]);
  if (users.error) return explain(users.error);
  const names = new Map(profiles.data?.map((p) => [p.id as string, p.display_name as string | null]));
  const people = users.data.users
    .map((u) => toPerson(u, names.get(u.id)))
    .sort((a, b) => b.joined.localeCompare(a.joined));
  return NextResponse.json({ me: gate.me.id, people });
}

/** A new account, ready to sign in with: no confirmation email to wait for. */
export async function POST(request: Request) {
  const gate = await openAdmin();
  if (gate instanceof NextResponse) return gate;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!/^\S+@\S+\.\S+$/.test(email)) return refuse('refused', 422, 'That doesn’t look like a real email address.');
  if (!name || name.length > NAME) return refuse('refused', 422, `Give them a name of up to ${NAME} letters.`);
  if (!goodPassword(body?.password)) return refuse('refused', 422, 'The password needs 8 to 72 characters.');

  const { data, error } = await gate.db.auth.admin.createUser({
    email,
    password: body.password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) return explain(error);

  // The account exists by now, so a name that doesn't stick is no reason to say it failed.
  const profile = await gate.db
    .from('profiles')
    .upsert({ id: data.user.id, display_name: name, updated_at: new Date().toISOString() });
  return NextResponse.json({ person: toPerson(data.user, name), named: !profile.error }, { status: 201 });
}
