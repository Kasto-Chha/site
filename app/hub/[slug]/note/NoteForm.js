"use client";

import { useEffect, useState } from "react";

import { CONTACT_MAX, NOTE_MAX } from "../../../../lib/sync/feedback";
import { revealWhenPresent } from "../../../../lib/revealNew";

// The form for a private note, in the hub's look (see hub.css). No login: a customer at a table should be able to say "the washroom was not
// clean" without making an account. It sends words and, if the person chooses, a way to reach them. The
// extra field named "website" is not for people: it is hidden, and a program that fills in every field
// fills it in and is quietly ignored.
export default function NoteForm({ slug, name }) {
  const [note, setNote] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState("writing"); // writing | sending | sent
  const [error, setError] = useState("");

  // When the note is sent the form is replaced by a thank-you; bring it into view with the screen reader's attention on it.
  useEffect(() => (state === "sent" ? revealWhenPresent("note-thanks") : undefined), [state]);

  async function submit(event) {
    event.preventDefault();
    if (!note.trim()) {
      setError("Write your note first.");
      return;
    }
    setState("sending");
    setError("");
    try {
      const response = await fetch("/api/sync/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, note, contact, website })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.error || "Could not send your note. Please try again.");
        setState("writing");
        return;
      }
      setState("sent");
    } catch {
      setError("Could not send your note. Please try again.");
      setState("writing");
    }
  }

  if (state === "sent") {
    return (
      <div className="hub-done" id="note-thanks" role="status">
        <div className="hub-check" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h2>Thank you!</h2>
        <p>Your secret is on its way to the team at {name}. Only authorized people will see it.</p>
        <span className="hub-private-tag">Private - Not Posted Anywhere</span>
      </div>
    );
  }

  return (
    <form className="hub-form" onSubmit={submit}>
      <p className="hub-intro">Shh! This Is A Secret. Only Authorized People See It. Tell Us!</p>
      <label htmlFor="note-text" className="hub-sr">Your note</label>
      <div className="hub-box">
        <textarea
          id="note-text"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={NOTE_MAX}
          rows={6}
          placeholder="Eg. The momo was great, but the washroom needed cleaning."
          autoComplete="off"
        />
        <span className="hub-count">{note.length.toLocaleString("en-US")} / {NOTE_MAX.toLocaleString("en-US")}</span>
      </div>

      <label htmlFor="note-contact" className="hub-label">
        How To Reach You? <i>(Optional)</i>
      </label>
      <input
        id="note-contact"
        className="hub-input"
        type="text"
        value={contact}
        onChange={(event) => setContact(event.target.value)}
        maxLength={CONTACT_MAX}
        placeholder="Eg. Phone number or email"
        autoComplete="off"
      />

      <div className="hub-hp" aria-hidden="true">
        <label htmlFor="note-website">Leave this empty</label>
        <input id="note-website" type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
      </div>

      {error ? <div className="hub-error" role="alert">{error}</div> : null}
      <button type="submit" className="hub-send" disabled={state === "sending"}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M3.5 7.5l8.5 6 8.5-6" />
        </svg>
        {state === "sending" ? "Sending..." : "Send Private Note"}
      </button>
    </form>
  );
}
