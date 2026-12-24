'use client';

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Fold } from './Keep';
import { toast } from './Toaster';

function explain(error: { code?: string; status?: number }): string {
  if (error.code === 'same_password') return 'That’s the password you have now.';
  if (error.code === 'weak_password') return 'That password is too easy to guess. Try a longer one.';
  if (error.code === 'reauthentication_needed' || error.status === 401 || error.status === 403) {
    return 'It’s been a while. Sign out, sign in again, then change it.';
  }
  return 'The account server isn’t answering. Try again in a minute.';
}

/** For someone who was given a password and wants one of their own. */
export function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [seen, setSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setProblem('');
    setBusy(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) return setProblem(explain(error));
      toast('Password changed', 'wink');
      setPassword('');
      setOpen(false);
    } catch {
      setProblem(explain({}));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="whole">
      <div className="flex items-center justify-between gap-6">
        <b>Password</b>
        <button type="button" className="btn soft" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Never mind' : 'Change'}
        </button>
      </div>
      <Fold show={open}>
        <form className="form" onSubmit={submit}>
          <label className="field">
            New password, at least 8 characters
            <span className="with">
              <input
                type={seen ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="round"
                aria-label={seen ? 'Hide password' : 'Show password'}
                onClick={() => setSeen(!seen)}
              >
                {seen ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>
          <Fold show={!!problem}>
            <p className="wrong" role="alert">
              {problem}
            </p>
          </Fold>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Changing it' : 'Change password'}
          </button>
        </form>
      </Fold>
    </li>
  );
}
