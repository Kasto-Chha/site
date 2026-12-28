// What the "Tell A Friend" page sends, as plain functions with nothing to import, so a page in the browser can
// use them as well as the server and a test can check them. Pure.

// The note a customer may add. Short on purpose: it rides in front of a link in a chat message.
export const FRIEND_NOTE_MAX = 140;

// A note as it will be sent: trimmed, on one line of spaces, and no longer than the limit.
export function cleanFriendNote(value) {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return text.length <= FRIEND_NOTE_MAX ? text : text.slice(0, FRIEND_NOTE_MAX).trimEnd();
}

// What the friend receives: the customer's note if there is one, then the business and the link
// to its page on KastoChha. Nothing else, and nothing is posted anywhere.
export function friendMessage({ note, name, area, link }) {
  const where = area ? `${name}, ${area}` : name;
  const lines = [];
  const clean = cleanFriendNote(note);
  if (clean) lines.push(clean, "");
  lines.push(where, link);
  return lines.join("\n");
}

// The address of the business's page that the friend is sent to.
export function friendLink(merchant, siteUrl) {
  const base = String(siteUrl || "https://www.kastochhanepal.com").replace(/\/+$/, "");
  return `${base}/discussions/${merchant.topic_slug}`;
}

// Opens WhatsApp (the app on a phone, WhatsApp Web on a computer) with the message ready to send.
export function whatsAppUrl(message) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
