'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useRadio } from '@/lib/radio';
import { useSettled } from '@/lib/settled';
import { Annie } from './Annie';

/** The way into the radio. Annie already has her headphones on, and nods along if it's playing. */
export function RadioDoor() {
  const { playing } = useRadio();
  const [day, setDay] = useState<number>();
  useEffect(() => setDay((new Date().getDay() + 6) % 7), []);
  return (
    <Link href="/radio" prefetch={useSettled()} className={`radio-door${playing ? ' on' : ''}`} draggable={false}>
      <i aria-hidden>
        <Annie mood="listening" day={day} size={104} />
      </i>
      <span>
        <b>Radio</b>
        <small>Openings and endings</small>
      </span>
      <ChevronRight size={22} aria-hidden />
    </Link>
  );
}
