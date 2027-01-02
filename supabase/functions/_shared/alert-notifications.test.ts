import test from "node:test";
import assert from "node:assert/strict";
import {
  allowedAlertLocales,
  buildSafeAlertPushNotification,
  dispatchAlertNotifications,
  EXPO_PUSH_ENDPOINT,
  foldForSearch,
  isAlertWithinRecencyWindow,
  isExpoPushToken,
  keywordMatchesText,
  matchesAlertForSubscription,
  normalizeDispatchableAlert,
  normalizeStoredSubscription,
  riskMatchesImportance,
  validateSubscriptionPayload,
  type AlertPreferences,
  type AlertRisk,
} from "./alert-notifications";

const TOKEN = "ExponentPushToken[abcDEF1234567890_-xyz]";
const NOW_MS = Date.parse("2027-01-02T12:00:00.000Z");

function prefs(overrides: Partial<AlertPreferences> = {}): AlertPreferences {
  return {
    enabled: true,
    regions: ["BE"],
    topics: ["phishing", "data_breach", "banking", "delivery", "outage", "other"],
    importance: "all",
    keywords: [],
    ...overrides,
  };
}

const baseAlert = {
  id: "alert-1",
  title: "Phishing via https://evil-bank.top/login",
  summary: "Bezoek www.fake-site.be of meld je aan op phishing.nl/reset. Blijf alert en deel nooit codes of wachtwoorden.",
  tag: "Phishing",
  risk: "high_risk",
  category: "banking",
  source: "FSMA",
  source_url: "https://www.fsma.be/fr/warnings/example",
  country: "BE",
  locale: "fr",
  created_at: "2027-01-02T10:00:00.000Z",
  published: true,
};

function tokenFor(index: number): string {
  return `ExponentPushToken[token_${String(index).padStart(4, "0")}_abcdefgh]`;
}

test("validateSubscriptionPayload accepts subscribe/unsubscribe and normalizes fields", () => {
  const subscribe = validateSubscriptionPayload({
    action: "subscribe",
    token: `  ${TOKEN}  `,
    platform: "android",
    locale: "fr",
    preferences: {
      enabled: true,
      regions: ["BE", "LU", "BE"],
      topics: ["phishing", "banking"],
      importance: "important",
      keywords: [" kbc ", "", "kbc", "  ", "Card Stop"],
    },
  });
  assert.equal(subscribe.ok, true);
  if (subscribe.ok && subscribe.value.action === "subscribe") {
    assert.equal(subscribe.value.token, TOKEN);
    assert.equal(subscribe.value.platform, "android");
    assert.equal(subscribe.value.locale, "fr");
    assert.deepEqual(subscribe.value.preferences.regions, ["BE", "LU"]);
    assert.deepEqual(subscribe.value.preferences.topics, ["phishing", "banking"]);
    assert.deepEqual(subscribe.value.preferences.keywords, ["kbc", "Card Stop"]);
  }

  const unsubscribe = validateSubscriptionPayload({ action: "unsubscribe", token: TOKEN, extra: true });
  assert.deepEqual(unsubscribe, { ok: true, value: { action: "unsubscribe", token: TOKEN } });

  assert.equal(isExpoPushToken("ExpoPushToken[abcdefgh]"), true);
  assert.equal(isExpoPushToken("ExponentPushToken[abcdefg]"), false);
  assert.equal(isExpoPushToken("ExponentPushToken[bad token]"), false);
  assert.equal(isExpoPushToken("ExponentPushToken[12345678] trailing"), false);
  assert.equal(isExpoPushToken("ExponentPushToken[\n12345678]"), false);
  assert.equal(isExpoPushToken(`ExponentPushToken[${'a'.repeat(129)}]`), false);
});

test("validateSubscriptionPayload rejects invalid tokens, fields, and oversized values", () => {
  const valid = {
    action: "subscribe",
    token: TOKEN,
    platform: "ios",
    locale: "nl",
    preferences: prefs(),
  };
  const invalidCases: unknown[] = [
    null,
    [],
    { ...valid, action: "update" },
    { ...valid, token: "not-a-token" },
    { ...valid, token: 123 },
    { ...valid, platform: "web" },
    { ...valid, platform: undefined },
    { ...valid, locale: "es" },
    { ...valid, preferences: undefined },
    { ...valid, preferences: { ...prefs(), enabled: "yes" } },
    { ...valid, preferences: { ...prefs(), regions: ["DE"] } },
    { ...valid, preferences: { ...prefs(), regions: "BE" } },
    { ...valid, preferences: { ...prefs(), topics: ["phishing", "spam"] } },
    { ...valid, preferences: { ...prefs(), importance: "medium" } },
    { ...valid, preferences: { ...prefs(), keywords: "kbc" } },
    { ...valid, preferences: { ...prefs(), keywords: ["kbc", 5] } },
    { ...valid, preferences: { ...prefs(), keywords: Array.from({ length: 301 }, (_, i) => `kw${i}`) } },
    { action: "unsubscribe" },
  ];
  for (const item of invalidCases) {
    const result = validateSubscriptionPayload(item);
    assert.equal(result.ok, false, `expected invalid: ${JSON.stringify(item)}`);
    if (!result.ok) {
      assert.equal(result.status, 400);
      assert.equal(result.error, "invalid_input");
    }
  }

  const longKeyword = validateSubscriptionPayload({
    ...valid,
    preferences: { ...prefs(), keywords: ["x".repeat(81)] },
  });
  assert.equal(longKeyword.ok, false);
  if (!longKeyword.ok) {
    assert.equal(longKeyword.status, 400);
    assert.equal(longKeyword.error, "payload_too_large");
  }

  const longToken = validateSubscriptionPayload({ ...valid, token: "a".repeat(200) });
  assert.equal(longToken.ok, false);
  if (!longToken.ok) assert.equal(longToken.error, "payload_too_large");

  // Organization selection expands into a large keyword list on the client.
  const manyKeywords = validateSubscriptionPayload({
    ...valid,
    preferences: {
      ...prefs(),
      keywords: Array.from({ length: 272 }, (_, i) => `organization keyword ${i}`),
    },
  });
  assert.equal(manyKeywords.ok, true);
});

test("allowedAlertLocales matches the client DB locale fallback map", () => {
  assert.deepEqual(allowedAlertLocales("BE", "nl"), ["nl"]);
  assert.deepEqual(allowedAlertLocales("BE", "fr"), ["fr"]);
  assert.deepEqual(allowedAlertLocales("BE", "en"), ["en"]);
  assert.deepEqual(allowedAlertLocales("BE", "de"), ["nl"]);
  assert.deepEqual(allowedAlertLocales("NL", "nl"), ["nl"]);
  assert.deepEqual(allowedAlertLocales("NL", "fr"), ["nl"]);
  assert.deepEqual(allowedAlertLocales("NL", "de"), ["nl"]);
  assert.deepEqual(allowedAlertLocales("LU", "de"), ["de", "en"]);
  assert.deepEqual(allowedAlertLocales("LU", "en"), ["en"]);
  assert.deepEqual(allowedAlertLocales("LU", "fr"), ["fr", "en"]);
  assert.deepEqual(allowedAlertLocales("LU", "nl"), ["fr", "en"]);
});

test("matchesAlertForSubscription enforces enabled, region, locale, topic, importance, and keywords", () => {
  const subscriber = { locale: "fr" as const, preferences: prefs() };
  assert.equal(matchesAlertForSubscription(baseAlert, subscriber), true);
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ enabled: false }) }),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ regions: ["NL"] }) }),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ regions: [] }) }),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ topics: ["delivery"] }) }),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ topics: [] }) }),
    false,
  );

  // Locale mapping prevents duplicate notifications for other language variants.
  assert.equal(matchesAlertForSubscription({ ...baseAlert, locale: "nl" }, subscriber), false);
  assert.equal(matchesAlertForSubscription({ ...baseAlert, locale: "en" }, { locale: "en", preferences: prefs() }), true);
  assert.equal(matchesAlertForSubscription({ ...baseAlert, locale: "nl" }, { locale: "de", preferences: prefs() }), true);
  assert.equal(matchesAlertForSubscription({ ...baseAlert, locale: "fr" }, { locale: "de", preferences: prefs() }), false);
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "fr" },
      { locale: "nl", preferences: prefs({ regions: ["LU"] }) },
    ),
    true,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "en" },
      { locale: "en", preferences: prefs({ regions: ["LU"] }) },
    ),
    true,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "fr" },
      { locale: "en", preferences: prefs({ regions: ["LU"] }) },
    ),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "de" },
      { locale: "de", preferences: prefs({ regions: ["LU"] }) },
    ),
    true,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "en" },
      { locale: "de", preferences: prefs({ regions: ["LU"] }) },
    ),
    true,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "fr" },
      { locale: "de", preferences: prefs({ regions: ["LU"] }) },
    ),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "LU", locale: "de" },
      { locale: "nl", preferences: prefs({ regions: ["LU"] }) },
    ),
    false,
  );
  assert.equal(
    matchesAlertForSubscription(
      { ...baseAlert, country: "NL", locale: "nl" },
      { locale: "fr", preferences: prefs({ regions: ["NL"] }) },
    ),
    true,
  );

  // Empty keywords impose no keyword restriction.
  assert.equal(matchesAlertForSubscription(baseAlert, subscriber), true);
  assert.equal(
    matchesAlertForSubscription(baseAlert, { locale: "fr", preferences: prefs({ keywords: ["card stop"] }) }),
    false,
  );
});

test("importance maps all, important, and critical risk levels", () => {
  const risks: AlertRisk[] = ["low", "caution", "suspicious", "high_risk"];
  const expected: Record<string, Record<string, boolean>> = {
    all: { low: true, caution: true, suspicious: true, high_risk: true },
    important: { low: false, caution: false, suspicious: true, high_risk: true },
    critical: { low: false, caution: false, suspicious: false, high_risk: true },
  };
  for (const importance of ["all", "important", "critical"] as const) {
    for (const risk of risks) {
      assert.equal(riskMatchesImportance(risk, importance), expected[importance][risk]);
      assert.equal(
        matchesAlertForSubscription(
          { ...baseAlert, risk },
          { locale: "fr", preferences: prefs({ importance }) },
        ),
        expected[importance][risk],
      );
    }
  }
});

test("keyword matching folds accents, respects word boundaries, and scans all alert fields", () => {
  assert.equal(foldForSearch("Hameçonnage Café"), "hameconnage cafe");
  assert.equal(keywordMatchesText("hameconnage", "Hameçonnage : fausse banque"), true);
  assert.equal(keywordMatchesText("cafe", "Café phishing"), true);
  assert.equal(keywordMatchesText("bank", "Uw bankrekening is geblokkeerd"), false);
  assert.equal(keywordMatchesText("bank", "Uw bank is geblokkeerd"), true);
  assert.equal(keywordMatchesText("bank", "internetbankieren is veilig"), false);
  assert.equal(keywordMatchesText("bank", "https://www.bank.be/login"), true);
  assert.equal(keywordMatchesText("kbc", "https://www.kbc.be/login"), true);
  assert.equal(keywordMatchesText("e-mail", "Valse e-mail van de bank"), true);
  assert.equal(keywordMatchesText("e-mail", "Valse e-mailing"), false);
  assert.equal(keywordMatchesText("c++", "C++ scam"), true);
  assert.equal(keywordMatchesText("   ", "anything"), false);

  const alert = {
    ...baseAlert,
    title: "Hameçonnage : fausse banque",
    summary: "Ne cliquez pas sur ce lien.",
    tag: "Alerte",
    source: "Safeonweb",
    source_url: "https://www.safeonweb.be/fr/actualites/kbc",
  };
  const matchWith = (keywords: string[]) =>
    matchesAlertForSubscription(alert, { locale: "fr", preferences: prefs({ keywords }) });
  assert.equal(matchWith(["hameconnage"]), true);
  assert.equal(matchWith(["banque"]), true);
  assert.equal(matchWith(["safeonweb"]), true);
  assert.equal(matchWith(["alerte"]), true);
  assert.equal(matchWith(["kbc"]), true);
  assert.equal(matchWith(["phishing"]), false);
  assert.equal(matchWith(["inconnu", "banque"]), true);
  assert.equal(matchWith(["inconnu"]), false);
});

test("normalizes stored subscriptions and legacy rows safely", () => {
  const legacy = normalizeStoredSubscription({ token: TOKEN, enabled: true, locale: "fr", preferences: {} });
  assert.ok(legacy);
  assert.equal(legacy.platform, "ios");
  assert.equal(legacy.locale, "fr");
  assert.equal(legacy.preferences.enabled, true);
  assert.deepEqual(legacy.preferences.regions, ["BE", "NL", "LU"]);
  assert.equal(legacy.preferences.topics.length, 6);
  assert.equal(legacy.preferences.importance, "all");
  assert.deepEqual(legacy.preferences.keywords, []);

  const explicitEmpty = normalizeStoredSubscription({
    token: TOKEN,
    platform: "android",
    enabled: true,
    locale: "de",
    preferences: {
      enabled: true,
      regions: [],
      topics: ["banking", "invalid"],
      importance: "critical",
      keywords: [" kbc ", "", 5, "kbc"],
    },
  });
  assert.ok(explicitEmpty);
  assert.equal(explicitEmpty.platform, "android");
  assert.deepEqual(explicitEmpty.preferences.regions, []);
  assert.deepEqual(explicitEmpty.preferences.topics, ["banking"]);
  assert.deepEqual(explicitEmpty.preferences.keywords, ["kbc"]);

  assert.equal(normalizeStoredSubscription({ ...legacy, enabled: false }), null);
  assert.equal(
    normalizeStoredSubscription({ token: TOKEN, enabled: true, locale: "fr", preferences: { enabled: false } }),
    null,
  );
  assert.equal(normalizeStoredSubscription({ token: "bad", enabled: true, locale: "fr" }), null);
  assert.equal(normalizeStoredSubscription({ token: TOKEN, enabled: true, locale: "es" }), null);
});

test("normalizeDispatchableAlert filters quality and recency uses a 30-day window", () => {
  const alert = normalizeDispatchableAlert(baseAlert);
  assert.ok(alert);
  assert.equal(alert.published, true);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, published: false }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, id: "" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, title: " " }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, summary: "" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, risk: "extreme" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, category: "spam" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, country: "FR" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, locale: "es" }), null);
  assert.equal(normalizeDispatchableAlert({ ...baseAlert, created_at: "not-a-date" }), null);

  assert.equal(isAlertWithinRecencyWindow(new Date(NOW_MS - 29 * 86_400_000).toISOString(), NOW_MS), true);
  assert.equal(isAlertWithinRecencyWindow(new Date(NOW_MS - 30 * 86_400_000).toISOString(), NOW_MS), true);
  assert.equal(isAlertWithinRecencyWindow(new Date(NOW_MS - 30 * 86_400_000 - 1).toISOString(), NOW_MS), false);
  assert.equal(isAlertWithinRecencyWindow(new Date(NOW_MS + 1).toISOString(), NOW_MS), false);
  assert.equal(isAlertWithinRecencyWindow("invalid", NOW_MS), false);
});

test("buildSafeAlertPushNotification strips URLs, truncates body, and uses a safe payload", () => {
  const payload = buildSafeAlertPushNotification(baseAlert);
  assert.doesNotMatch(payload.title, /https?:|www\.|evil-bank\.top/i);
  assert.doesNotMatch(payload.body, /https?:|www\.|fake-site\.be|phishing\.nl/i);
  assert.equal("url" in payload, false);
  assert.equal("sourceUrl" in payload, false);
  assert.equal("attachment" in payload, false);
  assert.deepEqual(payload.data, { url: "/alerts", alertId: "alert-1" });
  assert.equal(payload.channelId, "alerts");

  const long = buildSafeAlertPushNotification({
    ...baseAlert,
    summary: "Oplichters sturen valse berichten over geblokkeerde rekeningen ".repeat(8),
  });
  assert.ok(long.body.length <= 160, `body length was ${long.body.length}`);
  assert.ok(long.body.endsWith("…"));

  const edge = buildSafeAlertPushNotification({
    ...baseAlert,
    title: "Pas op voor bit.ly/phish en evil.cfd",
    summary: "Mail naar verdacht@safeonweb.be of bekijk example.community voor meer info.",
  });
  assert.doesNotMatch(edge.title, /bit\.ly|evil\.cfd/i);
  assert.match(edge.body, /verdacht@safeonweb\.be/);
  assert.match(edge.body, /example\.community/);
});

type RecordedCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
};

function mockFetcher(
  tokenRows: unknown[],
  expoResponder?: (batch: Array<Record<string, unknown>>) => Response,
) {
  const calls: RecordedCall[] = [];
  const fetcher = (async (input: unknown, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ url, method, headers: init?.headers ?? {}, body: init?.body });
    if (url.includes("/rest/v1/push_tokens?select=")) {
      return new Response(JSON.stringify(tokenRows), { status: 200 });
    }
    if (url === EXPO_PUSH_ENDPOINT) {
      const batch = JSON.parse(init?.body ?? "[]") as Array<Record<string, unknown>>;
      if (expoResponder) return expoResponder(batch);
      return new Response(JSON.stringify({ data: batch.map(() => ({ status: "ok", id: "ticket-1" })) }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (method === "DELETE") return new Response(null, { status: 204 });
    return new Response("unexpected", { status: 500 });
  }) as unknown as typeof fetch;
  return { fetcher, calls };
}

test("dispatch sends only new recent matching alerts, caps 3 per token, and safe payloads", async () => {
  const frAlert = (id: string, minutesAgo: number, overrides: Record<string, unknown> = {}) => ({
    ...baseAlert,
    id,
    created_at: new Date(NOW_MS - minutesAgo * 60_000).toISOString(),
    ...overrides,
  });
  const inserted = [
    frAlert("a1", 360),
    frAlert("a2", 300),
    frAlert("a3", 240),
    frAlert("a4", 180),
    frAlert("a5", 120),
    frAlert("old", 31 * 24 * 60),
    frAlert("future", -5),
    frAlert("draft", 60, { published: false }),
    frAlert("delivery", 60, { category: "delivery" }),
  ];
  const { fetcher, calls } = mockFetcher([
    {
      token: tokenFor(1),
      platform: "ios",
      locale: "fr",
      enabled: true,
      preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
    },
    {
      token: tokenFor(2),
      platform: "android",
      locale: "nl",
      enabled: true,
      preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
    },
    {
      token: tokenFor(3),
      platform: "ios",
      locale: "fr",
      enabled: false,
      preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
    },
  ]);
  const summary = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: inserted,
    nowMs: NOW_MS,
    fetcher,
  });

  assert.equal(summary.newAlerts, 8);
  assert.equal(summary.eligibleAlerts, 6);
  assert.equal(summary.enabledTokens, 2);
  assert.equal(summary.matchedTokens, 1);
  assert.equal(summary.queuedMessages, 3);
  assert.equal(summary.batches, 1);
  assert.equal(summary.ticketsOk, 3);
  assert.equal(summary.ticketsError, 0);
  assert.equal(summary.removedTokens, 0);
  assert.equal(summary.skipReason, null);

  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/rest\/v1\/push_tokens\?select=.*enabled=eq\.true/);
  assert.equal(calls[0].headers.apikey, "service-role-test");
  assert.equal(calls[0].headers.Authorization, "Bearer service-role-test");
  assert.equal(calls[1].url, EXPO_PUSH_ENDPOINT);
  assert.equal(calls[1].method, "POST");
  const messages = JSON.parse(calls[1].body ?? "[]") as Array<Record<string, unknown>>;
  assert.equal(messages.length, 3);
  assert.deepEqual(messages.map((message) => message.to), [tokenFor(1), tokenFor(1), tokenFor(1)]);
  assert.deepEqual(messages.map((message) => (message.data as Record<string, unknown>).alertId), ["a5", "a4", "a3"]);
  for (const message of messages) {
    assert.equal(message.channelId, "alerts");
    assert.deepEqual(message.data, { url: "/alerts", alertId: message.data && (message.data as Record<string, unknown>).alertId });
    assert.doesNotMatch(String(message.title), /https?:|www\./i);
    assert.doesNotMatch(String(message.body), /https?:|www\.|fake-site\.be|phishing\.nl/i);
    assert.equal("url" in message, false);
    assert.equal("sourceUrl" in message, false);
  }
});

test("dispatch removes tokens whose Expo ticket is DeviceNotRegistered", async () => {
  const { fetcher, calls } = mockFetcher(
    [{
      token: tokenFor(1),
      platform: "ios",
      locale: "fr",
      enabled: true,
      preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
    }],
    (batch) =>
      new Response(
        JSON.stringify({
          data: batch.map(() => ({
            status: "error",
            message: "Device is not registered",
            details: { error: "DeviceNotRegistered" },
          })),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  );
  const summary = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher,
  });
  assert.equal(summary.queuedMessages, 1);
  assert.equal(summary.ticketsError, 1);
  assert.equal(summary.removedTokens, 1);
  const deleteCall = calls.find((call) => call.method === "DELETE");
  assert.ok(deleteCall);
  assert.equal(
    deleteCall!.url,
    `https://example.supabase.co/rest/v1/push_tokens?token=eq.${encodeURIComponent(tokenFor(1))}`,
  );
  assert.equal(deleteCall!.headers.Authorization, "Bearer service-role-test");
});

test("dispatch batches Expo requests at 100 messages", async () => {
  const tokens = Array.from({ length: 101 }, (_, index) => ({
    token: tokenFor(index),
    platform: "ios",
    locale: "fr",
    enabled: true,
    preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
  }));
  const { fetcher, calls } = mockFetcher(tokens);
  const summary = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher,
  });
  assert.equal(summary.queuedMessages, 101);
  assert.equal(summary.batches, 2);
  assert.equal(summary.ticketsOk, 101);
  const expoCalls = calls.filter((call) => call.url === EXPO_PUSH_ENDPOINT);
  assert.equal(expoCalls.length, 2);
  const sizes = expoCalls.map((call) => (JSON.parse(call.body ?? "[]") as unknown[]).length);
  assert.deepEqual(sizes, [100, 1]);
});

test("dispatch stays resilient when no eligible alerts, tokens fail, or Expo fails", async () => {
  let fetchCalls = 0;
  const countingFetcher = (async () => {
    fetchCalls++;
    return new Response("unexpected", { status: 500 });
  }) as unknown as typeof fetch;

  const noAlerts = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [
      { ...baseAlert, created_at: new Date(NOW_MS - 31 * 86_400_000).toISOString() },
      { ...baseAlert, published: false },
    ],
    nowMs: NOW_MS,
    fetcher: countingFetcher,
  });
  assert.equal(noAlerts.skipReason, "no_eligible_alerts");
  assert.equal(fetchCalls, 0);

  const tokenFailureFetcher = (async () => new Response("boom", { status: 500 })) as unknown as typeof fetch;
  const tokenFailure = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher: tokenFailureFetcher,
  });
  assert.equal(tokenFailure.skipReason, "token_fetch_failed");

  const throwingTokensFetcher = (async () => {
    throw new Error("network down");
  }) as unknown as typeof fetch;
  const tokenThrow = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher: throwingTokensFetcher,
  });
  assert.equal(tokenThrow.skipReason, "token_fetch_failed");

  const tokenRows = [{
    token: tokenFor(1),
    platform: "ios",
    locale: "fr",
    enabled: true,
    preferences: prefs({ regions: ["BE"], topics: ["banking"] }),
  }];
  const { fetcher: expo500 } = mockFetcher(tokenRows, () => new Response("upstream error", { status: 500 }));
  const failedExpo = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher: expo500,
  });
  assert.equal(failedExpo.failedBatches, 1);
  assert.equal(failedExpo.removedTokens, 0);

  const { fetcher: expoBadJson } = mockFetcher(tokenRows, () => new Response("not-json", { status: 200 }));
  const badJson = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher: expoBadJson,
  });
  assert.equal(badJson.failedBatches, 1);

  const { fetcher: noMatch } = mockFetcher([{
    token: tokenFor(1),
    platform: "ios",
    locale: "fr",
    enabled: true,
    preferences: prefs({ regions: ["NL"], topics: ["banking"] }),
  }]);
  const noMatchSummary = await dispatchAlertNotifications({
    supabaseUrl: "https://example.supabase.co",
    serviceRoleKey: "service-role-test",
    insertedAlerts: [{ ...baseAlert, created_at: "2027-01-02T10:00:00.000Z" }],
    nowMs: NOW_MS,
    fetcher: noMatch,
  });
  assert.equal(noMatchSummary.skipReason, "no_matching_alerts");
  assert.equal(noMatchSummary.queuedMessages, 0);
});