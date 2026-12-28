"use client";

import { useEffect, useRef } from "react";

import { meow, unlockSound } from "./hubSound";

// The curious cat peeking over the edge of the page. Its eyes follow a finger or the pointer, its head
// tilts toward it, its pupils widen when it is near, it blinks and twitches an ear, and now and then it
// glances around when nobody is touching the screen. Tapping it gives a meow. Its left paw also makes a
// "swipe" gesture when the options ask for it (an event from HubSwipeList), to show how the buttons work.
// It is a picture: hidden from screen readers, and every movement is a nicety that is switched off for
// people who ask their phone for less motion.
export default function HubCat() {
  const ref = useRef(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return undefined;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const eyes = Array.from(svg.querySelectorAll(".hub-eye"));
    const head = svg.querySelector(".hub-head");
    let touched = false;
    let gestureTimer = null;

    function look(x, y) {
      const r = svg.getBoundingClientRect();
      const k = r.width / 200;
      eyes.forEach((eye) => {
        const pupil = eye.querySelector(".hub-pp");
        if (!pupil) return;
        const cx = r.left + Number(eye.dataset.cx) * k;
        const cy = r.top + Number(eye.dataset.cy) * k;
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const m = Math.min(6, d / 12);
        pupil.style.transform = `translate(${((dx / d) * m).toFixed(1)}px,${((dy / d) * m).toFixed(1)}px)`;
      });
    }

    function near(x, y) {
      const r = svg.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height / 2);
      svg.classList.toggle("near", Math.sqrt(dx * dx + dy * dy) < 190);
      if (head) head.style.transform = `rotate(${Math.max(-9, Math.min(9, dx / 14)).toFixed(1)}deg)`;
    }

    function onMove(event) {
      look(event.clientX, event.clientY);
      near(event.clientX, event.clientY);
    }
    function onTouch(event) {
      const t = event.touches && event.touches[0];
      if (t) {
        look(t.clientX, t.clientY);
        near(t.clientX, t.clientY);
      }
    }
    function onDown() {
      touched = true;
    }
    function onGesture() {
      if (reduce) return;
      svg.classList.remove("gest");
      void svg.getBoundingClientRect();
      svg.classList.add("gest");
      clearTimeout(gestureTimer);
      gestureTimer = setTimeout(() => svg.classList.remove("gest"), 2000);
    }

    document.addEventListener("pointermove", onMove);
    document.addEventListener("touchmove", onTouch, { passive: true });
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("hub-cat-gesture", onGesture);

    // A glance around now and then, until someone touches the screen.
    const spots = [[-80, 40], [60, 30], [-30, 160], [90, 120], [0, -60]];
    const glance = reduce
      ? null
      : setInterval(() => {
          if (touched) return;
          const g = spots[Math.floor(Math.random() * spots.length)];
          const r = svg.getBoundingClientRect();
          look(r.left + r.width / 2 + g[0] * 3, r.top + r.height / 2 + g[1] * 3);
        }, 2600);

    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("touchmove", onTouch);
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("hub-cat-gesture", onGesture);
      if (glance) clearInterval(glance);
      clearTimeout(gestureTimer);
    };
  }, []);

  function onTap() {
    unlockSound();
    meow(0);
  }

  return (
    <svg ref={ref} className="hub-cat" viewBox="0 0 200 150" aria-hidden="true" onClick={onTap}>
      <defs>
        <radialGradient id="hubFur" cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor="#e3bf94" />
          <stop offset="1" stopColor="#b98f63" />
        </radialGradient>
        <radialGradient id="hubIris" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#7fb2ff" />
          <stop offset="1" stopColor="#2459c9" />
        </radialGradient>
        <clipPath id="hubCatClip">
          <rect x="0" y="0" width="200" height="128" />
        </clipPath>
      </defs>
      <g clipPath="url(#hubCatClip)">
        <g className="hub-head">
          <g className="hub-ear">
            <path d="M34 62L44 6L92 36Z" fill="#b98f63" />
            <path d="M47 48L51 22L74 38Z" fill="#e8a3a8" />
          </g>
          <g className="hub-ear hub-ear-r">
            <path d="M166 62L156 6L108 36Z" fill="#b98f63" />
            <path d="M153 48L149 22L126 38Z" fill="#e8a3a8" />
          </g>
          <ellipse cx="100" cy="86" rx="68" ry="56" fill="url(#hubFur)" />
          <g stroke="#8a6643" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M100 32v15M87 34l3 13M113 34l-3 13M36 80h15M38 93h14M164 80h-15M162 93h-14" />
          </g>
          <ellipse cx="100" cy="110" rx="26" ry="17" fill="#f4e8d6" />
          <g className="hub-eye" data-cx="72" data-cy="82">
            <ellipse cx="72" cy="82" rx="25" ry="27" fill="#fffdf7" />
            <g className="hub-pp">
              <circle cx="72" cy="83" r="19" fill="url(#hubIris)" />
              <circle className="hub-pu" cx="72" cy="83" r="10.5" fill="#0a1230" />
              <circle cx="65" cy="75" r="5" fill="#fff" />
              <circle cx="78" cy="91" r="2.4" fill="#fff" opacity=".85" />
            </g>
            <ellipse className="hub-lid" cx="72" cy="82" rx="25" ry="27" fill="#c4996b" />
          </g>
          <g className="hub-eye" data-cx="128" data-cy="82">
            <ellipse cx="128" cy="82" rx="25" ry="27" fill="#fffdf7" />
            <g className="hub-pp">
              <circle cx="128" cy="83" r="19" fill="url(#hubIris)" />
              <circle className="hub-pu" cx="128" cy="83" r="10.5" fill="#0a1230" />
              <circle cx="121" cy="75" r="5" fill="#fff" />
              <circle cx="134" cy="91" r="2.4" fill="#fff" opacity=".85" />
            </g>
            <ellipse className="hub-lid" cx="128" cy="82" rx="25" ry="27" fill="#c4996b" />
          </g>
          <path d="M92 101h16l-8 9z" fill="#e58b93" />
          <path d="M100 110v5M100 115q-7 7-15 2M100 115q7 7 15 2" fill="none" stroke="#8a5a4a" strokeWidth="2.2" strokeLinecap="round" />
          <g stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round">
            <path d="M80 108l-42-6M80 113l-40 6M120 108l42-6M120 113l40 6" />
          </g>
        </g>
      </g>
      <g>
        <g className="hub-paw-l">
          <ellipse cx="62" cy="130" rx="19" ry="11" fill="#d8b387" />
          <path d="M53 129v-3M62 130v-4M71 129v-3" stroke="#a98059" strokeWidth="2" strokeLinecap="round" />
        </g>
        <g>
          <ellipse cx="138" cy="130" rx="19" ry="11" fill="#d8b387" />
        </g>
        <path d="M52 130v-3M62 131v-4M72 130v-3M128 130v-3M138 131v-4M148 130v-3" stroke="#a98059" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
