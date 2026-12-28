import { kindDisplay } from "./businessTypes";
import { merchantTitle } from "./slug";
import { safeGoogleLink } from "./threadPage";

// What the hub page shows for a business, as plain functions so it can be tested without
// rendering. Pure.

export function hubFacts(merchant) {
  return {
    name: merchant.business_name,
    area: merchant.area,
    kindName: kindDisplay(merchant.business_kind, merchant.kind_label),
    title: merchantTitle(merchant)
  };
}

// The business name is the biggest thing on the page, and a long one must never push the options
// off the screen or run past its edge. The size is chosen here, on the server, from the name alone,
// so the page is right before any script runs.
//   "short"  2 to 3 short words (up to 17 letters): big text beside the cat.
//   otherwise the name uses the full width above the cat and steps down: s2, s3, s4.
// The page also cuts a name at 3 lines and breaks a single very long word.
export function hubNameFit(name) {
  const text = String(name || "").trim().replace(/\s+/g, " ");
  const words = text ? text.split(" ") : [];
  const longest = words.reduce((max, word) => Math.max(max, word.length), 0);
  const length = text.length;
  if (words.length <= 3 && longest <= 10 && length <= 17) return { size: "s1", wide: false };
  if (length <= 28) return { size: "s2", wide: true };
  if (length <= 44) return { size: "s3", wide: true };
  return { size: "s4", wide: true };
}

// The options a customer is offered, in the order the design gives them, each carrying the
// event it reports when used. An option appears only when it can really be done: the Google
// one needs a link that is Google's. Every option that is shown is shown the same size:
// the hub must not steer anyone toward or away from a Google review. "tone" is the colour of
// the option's round button (red, yellow, blue, green); it carries no meaning of its own.
// "Ask a question" and "Find us on Google Maps" are no longer offered. Their events stay
// valid so that older counts still show.
export function hubActions(merchant) {
  const reviewUrl = safeGoogleLink(merchant.google_review_url);
  const actions = [];
  actions.push({
    key: "share",
    title: "Share Your Experience",
    hint: "KastoChha? Let Others Know!",
    href: `/discussions/${merchant.topic_slug}?from=hub#share`,
    external: false,
    event: "hub_share",
    tone: "red"
  });
  if (reviewUrl) {
    actions.push({ key: "google", title: "Rate On Google", hint: "Help Others Find Us!", href: reviewUrl, external: true, event: "hub_google", tone: "yellow" });
  }
  // A note that only the business's team ever reads: its own page, no login.
  actions.push({
    key: "note",
    title: "Send Us Private Note",
    hint: "Your Feedback, Just Between Us!",
    href: `/hub/${merchant.slug}/note`,
    external: false,
    event: "hub_note",
    tone: "blue"
  });
  // Share the business with a friend on WhatsApp: its own page, no login, nothing is posted.
  actions.push({
    key: "friend",
    title: "Tell A Friend",
    hint: "Recommend Us To Your Buddies!",
    href: `/hub/${merchant.slug}/friend`,
    external: false,
    event: "hub_friend",
    tone: "green"
  });
  return actions;
}
