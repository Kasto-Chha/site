// /chat, /sign-in and /sign-up are closed to crawlers, and nothing that should be found is closed by accident.

import test from "node:test";
import assert from "node:assert/strict";

test("robots.txt keeps crawlers off the chat and the sign-in and sign-up pages", async () => {
  const { GET } = await import("../app/robots.txt/route.js");
  const body = await (await GET()).text();
  assert.match(body, /^Disallow: \/chat$/m);
  assert.match(body, /^Disallow: \/sign-in$/m);
  assert.match(body, /^Disallow: \/sign-up$/m);
});

test("robots.txt still lets crawlers reach every page that should be found", async () => {
  const { GET } = await import("../app/robots.txt/route.js");
  const body = await (await GET()).text();
  assert.match(body, /^Allow: \/$/m);
  assert.match(body, /^Allow: \/api\/og$/m);
  assert.match(body, /^Sitemap: .+\/sitemap\.xml$/m);
  for (const open of ["/discussions", "/featured", "/trending", "/battle", "/about", "/_next"]) {
    assert.ok(!body.split("\n").some((line) => line === `Disallow: ${open}`), `${open} must stay open`);
  }
});
