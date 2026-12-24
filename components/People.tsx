'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Copy, KeyRound, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import type { Person, Trouble } from '@/lib/admin';
import { hapticMedium } from '@/lib/haptics';
import { makePassword } from '@/lib/password';
import { ago, dateIn } from '@/lib/time';
import { useNow } from '@/lib/useNow';
import { useList } from '@/context/ListContext';
import { Fold, Keep } from './Keep';
import { Slow } from './Slow';
import { toast } from './Toaster';

/** What to pass on to someone so they can sign in. It's shown once and kept nowhere. */
interface Pass {
  name: string;
  email: string;
  password: string;
}

class Refused extends Error {
  constructor(
    readonly trouble: Trouble,
    message?: string,
  ) {
    super(message ?? 'The account server isn’t answering. Try again in a minute.');
  }
}

async function call<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const r = await fetch(`/api/admin/people${path}`, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  if (!r?.ok) throw new Refused(data?.trouble ?? 'away', data?.message);
  return data as T;
}

/** The super admin's page: everyone with an account, and a way to make more of them. */
export function People() {
  const { ready, user } = useList();
  const [me, setMe] = useState('');
  const [people, setPeople] = useState<Person[] | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [made, setMade] = useState<Pass | null>(null);
  /** The sign-in shown for a new account is no good once it's changed or gone. */
  const outdated = (p: Person) => setMade((m) => (m?.email === p.email ? null : m));

  const load = useCallback(() => {
    setTrouble(null);
    call<{ me: string; people: Person[] }>('').then(
      (d) => {
        setMe(d.me);
        setPeople(d.people);
      },
      (e: Refused) => setTrouble(e.trouble),
    );
  }, []);
  // Signing in or out changes the answer.
  const id = user?.id;
  useEffect(() => {
    if (!ready) return;
    setPeople(null);
    if (id) load();
    else setTrouble('signed-out');
  }, [ready, id, load]);

  return (
    <Keep className="blend">
      {trouble ? (
        <div key={trouble}>
          <Closed trouble={trouble} onRetry={load} />
        </div>
      ) : !people ? (
        <div key="wait" className="people-in" aria-busy="true" aria-label="Loading">
          <div className="sheetlet blank" />
          <div className="folk blank">
            <div />
            <div />
            <div />
          </div>
          <Slow />
        </div>
      ) : (
        <div key="in" className="people-in">
          <NewPerson
            made={made}
            onMade={(p, pass) => {
              setPeople((all) => [p, ...(all ?? [])]);
              setMade(pass);
            }}
            onDone={() => setMade(null)}
          />
          <section>
            <h2>
              Everyone <small>{people.length === 1 ? 'just you so far' : `${people.length} accounts`}</small>
            </h2>
            <Keep className="folk blend">
              {people.map((p) => (
                <div key={p.id}>
                  <Row
                    person={p}
                    me={p.id === me}
                    onChange={() => outdated(p)}
                    onGone={() => {
                      outdated(p);
                      setPeople((all) => all!.filter((x) => x.id !== p.id));
                    }}
                  />
                </div>
              ))}
            </Keep>
          </section>
        </div>
      )}
    </Keep>
  );
}

/** Why there's nothing here, and what to do about it. */
function Closed({ trouble, onRetry }: { trouble: Trouble; onRetry: () => void }) {
  if (trouble === 'signed-out') {
    return (
      <>
        <p className="hint mt-6">Sign in as ANNIE’s super admin to make accounts for other people.</p>
        <Link href="/login?redirect=/admin" className="btn mt-6">
          Sign in
        </Link>
      </>
    );
  }
  if (trouble === 'not-admin') {
    return <p className="hint mt-6">Only ANNIE’s super admin can make accounts, and this one isn’t it.</p>;
  }
  if (trouble === 'no-key' || trouble === 'bad-key') {
    return (
      <>
        <p className="hint mt-6">
          {trouble === 'no-key'
            ? 'You’re the super admin. ANNIE only needs one key from Supabase before it can make accounts for you. You do this once.'
            : 'Supabase didn’t accept the key ANNIE has. Copy it again, all of it.'}
        </p>
        <ol className="steps">
          <li>
            In{' '}
            <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="link">
              Supabase
            </a>
            , open your project, then Project Settings, then API Keys.
          </li>
          <li>
            Copy the <b>secret key</b>. It starts with <code>sb_secret_</code>. If you only see older keys, the one
            called <code>service_role</code> works too.
          </li>
          <li>
            Paste it into the file <code>.env.local</code> in the project folder, after{' '}
            <code>SUPABASE_SECRET_KEY=</code>, and save.
          </li>
          <li>
            For the real site, add <code>SUPABASE_SECRET_KEY</code> and <code>ADMIN_EMAIL</code> on Netlify, under
            Environment variables, and deploy again.
          </li>
        </ol>
        <p className="hint">This key opens everything in your project. Don’t send it to anyone or put it in a chat.</p>
        <button type="button" className="btn mt-6" onClick={onRetry}>
          <RefreshCw aria-hidden /> I’ve added it
        </button>
      </>
    );
  }
  return (
    <>
      <p className="hint mt-6">The account server isn’t answering, so the accounts can’t be shown right now.</p>
      <button type="button" className="btn soft mt-6" onClick={onRetry}>
        Try again
      </button>
    </>
  );
}

interface NewPersonProps {
  /** The one made last, until its sign-in has been passed on. */
  made: Pass | null;
  onMade: (p: Person, pass: Pass) => void;
  onDone: () => void;
}

function NewPerson({ made, onMade, onDone }: NewPersonProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useEffect(() => setPassword(makePassword()), []);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setProblem('');
    setBusy(true);
    try {
      const { person, named } = await call<{ person: Person; named: boolean }>('', 'POST', { name, email, password });
      hapticMedium();
      onMade(person, { name: name.trim(), email: person.email, password });
      if (!named) toast('The account is there, but the name didn’t save. They can add it in their library.', 'confused');
      setName('');
      setEmail('');
      setPassword(makePassword());
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sheetlet">
      <h2>New account</h2>
      <form className="form" autoComplete="off" onSubmit={submit}>
        <label className="field">
          Name
          <input required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <PasswordField value={password} onChange={setPassword} />
        <Fold show={!!problem}>
          <p className="wrong" role="alert">
            {problem}
          </p>
        </Fold>
        <button type="submit" className="btn" disabled={busy}>
          <UserPlus aria-hidden /> {busy ? 'Making it' : 'Make account'}
        </button>
      </form>
      <Fold show={!!made}>
        {made && <PassOn pass={made} line={`${made.name} can sign in now. Send them this:`} onDone={onDone} />}
      </Fold>
    </section>
  );
}

function PasswordField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      Starting password
      <span className="with">
        <input
          required
          minLength={8}
          maxLength={72}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="round" aria-label="Make up another one" onClick={() => onChange(makePassword())}>
          <RefreshCw size={19} />
        </button>
      </span>
    </label>
  );
}

function PassOn({ pass, line, onDone }: { pass: Pass; line: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard
      .writeText(`Your ANNIE account\n${location.origin}/login\nEmail: ${pass.email}\nPassword: ${pass.password}`)
      .then(
        () => setCopied(true),
        () => toast('This browser won’t let ANNIE copy. Select it by hand.', 'confused'),
      );
  return (
    <div className="pass" role="status">
      <p>{line}</p>
      <dl>
        <dt>Email</dt>
        <dd>{pass.email}</dd>
        <dt>Password</dt>
        <dd>{pass.password}</dd>
      </dl>
      <div className="chips">
        <button type="button" className="btn" onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn soft" onClick={onDone}>
          Done
        </button>
      </div>
      <small>You won’t see this password again. They can change it in Settings.</small>
    </div>
  );
}

type Doing = 'password' | 'remove' | null;

interface RowProps {
  person: Person;
  me: boolean;
  onChange: () => void;
  onGone: () => void;
}

function Row({ person: p, me, onChange, onGone }: RowProps) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [doing, setDoing] = useState<Doing>(null);
  const [password, setPassword] = useState('');
  const [pass, setPass] = useState<Pass | null>(null);
  const [busy, setBusy] = useState(false);
  const name = p.name || p.email.split('@')[0];
  const when = (t: string) => {
    const at = Date.parse(t) / 1000;
    return now! - at < 30 * 86400
      ? ago(Math.min(at, now! - 1), now!)
      : `on ${dateIn(at, 'LOCAL', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  };

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      toast((e as Error).message, 'lost');
    } finally {
      setBusy(false);
    }
  };
  const change = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await call(`/${p.id}`, 'PATCH', { password });
      setPass({ name, email: p.email, password });
      onChange();
      setDoing(null);
    });
  };
  const drop = () =>
    run(async () => {
      await call(`/${p.id}`, 'DELETE');
      hapticMedium();
      toast(`${name}’s account is gone`, 'lost');
      // Fold up first, so the ones below have a steady place to glide from.
      setOpen(false);
      setTimeout(onGone, 320);
    });

  const about = (
    <>
      <span className={`face${p.admin ? '' : ' out'}`} aria-hidden>
        {name.charAt(0).toUpperCase()}
      </span>
      <div>
        <b>{name}</b>
        <small>{p.email}</small>
        <small>
          {now !== null && (p.seen ? `Signed in ${when(p.seen)}` : `Hasn’t signed in yet, made ${when(p.joined)}`)}
        </small>
      </div>
    </>
  );
  if (p.admin) {
    return (
      <div className="acct">
        {about}
        <span className="tag">{me ? 'You, super admin' : 'Super admin'}</span>
      </div>
    );
  }
  return (
    <>
      <button type="button" className="acct" aria-expanded={open} onClick={() => setOpen(!open)}>
        {about}
        <ChevronDown aria-hidden />
      </button>
      <Fold show={open}>
        <div className="do">
          <Keep className="blend">
            {pass ? (
              <div key="pass">
                <PassOn pass={pass} line={`${name}’s new password works now. Send them this:`} onDone={() => setPass(null)} />
              </div>
            ) : doing === 'password' ? (
              <form key="password" className="form" autoComplete="off" onSubmit={change}>
                <PasswordField value={password} onChange={setPassword} />
                <div className="chips">
                  <button type="submit" className="btn" disabled={busy}>
                    {busy ? 'Changing it' : 'Change it'}
                  </button>
                  <button type="button" className="btn soft" onClick={() => setDoing(null)}>
                    Never mind
                  </button>
                </div>
              </form>
            ) : doing === 'remove' ? (
              <div key="remove">
                <p>
                  Remove {name}’s account and their whole list? This can’t be undone.
                </p>
                <div className="chips">
                  <button type="button" className="btn danger" disabled={busy} onClick={drop}>
                    {busy ? 'Removing it' : 'Remove for good'}
                  </button>
                  <button type="button" className="btn soft" onClick={() => setDoing(null)}>
                    Keep it
                  </button>
                </div>
              </div>
            ) : (
              <div key="pick" className="chips">
                <button
                  type="button"
                  className="btn soft"
                  onClick={() => {
                    setPassword(makePassword());
                    setDoing('password');
                  }}
                >
                  <KeyRound aria-hidden /> New password
                </button>
                <button type="button" className="btn soft" onClick={() => setDoing('remove')}>
                  <Trash2 aria-hidden /> Remove
                </button>
              </div>
            )}
          </Keep>
        </div>
      </Fold>
    </>
  );
}
