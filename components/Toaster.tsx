'use client';

import { useEffect, useRef, useState } from 'react';

interface Message {
  text: string;
  action?: { label: string; run: () => void };
}

let show: ((m: Message) => void) | null = null;

/** Say one short thing at the bottom of the screen, optionally with a way to act on it. */
export function toast(text: string, action?: Message['action']) {
  show?.({ text, action });
}

export function Toaster() {
  const [msg, setMsg] = useState<Message>({ text: '' });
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
