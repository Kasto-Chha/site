// The footer has no "Our Channels" column and the niche channels show nowhere
// until one has real posts. Source-level checks, like the other page tests.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CHANNELS, SOCIALS, liveLinks } from "../lib/channels.js";

const home = readFileSync(new URL("../app/HomeClient.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("no niche channel is listed, so none reaches the footer, contact page or sameAs", () => {
  assert.deepEqual(CHANNELS, []);
  assert.deepEqual(liveLinks(CHANNELS), []);
});

test("the main accounts are still listed", () => {
  const labels = SOCIALS.map((social) => social.label);
  for (const label of ["Instagram", "Facebook", "TikTok", "YouTube"]) assert.ok(labels.includes(label));
});

test("the footer has no Our Channels column", () => {
  assert.doesNotMatch(home, /Our Channels/);
  assert.doesNotMatch(home, /footerChannels|FOOTER_CHANNEL_ORDER/);
  assert.equal((home.match(/title: "/g) || []).length >= 3, true);
});

test("the footer grid has four columns on desktop and three link columns on a tablet", () => {
  const desktop = css.match(/\.foot-grid\{[^}]*grid-template-columns:([^;]+);/);
  assert.ok(desktop, "desktop .foot-grid rule");
  assert.match(desktop[1], /^minmax\(240px,1\.5fr\) repeat\(3,minmax\(140px,1fr\)\)$/);
  assert.match(css, /\.foot-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:32px 28px/);
});
