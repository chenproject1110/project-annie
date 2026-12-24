'use client';

import { useEffect, useRef, useState } from 'react';
import type { Mood } from './Annie';
import { Peep } from './Friend';

interface Message {
  text: string;
  /** How Annie feels about it. */
  mood: Mood;
  action?: { label: string; run: () => void };
}

let show: ((m: Message) => void) | null = null;

/** Say one short thing at the bottom of the screen, optionally with a way to act on it. Annie comes to look. */
export function toast(text: string, mood: Mood, action?: Message['action']) {
  show?.({ text, mood, action });
}

export function Toaster() {
  const [msg, setMsg] = useState<Message>({ text: '', mood: 'happy' });
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    show = (m) => {
      clearTimeout(timer.current);
      setMsg(m);
      setOn(true);
      timer.current = setTimeout(() => setOn(false), m.action ? 8000 : 3200);
    };
    return () => {
      show = null;
      clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className={`toast${on ? ' on' : ''}${msg.action ? ' act' : ''}`} role="status">
      <Peep mood={msg.mood} size={68} up={on} />
      {msg.text}
      {msg.action && (
        <button
          type="button"
          tabIndex={on ? 0 : -1}
          onClick={() => {
            setOn(false);
            msg.action?.run();
          }}
        >
          {msg.action.label}
        </button>
      )}
    </div>
  );
}
