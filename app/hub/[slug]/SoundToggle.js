"use client";

import { useEffect, useState } from "react";

import { setSoundOn, soundOn, unlockSound } from "./hubSound";

// The speaker button at the top right of every hub page: sound on or off. Sound is on by default but
// only ever plays after a touch, and the choice is kept for the visit.
export default function SoundToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(soundOn());
  }, []);

  function toggle() {
    const next = !on;
    setOn(next);
    setSoundOn(next);
    if (next) unlockSound();
  }

  return (
    <button type="button" className={`hub-snd${on ? "" : " off"}`} onClick={toggle} aria-label={on ? "Turn sound off" : "Turn sound on"} aria-pressed={!on}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
        {on ? (
          <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}
