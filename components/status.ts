import { Bookmark, Check, Pause, Play, X, type LucideIcon } from 'lucide-react';
import type { Status } from '@/context/ListContext';

export const STATUSES: { id: Status; label: string; icon: LucideIcon }[] = [
  { id: 'watching', label: 'Watching', icon: Play },
  { id: 'planning', label: 'Planning', icon: Bookmark },
  { id: 'completed', label: 'Completed', icon: Check },
  { id: 'paused', label: 'Paused', icon: Pause },
  { id: 'dropped', label: 'Dropped', icon: X },
];

export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.id, s])) as Record<
  Status,
  (typeof STATUSES)[number]
>;
