// The homepage hero: no example pills, no "review platform" wording, one h1,
// and the trending searches as a top-three card. Source-level checks, the same
// way the other page tests read their files.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const home = readFileSync(new URL("../app/HomeClient.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.js", import.meta.url), "utf8");

test("the example pills under the search box are gone", () => {
  assert.doesNotMatch(home, /SEARCH_CHIPS/);
  assert.doesNotMatch(home, /chips-row/);
  assert.doesNotMatch(home, /Loksewa exam/);
  assert.doesNotMatch(css, /\.chips-row|\.chip\{/);
});

test("the homepage has exactly one h1, and it is the visible headline", () => {
  assert.equal((home.match(/<h1\b/g) || []).length, 1);
  assert.match(home, /<h1 className="hero-heading">/);
  assert.doesNotMatch(home, /className="kicker"/);
});

test("nothing on the homepage or in the page description calls KastoChha a review platform", () => {
  assert.doesNotMatch(home, /Review Platform/i);
  assert.doesNotMatch(layout, /review platform/i);
});

test("trending shows the top three, labelled 'Trending now', with a small arrow on each row", () => {
  assert.match(home, /const TRENDING_SHOWN = 3;/);
  assert.match(home, /trendingSearches\.slice\(0, TRENDING_SHOWN\)/);
  assert.match(home, /Trending now/);
  assert.doesNotMatch(css, /\.t-searches li:nth-child\(n\+4\)/);
});

test("a trending click fills the search box and uses the Go button's searching state", () => {
  assert.match(home, /input\.value = label;/);
  assert.match(home, /const goPending = searching;/);
  assert.doesNotMatch(home, /pendingSearch/);
  // Still sent as a trending click so the row can't vote for itself.
  assert.match(home, /chatHref\(label, CHAT_SOURCE\.TRENDING\)/);
});
