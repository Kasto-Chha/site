// How a page knows its visitor came from a business's QR hub: the hub's "Share Your Experience" swipe opens the
// discussion page with ?from=hub on the end. Only those visitors get the hub's extras (the writing box brought into
// view with the cursor in it, and the thank-you page after posting). Everyone else, a search result, a shared link, a
// link typed by hand, is not marked, and the page does exactly what it always did.
// Plain, and client-safe: it imports nothing.
export const HUB_FROM = "hub";

export function cameFromHub(search) {
  try {
    return new URLSearchParams(String(search || "")).get("from") === HUB_FROM;
  } catch {
    return false;
  }
}

// Where a hub visitor goes once their experience is posted.
export function thanksPath(businessSlug) {
  return `/hub/${encodeURIComponent(String(businessSlug || ""))}/thanks`;
}
