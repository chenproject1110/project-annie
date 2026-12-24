'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useList } from '@/context/ListContext';
import { Friend } from './Friend';
import { toast } from './Toaster';

/** Supabase's own errors, in words that say what to do. */
function explain(error: { name: string; status?: number }): string {
  if (error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500) {
    return 'The account server isn’t answering, so nobody can sign in right now. Your password may be fine.';
  }
  if (error.status === 429) return 'Too many tries. Wait a minute, then try again.';
  return 'That email and password don’t match an account.';
}

export function LoginForm() {
  const router = useRouter();
  const { reload } = useList();
  const wanted = useSearchParams().get('redirect') ?? '';
  // Only ever go to a page of this site.
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : '/profile';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [inside, setInside] = useState(false);
  /** Annie doesn't look while a password is typed. */
  const [secret, setSecret] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setProblem('');
    setSecret(false);
    if (!isSupabaseConfigured()) return setProblem('Accounts aren’t set up on this copy of ANNIE.');
    setBusy(true);
    try {
      const { error } = await createClient().auth.signInWithPassword({ email, password });
      if (error) return setProblem(explain(error));
      setInside(true);
      reload();
      toast('Signed in', 'happy');
      router.push(next);
    } catch (e) {
      setProblem(explain(e as Error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form door" onSubmit={submit}>
      <Friend
        mood={inside ? 'cheer' : secret ? 'peek' : problem ? 'lost' : busy ? 'looking' : 'hello'}
        size={108}
      />
      <label className="field">
        Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        Password
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onFocus={() => setSecret(true)}
          onBlur={() => setSecret(false)}
          onChange={(e) => {
            setSecret(true);
            setPassword(e.target.value);
          }}
        />
      </label>
      {problem && (
        <p className="wrong" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Signing in' : 'Sign in'}
      </button>
      <p className="hint">
        No account needed: ANNIE keeps your list on this device until you sign in.{' '}
        <Link href="/profile" className="link">
          Go to your library
        </Link>
      </p>
    </form>
  );
}
