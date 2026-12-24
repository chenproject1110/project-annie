'use client';

import { useRouter } from 'next/navigation';
import { toast } from '@/components/Toaster';
import { useList } from '@/context/ListContext';

/** Signs out and goes home, from wherever the button is. */
export function useLeave() {
  const { signOut } = useList();
  const router = useRouter();
  return () =>
    signOut().then(
      () => {
        toast('Signed out', 'hello');
        router.push('/');
      },
      () => toast('Couldn’t sign out. Try again.', 'lost'),
    );
}
