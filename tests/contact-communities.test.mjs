// The contact page's "Follow our communities" cards: the four main accounts,
// in the order the footer lists them. Source-level check, like the page tests.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { SOCIALS, channelHandle } from "../lib/channels.js";

const page = readFileSync(new URL("../app/contact/page.js", import.meta.url), "utf8");

test("the contact page shows Instagram, Facebook, TikTok and YouTube", () => {
  assert.match(page, /const BRAND_CARDS = \["Instagram", "Facebook", "TikTok", "YouTube"\]/);
});

test("each of those four has a real link and a readable handle", () => {
  for (const label of ["Instagram", "Facebook", "TikTok", "YouTube"]) {
    const social = SOCIALS.find((item) => item.label === label);
    assert.ok(social && social.url.startsWith("https://"), `${label} has a link`);
    assert.match(channelHandle(social.url), /^@\w+/, `${label} has a handle`);
  }
});
