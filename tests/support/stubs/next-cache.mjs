// Stands in for next/cache. lib/supabase/queries.js calls unstable_noStore()
// to opt out of Next's data cache; outside a Next request there is no cache to
// opt out of, so this is a no-op.

export function unstable_noStore() {}
export function revalidatePath(path) {
  const test = globalThis.__KC_TEST__;
  if (!test) return;
  test.revalidatedPaths = [...(test.revalidatedPaths || []), path];
}

// unstable_cache. By default it is no cache at all: every call runs the function,
// because most tests care only about what the function works out and that a tag is
// dropped when it should be.
//
// A test that is about the saved copy itself turns the real behaviour on with
// state().savedCopies = true. It follows what Next 14.2 does, checked against a
// running copy of the site rather than assumed:
//   - the answer is saved as JSON, so what comes back is a copy, not the same object;
//   - a function that throws saves nothing;
//   - a copy older than `revalidate` is still returned straight away, and a new one is
//     worked out behind it for the visits after (settleSavedCopies() waits for that);
//   - if that new one throws, the old copy stays, and the failure is only logged;
//   - revalidateTag removes every copy carrying the tag, so the next call works it out
//     afresh (and throws, if the reads fail, with nothing saved to fall back on).
// The clock is state().now (milliseconds); a test moves it to expire a copy.
const saved = new Map();
let refreshing = [];

export function forgetSavedCopies() {
  saved.clear();
  refreshing = [];
}

export async function settleSavedCopies() {
  await Promise.all(refreshing);
  refreshing = [];
}

export function unstable_cache(fn, keyParts = [], options = {}) {
  const key = keyParts.join("/");
  const tags = options.tags || [];
  return async (...args) => {
    const test = globalThis.__KC_TEST__;
    if (!test?.savedCopies) return fn(...args);

    const now = test.now ?? Date.now();
    const save = (value) => saved.set(key, { json: JSON.stringify(value), at: now, tags });
    const entry = saved.get(key);

    if (entry) {
      const expired = options.revalidate !== undefined && now - entry.at >= options.revalidate * 1000;
      if (expired) {
        refreshing.push(
          Promise.resolve()
            .then(() => fn(...args))
            .then(save, (error) => console.error("revalidating cache with key:", key, error?.message || error))
        );
      }
      return JSON.parse(entry.json);
    }

    const value = await fn(...args);
    save(value);
    return JSON.parse(JSON.stringify(value));
  };
}

export function revalidateTag(tag) {
  for (const [key, entry] of saved) if (entry.tags.includes(tag)) saved.delete(key);
  const test = globalThis.__KC_TEST__;
  if (!test) return;
  test.revalidatedTags = [...(test.revalidatedTags || []), tag];
}
