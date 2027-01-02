import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as inputClassifier from "../services/input-classifier";

const source = ts.transpileModule(readFileSync(new URL("./use-share-intent.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

async function createHarness(initialUrl: string | null = null) {
  const state = {
    inputs: [] as Array<{ kind: string; value: string }>,
    sources: [] as string[],
    routes: [] as string[],
  };
  const listeners = new Set<(event: { url: string }) => void>();
  const exports = {} as typeof import("./use-share-intent");
  runInNewContext(source, {
    exports, URL,
    require(name: string) {
      if (name === "react") return {
        useRef: (value: unknown) => ({ current: value }),
        useEffect: (effect: () => void) => effect(),
      };
      if (name === "expo-router") return { router: { replace: (route: string) => state.routes.push(route) } };
      if (name === "expo-linking") return {
        addEventListener: (_name: string, listener: (event: { url: string }) => void) => {
          listeners.add(listener);
          return { remove: () => listeners.delete(listener) };
        },
        getInitialURL: async () => initialUrl,
      };
      if (name === "../services/input-classifier") return inputClassifier;
      if (name === "../state/app-state") return { useAppState: () => ({
        setLinkInput: (value: string) => state.inputs.push({ kind: "link", value }),
        setPhoneNumber: (value: string) => state.inputs.push({ kind: "phone", value }),
        setMessageInput: (value: string) => state.inputs.push({ kind: "message", value }),
        setMessageSource: (value: string) => state.sources.push(value),
        setEmailHeaderInput: (value: string) => state.inputs.push({ kind: "email-header", value }),
        setScreenshotAssetFromUri: async (value: string) => { state.inputs.push({ kind: "image", value }); },
      }) };
      throw new Error(`Unexpected module ${name}`);
    },
  });
  exports.useShareIntent();
  await Promise.resolve();
  return { state, emit: (url: string) => listeners.forEach((listener) => listener({ url })) };
}

test("ordinary app deep links remain available to the router on launch and while running", async () => {
  const { state, emit } = await createHarness("klikniet://settings");
  emit("klikniet://settings");
  emit("klikniet://history");
  assert.deepEqual(state.inputs, []);
  assert.deepEqual(state.routes, []);
});

for (const parameter of ["url", "text", "uri", "imageUri"]) {
  test(`duplicate ${parameter} query values are ignored instead of reaching input handlers`, async () => {
    const url = `klikniet://share?${parameter}=first&${parameter}=second`;
    const { state, emit } = await createHarness();
    assert.doesNotThrow(() => emit(url));
    assert.deepEqual(state.inputs, []);
    assert.deepEqual(state.routes, []);
  });
}

const validShares = [
  { parameter: "url", value: "https://example.be/check?q=hello&next=é", kind: "link", route: "/link-check" },
  { parameter: "text", value: "https://example.be/check", kind: "link", route: "/link-check" },
  { parameter: "text", value: "Your parcel is waiting. Please call us.", kind: "message", route: "/message-check" },
  { parameter: "text", value: "+32 470 12 34 56", kind: "phone", route: "/number-check" },
  {
    parameter: "text",
    value: "From: Belfius <a@fake.xyz>\nAuthentication-Results: mx.example.com; spf=fail",
    kind: "email-header",
    route: "/email-header-check",
  },
  {
    parameter: "text",
    value: "From: Belfius <a@fake.xyz>\nSubject: Urgent\n\nPlease verify your card now.",
    kind: "email-header",
    route: "/email-header-check",
  },
  { parameter: "uri", value: "content://media/external/images/media/10", kind: "image", route: "/screenshot-check" },
  { parameter: "imageUri", value: "content://media/external/images/media/11", kind: "image", route: "/screenshot-check" },
  { parameter: "imageUri", value: "content://com.google.android.apps.photos.contentprovider/-1/1/content%3A%2F%2Fmedia%2Fexternal%2Fimages%2Fmedia%2F29/REQUIRE_ORIGINAL/NONE/image%2Fpng/437575954", kind: "image", route: "/screenshot-check" },
  { parameter: "url", value: "https://example.be/file%2Fname?next=a%26b", kind: "link", route: "/link-check" },
  { parameter: "text", value: "A literal 50% discount + delivery", kind: "message", route: "/message-check" },
];

for (const { parameter, value, kind, route } of validShares) {
  test(`${parameter} shares populate ${kind} input on launch and while running`, async () => {
    const url = `klikniet://share?${parameter}=${encodeURIComponent(value)}`;
    const { state, emit } = await createHarness(url);
    emit(`${url}&shareId=next`);
    assert.deepEqual(state.inputs, [{ kind, value }, { kind, value }]);
    assert.deepEqual(state.routes, [route, route]);
  });
}

test("WhatsApp chat exports and explicit source query param set message source", async () => {
  const waExport = "[12/05/2026, 14:22] Mam: Hoi mam\n[12/05/2026, 14:23] Mam: Nieuw nummer";
  const { state, emit } = await createHarness(`klikniet://share?text=${encodeURIComponent(waExport)}`);
  assert.deepEqual(state.sources, ["whatsapp"]);
  assert.deepEqual(state.routes, ["/message-check"]);
  assert.equal(state.inputs[0].kind, "message");
  assert.match(state.inputs[0].value, /Nieuw nummer/);

  emit(`klikniet://share?text=${encodeURIComponent("Verdacht bericht")}&source=whatsapp&shareId=src1`);
  assert.deepEqual(state.sources, ["whatsapp", "whatsapp"]);
});

test("duplicate events are ignored while distinct native share IDs keep identical content actionable", async () => {
  const first = "klikniet://share?text=Hello&shareId=1";
  const { state, emit } = await createHarness(first);
  emit(first);
  emit("klikniet://share?text=Hello&shareId=2");
  assert.deepEqual(state.inputs, [{ kind: "message", value: "Hello" }, { kind: "message", value: "Hello" }]);
  assert.deepEqual(state.routes, ["/message-check", "/message-check"]);
});

test("malformed app URLs do not interrupt the share listener", async () => {
  const { state, emit } = await createHarness();
  assert.doesNotThrow(() => emit("klikniet://[invalid"));
  emit("klikniet://share?text=Still-working");
  assert.deepEqual(state.inputs, [{ kind: "message", value: "Still-working" }]);
});

test("unencoded plus signs from iOS URLComponents stay intact in phone numbers and text", async () => {
  const { state, emit } = await createHarness("klikniet://share?text=+32%20470%2012%2034%2056&shareId=ios1");
  emit("klikniet://share?text=%2B32%20470%2012%2034%2056&shareId=ios2");
  emit("klikniet://share?text=50%25+bonus+a+b@example.com&shareId=ios3");
  assert.deepEqual(state.inputs, [
    { kind: "phone", value: "+32 470 12 34 56" },
    { kind: "phone", value: "+32 470 12 34 56" },
    { kind: "message", value: "50%+bonus+a+b@example.com" },
  ]);
  assert.deepEqual(state.routes, ["/number-check", "/number-check", "/message-check"]);
});
