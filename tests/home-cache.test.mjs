// The homepage keeps one saved copy of what every visitor sees, and this is what
// that copy must and must not do:
//   - a read that fails is never saved, and an expired copy whose refresh fails
//     is kept rather than replaced by a gap;
//   - with no copy at all and the database down the page still opens;
//   - a person's own votes and the trending searches are not inside it, so a
//     deleted chat still takes its search off the homepage straight away;
//   - anything that changes the homepage drops it.
//
// The stand-in for next/cache (tests/support/stubs/next-cache.mjs) follows what
// Next 14.2 really does with unstable_cache; that was checked against a running
// copy of the site, see the note at the top of that file.

import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { forgetSavedCopies, settleSavedCopies } from "next/cache";
import { setup, teardown, resetState, state, db, chat } from "./support/harness.js";
import { readStrictly } from "../lib/strictReads.js";

let getHomeData;
let getTrendingTopics;
let getLiveSiteStats;
let getActiveBusinessMap;
let DELETE;

before(async () => {
  await setup();
  ({ getHomeData, getTrendingTopics, getLiveSiteStats } = await import("../lib/supabase/queries.js"));
  ({ getActiveBusinessMap } = await import("../lib/sync/merchants.js"));
  ({ DELETE } = await import("../app/api/chat/history/route.js"));
});
after(() => teardown());

const START = Date.UTC(2026, 11, 31, 12, 0, 0);
const MINUTE = 60 * 1000;

beforeEach(() => {
  resetState();
  forgetSavedCopies();
  db.withDiscussionThreads = true;
  state().savedCopies = true;
  state().now = START;
});

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const trendingTitle = (home) => home.trending[0]?.title ?? null;
const setTrending = (title) => {
  db.tables.trending_topics.length = 0;
  db.tables.trending_topics.push({ id: "t-1", title, rank: 1 });
};
const later = (ms) => {
  state().now += ms;
};

// Swallows the failure lines the code logs on purpose, and hands them back.
function captureErrors() {
  const original = console.error;
  const lines = [];
  console.error = (...args) => lines.push(args.map(String).join(" "));
  return {
    lines,
    stop: () => {
      console.error = original;
    }
  };
}

// --------------------------------------------------------------------------
// Saving, and keeping the last good copy
// --------------------------------------------------------------------------

test("the second visit within the minute is served from the saved copy", async () => {
  setTrending("Old");
  assert.equal(trendingTitle(await getHomeData(null)), "Old");

  setTrending("New");
  later(30 * 1000);
  assert.equal(trendingTitle(await getHomeData(null)), "Old", "still the copy, not a new read");
});

test("after a minute the first visit still gets the old copy, and the next one the new", async () => {
  setTrending("Old");
  await getHomeData(null);
  setTrending("New");

  later(61 * 1000);
  assert.equal(trendingTitle(await getHomeData(null)), "Old");
  await settleSavedCopies();
  assert.equal(trendingTitle(await getHomeData(null)), "New");
});

test("a failed refresh keeps the last good copy, and a recovered database replaces it", async () => {
  setTrending("Old");
  const first = await getHomeData(null);
  setTrending("New");
  db.failReadsFrom = "trending_topics";
  const errors = captureErrors();
  try {
    later(2 * MINUTE);
    assert.deepEqual(await getHomeData(null), first, "the expired copy is served while the refresh runs");
    await settleSavedCopies();
    assert.ok(errors.lines.some((line) => line.includes("revalidating cache")), "the refresh did fail");

    assert.deepEqual(await getHomeData(null), first, "the failure saved no gap over it");
  } finally {
    errors.stop();
  }

  db.failReadsFrom = null;
  await getHomeData(null);
  await settleSavedCopies();
  assert.equal(trendingTitle(await getHomeData(null)), "New");
});

test("a failed statistic or a failed business lookup is not saved either", async () => {
  setTrending("Old");
  db.tables.user_votes.push({ id: "v-1", user_id: "u", target_type: "trending", target_id: "t-1", value: "yes" });
  const first = await getHomeData(null);
  assert.equal(first.stats.find((stat) => stat.id === "stat-votes").value, "1");

  const errors = captureErrors();
  try {
    for (const table of ["user_votes", "sync_merchants"]) {
      db.failReadsFrom = table;
      later(2 * MINUTE);
      assert.deepEqual(await getHomeData(null), first, table);
      await settleSavedCopies();
      assert.deepEqual(await getHomeData(null), first, `${table}: nothing empty was saved`);
    }
  } finally {
    errors.stop();
  }
});

// --------------------------------------------------------------------------
// With no copy at all
// --------------------------------------------------------------------------

test("with no saved copy and the database down, the page still opens, and nothing empty is saved", async () => {
  db.failReadsFrom = "trending_topics";
  setTrending("Real");
  const errors = captureErrors();
  let down;
  try {
    down = await getHomeData(null);
  } finally {
    errors.stop();
  }
  assert.deepEqual(down.trending, [], "the gap the homepage always showed when the database was out");
  assert.ok(Array.isArray(down.reviews) && Array.isArray(down.questions) && down.businesses);
  assert.ok(errors.lines.some((line) => line.includes("no saved copy")));

  db.failReadsFrom = null;
  assert.equal(trendingTitle(await getHomeData(null)), "Real", "the gap was not kept: the next visit read again");
});

test("a change that drops the copy while the database is down also leaves the page open", async () => {
  setTrending("Old");
  await getHomeData(null);
  db.failReadsFrom = "trending_topics";

  const { refreshHomeData } = await import("../lib/homeCache.js");
  refreshHomeData();

  const errors = captureErrors();
  try {
    const home = await getHomeData(null);
    assert.deepEqual(home.trending, []);
  } finally {
    errors.stop();
  }
  db.failReadsFrom = null;
  assert.equal(trendingTitle(await getHomeData(null)), "Old");
});

// --------------------------------------------------------------------------
// Only the saving reads are strict
// --------------------------------------------------------------------------

test("outside the homepage's copy the readers still fail soft, and inside it they throw", async () => {
  db.failReadsFrom = "trending_topics";
  const errors = captureErrors();
  try {
    assert.deepEqual(await getTrendingTopics(), []);
    await assert.rejects(readStrictly(() => getTrendingTopics()), /Supabase query failed/);

    db.failReadsFrom = "user_votes";
    assert.ok(Array.isArray(await getLiveSiteStats()), "stats fall back to the seeded counters");
    await assert.rejects(readStrictly(() => getLiveSiteStats()), /Live stats query failed/);

    db.failReadsFrom = "sync_merchants";
    assert.deepEqual(await getActiveBusinessMap(), {});
    await assert.rejects(readStrictly(() => getActiveBusinessMap()), /Sync active business query failed/);
  } finally {
    errors.stop();
  }
});

// --------------------------------------------------------------------------
// Not inside the copy
// --------------------------------------------------------------------------

const USER = "user_2abcTESTclerkid";
const OTHER = "user_someone_else";

test("a person's own votes are read on every visit, not saved with the rest", async () => {
  setTrending("Old");
  db.tables.user_votes.push({ id: "v-1", user_id: USER, target_type: "trending", target_id: "t-1", value: "yes" });

  assert.deepEqual((await getHomeData(USER)).trendingVotes, { "t-1": "yes" });
  assert.deepEqual((await getHomeData(OTHER)).trendingVotes, {}, "another visitor within the same minute");
  assert.deepEqual((await getHomeData(null)).trendingVotes, {});
});

test("deleting a chat takes its search off the homepage straight away, inside the minute", async () => {
  const ask = (userId) =>
    chat({ userId, body: { messages: [{ role: "user", content: "eSewa vs Khalti" }] } });
  await ask(USER);
  await ask(OTHER);
  assert.deepEqual((await getHomeData(null)).trendingSearches, ["eSewa vs Khalti"]);

  state().userId = USER;
  const response = await DELETE(
    new Request("https://kastochha.com/api/chat/history", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true })
    })
  );
  assert.equal(response.status, 200);

  later(5 * 1000);
  assert.deepEqual((await getHomeData(null)).trendingSearches, [], "one asker is not a trend");
});

test("the saved copy is trimmed for each visitor, so account ids never reach the page", () => {
  const queries = read("lib/supabase/queries.js");
  const getHome = queries.slice(queries.indexOf("export async function getHomeData"));
  assert.match(getHome, /reviews: publicPosts\(reviews, userId\)/);
  const shared = queries.slice(queries.indexOf("async function readSharedHomeData"), queries.indexOf("const cachedSharedHomeData"));
  assert.doesNotMatch(shared, /getUserVotes|getTrendingChatSearches/);
});

// --------------------------------------------------------------------------
// What drops the copy
// --------------------------------------------------------------------------

test("anything that changes the homepage drops the saved copy", () => {
  const routes = [
    "app/api/reviews/route.js",
    "app/api/reviews/[id]/route.js",
    "app/api/admin/content/[type]/route.js",
    "app/api/admin/content/[type]/[id]/route.js",
    "app/api/admin/sync/merchants/route.js",
    "app/api/admin/sync/merchants/[id]/route.js",
    "app/api/admin/sync/merchants/[id]/remove/route.js"
  ];
  for (const route of routes) assert.match(read(route), /refreshHomeData\(\)/, route);
  assert.match(read("lib/homeCache.js"), /export const HOME_DATA_TAG = "home-data";/);
});
