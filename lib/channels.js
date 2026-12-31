// Every outbound KastoChha link in one place — the footer's "Follow Us" column,
// the contact page's channel grid, and the Reels rail's "Follow us ->".
//
// Previously these were inline arrays in HomeClient with placeholder hrefs
// (facebook.com, tiktok.com, "#"), so a visitor clicking "Facebook" landed on
// Facebook's own homepage. Anything with an empty `url` here is filtered out of
// the render instead of shipping a dead link, so adding an account is a
// one-line change and removing one needs no component edits.

const IG = (handle) => `https://www.instagram.com/${handle}/`;
const TT = (handle) => `https://www.tiktok.com/@${handle}`;
const YT = (handle) => `https://www.youtube.com/@${handle}`;

// Niche channels (Paisa, Motors, Tech & Gadgets, Food, Entertainment, Travel,
// Career, Muglan). None of them is live yet, so the list is empty and they show
// nowhere: not in the footer, not on the contact page, not in the sameAs data
// Google reads. When one has real posts, add it here as
//   { label: "KastoChha Food", url: TT("kasto_chha_food") }
// and it appears on the contact page and in sameAs again. The footer no longer
// has a column for them; add that back in HomeClient if they ever come back.
export const CHANNELS = [];

// Main brand accounts, most-used platform first. An empty string keeps a
// platform listed here as a reminder without rendering a link that goes
// nowhere.
export const SOCIALS = [
  { label: "Instagram", url: IG("kasto_chha") },
  { label: "Facebook", url: "https://www.facebook.com/kastochhanepal" },
  { label: "TikTok", url: TT("kasto_chha") },
  { label: "YouTube", url: YT("kasto_chha") },
  { label: "X", url: "https://x.com/Kasto_chha" },
  { label: "LinkedIn", url: "https://www.linkedin.com/company/kastochha/" },
  { label: "Reddit", url: "https://www.reddit.com/r/KastoChha/" },
  { label: "Pinterest", url: "https://www.pinterest.com/kastochhaofficial" },
  { label: "Quora", url: "https://kastochha.quora.com/" }
];

// The Reels rail's "Follow us ->". Falls back to a YouTube search for the brand
// if the YouTube entry above is ever blanked, so the link always lands
// somewhere useful.
export const YOUTUBE_FALLBACK =
  "https://www.youtube.com/results?search_query=kastochha";

export function youtubeChannelUrl() {
  const youtube = SOCIALS.find((social) => social.label === "YouTube");
  return youtube?.url || YOUTUBE_FALLBACK;
}

// Drop anything without a destination before it reaches the DOM.
export function liveLinks(items) {
  return items.filter((item) => Boolean(item.url));
}

// "@kasto_chha_food" for the contact page's channel cards. TikTok and YouTube
// already put the @ in the path and Instagram doesn't, but a multi-segment path
// isn't a handle at all — "r/KastoChha" and "company/kastochha" read correctly
// as-is, where "@r" and "@company" would be nonsense. A subdomain account
// (Quora) has no path to work with, so fall back to the host.
export function channelHandle(url) {
  try {
    const { hostname, pathname } = new URL(url);
    const segments = pathname.split("/").filter(Boolean);
    if (!segments.length) return hostname.replace(/^www\./, "");
    if (segments.length > 1) return segments.join("/");
    return segments[0].startsWith("@") ? segments[0] : `@${segments[0]}`;
  } catch {
    return "";
  }
}
