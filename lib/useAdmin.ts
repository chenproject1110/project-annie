import { useEffect, useState } from 'react';
import { useList } from '@/context/ListContext';

let asked: { id: string; answer: Promise<boolean> } | null = null;

/** Whether this is the super admin. Only for deciding what to show; the server checks for itself. */
export function useAdmin(): boolean {
  const id = useList().user?.id;
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    setAdmin(false);
    if (!id) return;
    if (asked?.id !== id) {
      const answer = fetch('/api/admin')
        .then((r) => r.json())
        .then((d: { admin?: boolean }) => d.admin === true)
        .catch(() => {
          asked = null; // ask again next time
          return false;
        });
      asked = { id, answer };
    }
    let gone = false;
    asked.answer.then((yes) => !gone && setAdmin(yes));
    return () => {
      gone = true;
    };
  }, [id]);
  return admin;
}
