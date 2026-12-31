// A reply written while signed out is posted for the person once they have signed in. The reply box used to keep their words
// afterwards, so a second press of Post sent the same reply twice. Source-level checks, like the other page tests.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const thread = readFileSync(new URL("../app/discussions/[slug]/ThreadClient.js", import.meta.url), "utf8");
const topic = readFileSync(new URL("../app/components/TopicThread.js", import.meta.url), "utf8");

test("a reply posted for someone who just signed in tells the reply box to empty", () => {
  assert.match(thread, /setQueuedReplyPosts\(\(count\) => count \+ 1\)/);
  assert.match(thread, /queuedReplyPosts=\{queuedReplyPosts\}/);
  assert.match(topic, /queuedReplyPosts = 0/);
  assert.match(topic, /setReplyText\(""\);\s*setReplyVerdict\(""\);\s*setKeptNote\(false\);\s*\}, \[queuedReplyPosts\]\)/);
});

test("while that reply is on its way, pressing Post again does not send it twice", () => {
  assert.match(thread, /const queuedReplyInFlight = useRef\(false\)/);
  assert.match(thread, /if \(!isQueued && queuedReplyInFlight\.current\) return \{ ok: false \};/);
  assert.match(thread, /queuedReplyInFlight\.current = true;/);
  assert.match(thread, /queuedReplyInFlight\.current = false;/);
});

test("the queued post itself is not blocked by the guard", () => {
  assert.match(thread, /submitReply\(topicItem, \{ summary, verdict \}, true\)/);
});
