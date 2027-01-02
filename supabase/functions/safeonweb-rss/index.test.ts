import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as hardening from "../_shared/hardening";

const source = ts.transpileModule(readFileSync(new URL("./index.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadHandler(fetcher: typeof fetch, runtime: Record<string, unknown> = {}) {
  let handler!: (request: Request) => Promise<Response>;
  runInNewContext(source, {
    exports: {}, Response, URL, AbortController, Error, setTimeout, clearTimeout,
    Deno: { serve: (callback: typeof handler) => { handler = callback; } },
    require: () => ({ ...hardening, log: () => {} }),
    fetch: fetcher,
    ...runtime,
  });
  return handler;
}

const rss = '<?xml version="1.0"?><rss version="2.0"><channel><item><title>Warning</title></item></channel></rss>';
const atom = '<?xml version="1.0"?><!-- official feed --><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Warning</title></entry></feed>';

test("feed proxy routes only its fixed sources and preserves RSS or Atom", async () => {
  const feeds = [
    ["", "https://news.economie.fgov.be/nl/press_releases.atom", atom, "application/atom+xml; charset=utf-8"],
    ["economie", "https://news.economie.fgov.be/nl/press_releases.atom", atom, "application/atom+xml; charset=utf-8"],
    ["afm", "https://www.afm.nl/nl-nl/rss-feed/waarschuwingen-afm", rss, "application/rss+xml; charset=utf-8"],
    ["politie", "https://rss.politie.nl/rss/algemeen/nb/alle-nieuwsberichten.xml", rss, "application/rss+xml; charset=utf-8"],
    ["bee-secure", "https://www.bee-secure.lu/fr/tag/arnaque/feed/", rss, "application/rss+xml; charset=utf-8"],
    ["ccb-nl", "https://ccb.belgium.be/nl/news.xml", rss, "application/rss+xml; charset=utf-8"],
    ["ccb-fr", "https://ccb.belgium.be/fr/news.xml", rss, "application/rss+xml; charset=utf-8"],
    ["politie-be-nl", "https://www.politie.be/5998/nl/nieuws.rss", rss, "application/rss+xml; charset=utf-8"],
    ["politie-be-fr", "https://www.politie.be/5998/fr/actualites.rss", rss, "application/rss+xml; charset=utf-8"],
  ];
  for (const [name, expectedUrl, body, contentType] of feeds) {
    const handler = loadHandler(async (url) => {
      assert.equal(url, expectedUrl);
      return new Response(body);
    });
    const response = await handler(new Request(`https://example.invalid/${name ? `?source=${name}` : ""}`));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), contentType);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.equal(response.headers.get("Cache-Control"), "public, max-age=300");
    assert.equal(await response.text(), body);
  }
});

test("unknown feed sources cannot trigger an arbitrary upstream request", async () => {
  let calls = 0;
  const handler = loadHandler(async () => { calls++; return new Response(rss); });
  for (const name of ["https://example.com/private", "toString", "__proto__", "unknown-source", ""]) {
    const response = await handler(new Request(`https://example.invalid/?source=${encodeURIComponent(name)}`));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "invalid_source");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  }
  assert.equal(calls, 0);
});

test("HTTP 200 rejection pages and invalid XML are not advertised or cached as feeds", async () => {
  for (const body of ["<html><title>Request Rejected</title></html>", "<response>Maintenance</response>", "<rss><channel>"]) {
    const response = await loadHandler(async () => new Response(body))(new Request("https://example.invalid/"));
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, "upstream_invalid_feed");
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
    assert.equal(response.headers.get("Cache-Control"), null);
  }
});

test("upstream HTTP and network failures remain CORS-readable", async () => {
  for (const [fetcher, error] of [
    [async () => new Response("Maintenance", { status: 503 }), "upstream_503"],
    [async () => { throw new Error("Network unavailable"); }, "upstream_error"],
  ] as const) {
    const response = await loadHandler(fetcher)(new Request("https://example.invalid/?source=afm"));
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error, error);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  }
});

test("upstream timeout remains active while the response body is read", async () => {
  let expire!: () => void;
  let pending = false;
  const handler = loadHandler(async (_url, init) => ({
    ok: true,
    async text() {
      assert.equal(pending, true);
      expire();
      assert.equal(init?.signal?.aborted, true);
      throw new DOMException("Body read aborted", "AbortError");
    },
  }) as Response, {
    setTimeout: (callback: () => void, milliseconds: number) => {
      assert.equal(milliseconds, 8000);
      expire = callback;
      pending = true;
      return 1;
    },
    clearTimeout: () => { pending = false; },
  });
  const response = await handler(new Request("https://example.invalid/"));
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "upstream_timeout");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(pending, false);
});

test("govcert HTML source proxies valid announcements and rejects error pages", async () => {
  const validHtml = `<html><body><a class="teaser" href="https://govcert.lu/a"><h3 class="teaser__headline">Alert</h3></a></body></html>`;
  const okHandler = loadHandler(async (url, init) => {
    assert.equal(url, "https://govcert.lu/announcements/");
    assert.equal((init?.headers as Record<string, string>)?.Accept, "text/html");
    return new Response(validHtml);
  });
  const okRes = await okHandler(new Request("https://example.invalid/?source=govcert"));
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(okRes.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(okRes.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal(await okRes.text(), validHtml);

  for (const badHtml of ["<html><title>Request Rejected</title></html>", "<html><body>Empty</body></html>"]) {
    const badRes = await loadHandler(async () => new Response(badHtml))(new Request("https://example.invalid/?source=govcert"));
    assert.equal(badRes.status, 502);
    assert.equal((await badRes.json()).error, "upstream_invalid_feed");
  }
});

test("safeonweb HTML sources proxy valid news pages and reject invalid pages", async () => {
  const validHtml = `<html><body><div class="news-content"><div class="news-title"><h2>Alert</h2></div></div></body></html>`;
  const cases = [
    ["safeonweb-nl", "https://safeonweb.be/nl/actueel"],
    ["safeonweb-fr", "https://safeonweb.be/fr/actualites"],
    ["safeonweb-en", "https://safeonweb.be/en/news"],
  ] as const;

  for (const [sourceName, expectedUrl] of cases) {
    const okHandler = loadHandler(async (url, init) => {
      assert.equal(url, expectedUrl);
      assert.equal((init?.headers as Record<string, string>)?.Accept, "text/html");
      return new Response(validHtml);
    });
    const okRes = await okHandler(new Request(`https://example.invalid/?source=${sourceName}`));
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get("Content-Type"), "text/html; charset=utf-8");
    assert.equal(okRes.headers.get("Access-Control-Allow-Origin"), "*");
    assert.equal(okRes.headers.get("Cache-Control"), "public, max-age=300");

    const badRes = await loadHandler(async () => new Response("<html><title>Request Rejected</title></html>"))(
      new Request(`https://example.invalid/?source=${sourceName}`),
    );
    assert.equal(badRes.status, 502);
    assert.equal((await badRes.json()).error, "upstream_invalid_feed");
  }
});

test("fraudehelpdesk JSON source proxies arrays and rejects invalid or non-array JSON", async () => {
  const validJson = JSON.stringify([{ id: 1, title: { rendered: "Test" }, link: "https://www.fraudehelpdesk.nl/valse-email/test/" }]);
  const okHandler = loadHandler(async (url, init) => {
    assert.equal(url, "https://www.fraudehelpdesk.nl/wp-json/wp/v2/false_email?per_page=12");
    assert.equal((init?.headers as Record<string, string>)?.Accept, "application/json");
    return new Response(validJson);
  });
  const okRes = await okHandler(new Request("https://example.invalid/?source=fraudehelpdesk"));
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("Content-Type"), "application/json; charset=utf-8");
  assert.equal(okRes.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(okRes.headers.get("Cache-Control"), "public, max-age=300");
  assert.equal(await okRes.text(), validJson);

  for (const badBody of ['{"error":"not-an-array"}', "not-json"]) {
    const badRes = await loadHandler(async () => new Response(badBody))(
      new Request("https://example.invalid/?source=fraudehelpdesk"),
    );
    assert.equal(badRes.status, 502);
    assert.equal((await badRes.json()).error, "upstream_invalid_feed");
  }
});
