import { revalidateTag } from "next/cache";

// The homepage keeps one saved copy of everything it shows that is the same for
// every visitor (see getHomeData in lib/supabase/queries.js). It expires on its
// own after a minute; anything that changes what the homepage shows calls
// refreshHomeData() so the change appears on the next visit instead.
//
// Kept apart from queries.js so a route can drop the copy without loading every
// database reader.
export const HOME_DATA_TAG = "home-data";

export function refreshHomeData() {
  try {
    revalidateTag(HOME_DATA_TAG);
  } catch (error) {
    // Never let a stale-copy hiccup fail a post or an admin save; the copy expires on its own.
    console.error("Could not refresh the homepage copy:", error?.message || error);
  }
}
