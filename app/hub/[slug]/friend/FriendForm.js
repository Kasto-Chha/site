"use client";

import { useState } from "react";

import { FRIEND_NOTE_MAX, cleanFriendNote, friendMessage, whatsAppUrl } from "../../../../lib/sync/friendShare";

// The note box and the WhatsApp button. The note is optional and short. "Your friend will see" appears as
// soon as something is typed and shows exactly what will be sent. The button opens WhatsApp with the message
// ready in it: the customer still presses Send there, and nothing is posted or stored by us.
// It is a button, not a link, on purpose: the note sits inside the WhatsApp address, and the site's analytics
// records the address of every clicked outbound link. window.open is called straight in the tap, so a phone
// allows the new tab.
// Reports one count when the button is pressed: a tap only, never the note or the message. A failure is ignored,
// and WhatsApp opens regardless.
function reportSend(slug) {
  try {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon("/api/sync/event", new Blob([JSON.stringify({ slug, type: "hub_friend_send" })], { type: "application/json" }));
    }
  } catch {
    // counting never gets in the way of the customer
  }
}

export default function FriendForm({ name, area, link, slug }) {
  const [note, setNote] = useState("");
  const clean = cleanFriendNote(note);
  const message = friendMessage({ note, name, area, link });
  const where = area ? `${name}, ${area}` : name;

  return (
    <div className="hub-form">
      <p className="hub-intro">Share {name} With Your Friend. Add Note If You Like (Optional).</p>
      <div className="hub-box">
        <label htmlFor="friend-note" className="hub-sr">Your note for your friend (optional)</label>
        <textarea
          id="friend-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={FRIEND_NOTE_MAX}
          rows={3}
          placeholder="Eg. Yeta Ko Jhol Momo Babal Chha Yaar, Yeta Aauda Try Gar!"
          autoComplete="off"
        />
        <span className="hub-count">{note.length} / {FRIEND_NOTE_MAX}</span>
      </div>

      {clean ? (
        <div className="hub-preview">
          <div className="hub-preview-h">Your friend will see</div>
          <div className="hub-bubble">
            <span className="hub-bubble-note">{clean}</span>
            <span className="hub-bubble-name">{where}</span>
            <span className="hub-bubble-link">{link.replace(/^https?:\/\//, "")}</span>
          </div>
        </div>
      ) : null}

      <button type="button" className="hub-wa" onClick={() => { reportSend(slug); window.open(whatsAppUrl(message), "_blank", "noopener,noreferrer"); }}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path fill="#fff" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.4.1.1.1.6-.1 1.2z" />
        </svg>
        Share on WhatsApp
      </button>
      <p className="hub-fine">This opens WhatsApp. Nothing is posted anywhere.</p>
    </div>
  );
}
