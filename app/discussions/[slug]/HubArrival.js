"use client";

import { useEffect } from "react";

import { cameFromHub } from "../../../lib/sync/hubArrival";

// For a visitor who came from the QR hub only: bring the writing box to the top of the screen and put the cursor in
// it, so they can start writing. Nothing for anyone else. It shows nothing itself. It looks for the box by what it is
// (the last composer inside the page's #share area, which is where a new experience is written), waits briefly for the
// page to settle, and does nothing at all if the box is not there. On some phones (iPhone especially) the keyboard
// still needs one tap on the box: the box is in view and ready either way.
export default function HubArrival() {
  useEffect(() => {
    if (!cameFromHub(window.location.search)) return undefined;
    const timer = setTimeout(() => {
      try {
        const boxes = document.querySelectorAll("#share form.thread-composer textarea.thread-composer-input, #share textarea.thread-composer-input");
        const box = boxes[boxes.length - 1];
        if (!box) return;
        const reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
        const top = box.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: Math.max(0, top), behavior: reduced ? "auto" : "smooth" });
        box.focus({ preventScroll: true });
      } catch {
        // A nicety, never a requirement.
      }
    }, 350);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
