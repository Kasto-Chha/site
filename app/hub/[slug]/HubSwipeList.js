"use client";

import { useEffect, useRef, useState } from "react";

import { applause, meow, unlockSound, voiceSet, voiceStart, voiceStop } from "./hubSound";

// The options on the hub, as round buttons to swipe to the right (like a "slide to unlock").
//
// Each option is still a real link, so it works with no script at all and a keyboard or a screen reader can
// use it. When script runs, a plain tap on the touch screen does not open it: the round button wiggles to
// show "swipe me", and only a swipe all the way across opens it. Only one button can be swiped at a time. When
// the swipe is complete the button waits at the right end, the option is counted (sendBeacon survives the page
// being left) and the next page opens. Counting never delays or blocks anything.

const SWIPE_AT = 0.72; // how far across counts as a swipe
const WAIT_MS = 750; // the button waits at the right end this long before the page opens

const KNOB_ICONS = {
  share: <path d="M4 5h16v10H9l-5 4zM8 9h8M8 12h5" />,
  google: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  note: (
    <>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="M4 8l8 6 8-6" />
    </>
  ),
  friend: (
    <>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="M8.2 10.8l7.6-4M8.2 13.2l7.6 4" />
    </>
  )
};

// The faint picture inside each tube.
const SCENES = {
  share: (
    <>
      <path d="M4 6h30a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H18l-8 7v-7H8a4 4 0 0 1-4-4z" fill="currentColor" opacity=".9" />
      <path d="M26 22h22a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-2v6l-7-6H30a4 4 0 0 1-4-4z" fill="currentColor" opacity=".55" transform="translate(4 -6)" />
    </>
  ),
  google: (
    <>
      <path className="hub-tw" d="M20 4l3.4 7 7.6 1.1-5.5 5.4 1.3 7.6L20 21.5l-6.8 3.6 1.3-7.6L9 12.1 16.6 11z" fill="currentColor" />
      <path className="hub-tw hub-tw-b" d="M44 14l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="currentColor" opacity=".8" />
      <path className="hub-tw hub-tw-c" d="M32 32l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="currentColor" opacity=".7" />
    </>
  ),
  note: (
    <>
      <rect x="8" y="10" width="40" height="28" rx="5" fill="currentColor" opacity=".9" />
      <path d="M8 14l20 15 20-15" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="52" cy="10" r="5" fill="currentColor" opacity=".55" />
      <circle cx="12" cy="6" r="2.4" fill="currentColor" opacity=".5" />
    </>
  ),
  friend: (
    <>
      <path d="M3 38C14 36 18 20 30 22s14-12 22-14" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" opacity=".7" />
      <path d="M58 4L38 14l7 4 2 9 5-6 6-17z" fill="currentColor" opacity=".95" />
    </>
  )
};

export default function HubSwipeList({ actions, slug, code }) {
  const listRef = useRef(null);
  const active = useRef(null); // the drag in progress: { knob, pill, startX, max, dx, moved, id, action }
  const busy = useRef(false); // a swipe was completed and its page is about to open
  const justDragged = useRef(false);
  const [tip, setTip] = useState(false);

  function report(action) {
    try {
      if (typeof navigator === "undefined" || !navigator.sendBeacon) return;
      const body = new Blob([JSON.stringify({ slug, code: code || "", type: action.event })], { type: "application/json" });
      navigator.sendBeacon("/api/sync/event", body);
    } catch {
      // Counting is an aid, never a gate.
    }
  }

  function resetAll() {
    busy.current = false;
    active.current = null;
    const list = listRef.current;
    if (!list) return;
    list.classList.remove("dragging");
    list.querySelectorAll(".hub-pill").forEach((pill) => pill.classList.remove("active"));
    list.querySelectorAll(".hub-knob").forEach((knob) => {
      knob.classList.remove("drag");
      knob.style.transform = "";
    });
  }

  // The way back (the back button restores the page as it was, with the button at the right end).
  useEffect(() => {
    const onShow = () => resetAll();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  // The cat shows how it works, twice, when the page opens: its paw sweeps to the right while the first
  // round button slides along. It stops at the first touch, and not at all for people who ask for less motion.
  useEffect(() => {
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;
    let stopped = false;
    const timers = [];
    function demo() {
      const list = listRef.current;
      if (stopped || !list || active.current || busy.current) return;
      const knob = list.querySelector(".hub-knob");
      window.dispatchEvent(new Event("hub-cat-gesture"));
      if (knob && knob.animate) {
        knob.animate(
          [
            { transform: "translateX(0)", offset: 0 },
            { transform: "translateX(0)", offset: 0.32 },
            { transform: "translateX(70px)", offset: 0.62 },
            { transform: "translateX(70px)", offset: 0.74 },
            { transform: "translateX(0)", offset: 1 }
          ],
          { duration: 1900, easing: "ease-in-out" }
        );
      }
    }
    timers.push(setTimeout(demo, 2000), setTimeout(demo, 4300));
    const stop = () => {
      stopped = true;
      timers.forEach(clearTimeout);
    };
    document.addEventListener("pointerdown", stop, { once: true });
    return () => {
      stop();
      document.removeEventListener("pointerdown", stop);
    };
  }, []);

  function onDown(event, action) {
    if (busy.current || active.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const knob = event.currentTarget;
    const pill = knob.closest(".hub-pill");
    const max = pill.clientWidth - knob.offsetWidth - 20;
    unlockSound();
    try {
      knob.setPointerCapture(event.pointerId);
    } catch {
      // Dragging still works without capture on most phones.
    }
    active.current = { knob, pill, startX: event.clientX, max, dx: 0, moved: false, id: event.pointerId, action };
    knob.classList.add("drag");
    pill.classList.add("active");
    listRef.current.classList.add("dragging");
    setTip(false);
    voiceStart();
  }

  function onMove(event) {
    const a = active.current;
    if (!a || a.id !== event.pointerId) return;
    a.dx = Math.max(0, Math.min(a.max, event.clientX - a.startX));
    if (a.dx > 4) a.moved = true;
    a.knob.style.transform = `translateX(${a.dx}px)`;
    voiceSet(a.max > 0 ? a.dx / a.max : 0);
  }

  // cancelled = the phone took the touch away (a call, a system gesture): that is never a finished swipe.
  function onUp(event, cancelled = false) {
    const a = active.current;
    if (!a || a.id !== event.pointerId) return;
    active.current = null;
    voiceStop();
    a.knob.classList.remove("drag");
    if (a.moved) {
      justDragged.current = true;
      setTimeout(() => {
        justDragged.current = false;
      }, 60);
    }
    if (!cancelled && a.dx > a.max * SWIPE_AT) {
      complete(a);
      return;
    }
    a.knob.style.transform = "";
    a.pill.classList.remove("active");
    listRef.current.classList.remove("dragging");
  }

  function complete(a) {
    busy.current = true;
    a.knob.style.transform = `translateX(${a.max}px)`;
    report(a.action);
    applause();
    meow(0.12);
    if (a.action.external) {
      // A new tab, opened right now while the touch still counts: a phone's popup blocker allows it.
      const link = document.createElement("a");
      link.href = a.action.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(resetAll, 900);
    } else {
      setTimeout(() => window.location.assign(a.action.href), WAIT_MS);
    }
  }

  // A tap (not a swipe) on a touch screen shows how it works. A click from a keyboard or a screen reader
  // is let through: it opens the option as a normal link.
  function onClick(event, action) {
    const fromPerson = event.nativeEvent && event.nativeEvent.pointerType === "";
    if (event.detail === 0 || fromPerson) {
      report(action);
      return;
    }
    event.preventDefault();
    if (justDragged.current || busy.current || active.current) return;
    const pill = event.currentTarget;
    const knob = pill.querySelector(".hub-knob");
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !knob || !knob.animate) {
      setTip(true);
      return;
    }
    const d = Math.min(70, Math.max(0, pill.clientWidth - knob.offsetWidth - 20) * 0.3);
    knob.animate(
      [
        { transform: "translateX(0)" },
        { transform: `translateX(${d}px)`, offset: 0.35 },
        { transform: "translateX(4px)", offset: 0.6 },
        { transform: `translateX(${d * 0.8}px)`, offset: 0.8 },
        { transform: "translateX(0)" }
      ],
      { duration: 800, easing: "ease-in-out" }
    );
  }

  return (
    <>
      <div className="hub-list" ref={listRef}>
        {actions.map((action) => {
          const extra = action.external ? { target: "_blank", rel: "noopener noreferrer" } : {};
          return (
            <a
              key={action.key}
              className={`hub-pill hub-k-${action.tone}`}
              href={action.href}
              draggable={false}
              onClick={(event) => onClick(event, action)}
              {...extra}
            >
              <span className="hub-scene" aria-hidden="true">
                <svg className="hub-mo" viewBox="0 0 60 44">{SCENES[action.key]}</svg>
              </span>
              <span className="hub-txt">
                <b>{action.title}</b>
                <small>{action.hint}</small>
              </span>
              <span className="hub-chev" aria-hidden="true">&rsaquo;&rsaquo;&rsaquo;</span>
              <span
                className="hub-knob"
                aria-hidden="true"
                onPointerDown={(event) => onDown(event, action)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={(event) => onUp(event, true)}
              >
                <svg viewBox="0 0 24 24">{KNOB_ICONS[action.key]}</svg>
              </span>
            </a>
          );
        })}
      </div>
      {tip ? (
        <p className="hub-tip" role="status">
          Swipe the round button to the right.
        </p>
      ) : null}
    </>
  );
}
