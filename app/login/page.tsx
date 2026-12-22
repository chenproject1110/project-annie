import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginForm } from '@/components/LoginForm';

export const metadata: Metadata = { title: 'Sign in - ANNIE' };

export default function LoginPage() {
  return (
    <main className="page slim enter">
      <h1 className="title">Sign in</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
