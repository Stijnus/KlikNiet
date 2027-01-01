#!/usr/bin/env node
/**
 * Capture real screenshots of the current KlikNiet build into
 * promo-demo/remotion/public/ for the Remotion promo videos.
 *
 * Zero external dependencies — uses Google Chrome headless CDP and Node 24 globals.
 *
 * Usage:
 *   node promo-demo/capture-current-app.mjs
 *   node promo-demo/capture-current-app.mjs --skip-export
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(__dirname, "remotion", "public");
const FONTS_OUT_DIR = path.join(PUBLIC_DIR, "fonts");
const ICON_PATH = path.join(ROOT, "assets", "icon.png");

const TMP_ROOT = path.join(os.tmpdir(), "klikniet-promo-art");
const WEB_EXPORT_DIR = path.join(TMP_ROOT, "web");
const RAW_DIR = path.join(TMP_ROOT, "raw");
const CHROME_PROFILE_DIR = path.join(TMP_ROOT, "chrome-profile");

const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SKIP_EXPORT = process.argv.includes("--skip-export");

const PHONE_WIDTH_IN_VIDEO = 660;
const PHONE_VIEWPORT_H_IN_VIDEO = Math.round((PHONE_WIDTH_IN_VIDEO * 844) / 390);
const STATUS_BAR_H = 38;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
};

const FONT_FILES = {
  "PublicSans_400Regular.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/400Regular/PublicSans_400Regular.ttf"),
  "PublicSans_500Medium.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/500Medium/PublicSans_500Medium.ttf"),
  "PublicSans_600SemiBold.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/600SemiBold/PublicSans_600SemiBold.ttf"),
  "PublicSans_700Bold.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/700Bold/PublicSans_700Bold.ttf"),
  "Newsreader_400Regular_Italic.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/newsreader/400Regular_Italic/Newsreader_400Regular_Italic.ttf"),
  "Newsreader_500Medium_Italic.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/newsreader/500Medium_Italic/Newsreader_500Medium_Italic.ttf"),
  "Inter_400Regular.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf"),
  "Inter_500Medium.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf"),
  "Inter_600SemiBold.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf"),
  "Inter_700Bold.ttf": path.join(ROOT, "node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"),
};

const RENDER_PAGES = new Map();

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

function copyBrandAssets() {
  ensureDir(PUBLIC_DIR);
  ensureDir(FONTS_OUT_DIR);
  fs.copyFileSync(ICON_PATH, path.join(PUBLIC_DIR, "icon-dark.png"));
  fs.copyFileSync(ICON_PATH, path.join(PUBLIC_DIR, "icon-transparent.png"));
  for (const [name, src] of Object.entries(FONT_FILES)) {
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(FONTS_OUT_DIR, name));
    }
  }
  console.log("Copied current icon and bundled fonts into promo-demo/remotion/public/");
}

function exportWebApp() {
  if (SKIP_EXPORT && fs.existsSync(path.join(WEB_EXPORT_DIR, "index.html"))) {
    console.log("Reusing existing web export:", WEB_EXPORT_DIR);
    return;
  }
  console.log("Exporting current KlikNiet web build...");
  fs.rmSync(WEB_EXPORT_DIR, { recursive: true, force: true });
  ensureDir(WEB_EXPORT_DIR);
  execFileSync(
    "npx",
    ["expo", "export", "--platform", "web", "--output-dir", WEB_EXPORT_DIR],
    {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        EXPO_PUBLIC_APP_ENV: "production",
        EXPO_PUBLIC_USE_REMOTE: "false",
        EXPO_PUBLIC_SENTRY_DSN: "",
        EXPO_PUBLIC_WHATSAPP_BOT_NUMBER: "",
      },
    },
  );
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(reqUrl.pathname);

      if (pathname.startsWith("/__promo_render/")) {
        const html = RENDER_PAGES.get(pathname.slice("/__promo_render/".length));
        if (html !== undefined) {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(html);
          return;
        }
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      if (pathname.startsWith("/__promo_raw/")) {
        const filePath = path.join(RAW_DIR, path.basename(pathname.slice("/__promo_raw/".length)));
        if (fs.existsSync(filePath)) {
          res.writeHead(200, { "Content-Type": "image/png" });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      let filePath = path.join(WEB_EXPORT_DIR, rel);
      if (!filePath.startsWith(WEB_EXPORT_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!fs.existsSync(filePath) && !path.extname(rel)) {
        filePath = path.join(WEB_EXPORT_DIR, "index.html");
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function launchChrome() {
  fs.rmSync(CHROME_PROFILE_DIR, { recursive: true, force: true });
  ensureDir(CHROME_PROFILE_DIR);

  const proc = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-sync",
      `--user-data-dir=${CHROME_PROFILE_DIR}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsEndpoint = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for Chrome:\n${stderr}`)), 15000);
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}):\n${stderr}`));
    });
  });

  const debugBase = wsEndpoint.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const targets = await (await fetch(`${debugBase}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  return { proc, cdp };
}

async function evaluate(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`Eval error: ${res.exceptionDetails.text}`);
  }
  return res.result?.value;
}

async function setViewport(cdp, width, height, dsf = 2, mobile = true) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: dsf,
    mobile,
  });
}

function buildConfig({ theme = "light", country = "BE", language = "en" } = {}) {
  return {
    schemaVersion: 1,
    country,
    language,
    theme,
    haptics: true,
    releaseChannel: "stable",
    betaNativeBuildUrls: { ios: null, android: null },
    featureFlags: {
      enableDomainAge: true,
      enableSafeBrowsing: true,
      enableVirusTotal: true,
      enableTellows: true,
      enableEmailHeader: true,
      enableIpReputation: true,
      enableLiveAlerts: true,
      enablePushAlerts: false,
      enableShareIn: true,
      enableUniversalInput: true,
      enableScreenshotOcr: true,
      enableEmailForwarding: true,
      enableWhatsAppBot: true,
      enableNotificationScanner: true,
    },
    maintenanceMessage: null,
  };
}

async function seedStorage(cdp, baseUrl, { theme = "light", country = "BE", language = "en", onboardingDone = true } = {}) {
  const cfg = JSON.stringify(buildConfig({ theme, country, language }));
  const prefs = JSON.stringify({ theme, haptics: true, releaseChannel: "stable" });
  const prof = JSON.stringify({
    name: "",
    email: "",
    phone: "",
    avatarUri: null,
    bankName: "",
    bankPhone: "",
    trustedContactName: "",
    trustedContactPhone: "",
    familyCodeword: "",
  });

  await cdp.send("Page.navigate", { url: `${baseUrl}/favicon.ico` });
  await sleep(100);
  await evaluate(
    cdp,
    `(() => {
      localStorage.clear();
      ${onboardingDone ? `localStorage.setItem("@klikniet/onboarding-complete", "true");` : ""}
      localStorage.setItem("@klikniet/config", ${JSON.stringify(cfg)});
      localStorage.setItem("@klikniet/preferences", ${JSON.stringify(prefs)});
      localStorage.setItem("@klikniet/language", ${JSON.stringify(language)});
      localStorage.setItem("@klikniet/country", ${JSON.stringify(country)});
      localStorage.setItem("@klikniet/profile", ${JSON.stringify(prof)});
      return true;
    })()`,
  );
}

async function waitForAppReady(cdp, expectText = null) {
  const start = Date.now();
  while (Date.now() - start < 20000) {
    const state = await evaluate(
      cdp,
      `(() => {
        const text = (document.body?.innerText || "").trim();
        const ready = text.length > 20;
        const isError = text.includes("Something went wrong") && text.includes("Try again");
        const hasExpected = ${expectText ? `text.toLowerCase().includes(${JSON.stringify(expectText.toLowerCase())})` : "true"};
        return { ready, isError, hasExpected, sample: text.slice(0, 140) };
      })()`,
    );
    if (state.isError) throw new Error(`ErrorBoundary rendered: ${state.sample}`);
    if (state.ready && state.hasExpected) {
      await evaluate(cdp, `document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
      await sleep(350);
      return;
    }
    await sleep(150);
  }
  const seen = await evaluate(cdp, `(document.body?.innerText || "").slice(0, 220)`);
  throw new Error(`Timed out waiting for screen${expectText ? ` ("${expectText}")` : ""}. Saw: ${seen}`);
}

async function clickByText(cdp, text, { exact = false, timeoutMs = 6000 } = {}) {
  const start = Date.now();
  let found = null;
  while (Date.now() - start < timeoutMs) {
    found = await evaluate(
      cdp,
      `(() => {
        const target = ${JSON.stringify(text.toLowerCase())};
        const exact = ${JSON.stringify(exact)};
        const candidates = Array.from(document.querySelectorAll('[role="button"], [role="checkbox"], [role="tab"], button, a, div[tabindex="0"]'));
        const matches = candidates.filter((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width < 10 || rect.height < 10) return false;
          const raw = el.innerText || el.getAttribute("aria-label") || "";
          const txt = raw.replace(/[\\uE000-\\uF8FF]/g, "").replace(/\\s+/g, " ").trim().toLowerCase();
          return exact ? txt === target : txt.includes(target);
        });
        matches.sort((a, b) => (a.getBoundingClientRect().width * a.getBoundingClientRect().height) - (b.getBoundingClientRect().width * b.getBoundingClientRect().height));
        const el = matches[0];
        if (!el) return null;
        el.scrollIntoView({ behavior: "instant", block: "center" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`,
    );
    if (found) break;
    await sleep(150);
  }
  if (!found) throw new Error(`Could not find clickable "${text}"`);
  await sleep(100);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: found.x, y: found.y, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: found.x, y: found.y, button: "left", clickCount: 1 });
  await sleep(450);
}

async function scrollTop(cdp) {
  await evaluate(
    cdp,
    `(() => {
      document.querySelectorAll("div, main, section").forEach((el) => {
        const cs = getComputedStyle(el);
        if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollTop > 0) el.scrollTop = 0;
      });
      window.scrollTo(0, 0);
    })()`,
  );
  await sleep(180);
}

async function measureFullHeight(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const scrollers = Array.from(document.querySelectorAll("div, main, section"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 200 || r.height < 200) return false;
          const cs = getComputedStyle(el);
          return (cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 20;
        })
        .sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
      if (!scrollers[0]) return 844;
      const extra = scrollers[0].scrollHeight - scrollers[0].clientHeight;
      return Math.min(1650, Math.round(844 + extra));
    })()`,
  );
}

async function captureRaw(cdp, name) {
  const outPath = path.join(RAW_DIR, `${name}.png`);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  return outPath;
}

let renderId = 0;
async function addStatusBar(cdp, baseUrl, rawName, outName, { statusBg = "#EDF3EF", lightIcons = false } = {}) {
  const rawPath = path.join(RAW_DIR, `${rawName}.png`);
  const { width, height } = readPngSize(rawPath);
  const cssW = Math.round(width / 2);
  const cssH = Math.round(height / 2);
  const totalH = cssH + STATUS_BAR_H;
  const fg = lightIcons ? "#EDF3EF" : "#06231F";

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${cssW}px; height: ${totalH}px; overflow: hidden; background: ${statusBg}; }
  .bar {
    height: ${STATUS_BAR_H}px;
    width: 100%;
    background: ${statusBg};
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 22px 0;
    position: relative;
  }
  .time {
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
    font-size: 13.5px;
    font-weight: 600;
    letter-spacing: -0.2px;
    color: ${fg};
  }
  .island {
    position: absolute;
    left: 50%;
    top: 8px;
    transform: translateX(-50%);
    width: 104px;
    height: 25px;
    border-radius: 999px;
    background: #040A09;
  }
  .icons { display: flex; align-items: center; gap: 5px; color: ${fg}; }
  img { display: block; width: ${cssW}px; height: ${cssH}px; }
</style>
</head>
<body>
  <div class="bar">
    <span class="time">9:41</span>
    <div class="island"></div>
    <div class="icons">
      <svg width="15" height="10" viewBox="0 0 16 11" fill="currentColor">
        <rect x="0" y="7" width="2.7" height="4" rx="1"/>
        <rect x="4.2" y="5" width="2.7" height="6" rx="1"/>
        <rect x="8.4" y="2.5" width="2.7" height="8.5" rx="1"/>
        <rect x="12.6" y="0" width="2.7" height="11" rx="1"/>
      </svg>
      <svg width="14" height="10" viewBox="0 0 16 12" fill="currentColor">
        <path d="M8 9.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm-3.3-1.8a5.2 5.2 0 0 1 6.6 0l1.1-1.3a6.9 6.9 0 0 0-8.8 0l1.1 1.3ZM1.9 4.5a9.4 9.4 0 0 1 12.2 0l1.1-1.3a11.1 11.1 0 0 0-14.4 0l1.1 1.3Z"/>
      </svg>
      <svg width="22" height="10" viewBox="0 0 25 12" fill="none">
        <rect x="0.7" y="0.7" width="20.6" height="10.6" rx="3" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/>
        <rect x="2.6" y="2.5" width="16.8" height="7" rx="1.6" fill="currentColor"/>
        <path d="M23 4v4a1.8 1.8 0 0 0 0-4Z" fill="currentColor" fill-opacity="0.45"/>
      </svg>
    </div>
  </div>
  <img src="${baseUrl}/__promo_raw/${rawName}.png" alt="">
</body>
</html>`;

  const key = `s-${++renderId}.html`;
  RENDER_PAGES.set(key, html);
  try {
    await setViewport(cdp, cssW, totalH, 2, false);
    await cdp.send("Page.navigate", { url: `${baseUrl}/__promo_render/${key}` });
    await sleep(100);
    await evaluate(
      cdp,
      `Promise.all([
        document.fonts.ready,
        ...Array.from(document.images).map((i) => i.complete ? Promise.resolve() : new Promise((r) => { i.onload = r; i.onerror = r; }))
      ]).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))`,
    );
    await sleep(60);
    const outPath = path.join(PUBLIC_DIR, `${outName}.png`);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(outPath, Buffer.from(data, "base64"));
    const meta = readPngSize(outPath);
    const renderedH = Math.round(PHONE_WIDTH_IN_VIDEO * (meta.height / meta.width));
    const maxScrollPx = Math.max(0, renderedH - PHONE_VIEWPORT_H_IN_VIDEO);
    console.log(`  ${(outName + ".png").padEnd(26)} ${meta.width}x${meta.height}  ${Math.round(meta.bytes / 1024)} KB${outName.endsWith("-full") ? `  (scrollPx: ${maxScrollPx})` : ""}`);
    return { outName, width: meta.width, height: meta.height, maxScrollPx };
  } finally {
    RENDER_PAGES.delete(key);
  }
}

async function main() {
  if (!fs.existsSync(CHROME_BIN)) {
    throw new Error(`Google Chrome not found at ${CHROME_BIN}`);
  }
  copyBrandAssets();
  fs.rmSync(RAW_DIR, { recursive: true, force: true });
  ensureDir(RAW_DIR);
  exportWebApp();

  const { server, baseUrl } = await startStaticServer();
  let chrome = null;
  const jobs = [];

  try {
    chrome = await launchChrome();
    const { cdp } = chrome;

    const go = async (route, expectText = null) => {
      await setViewport(cdp, 390, 844, 2, true);
      await cdp.send("Page.navigate", { url: `${baseUrl}${route}` });
      await waitForAppReady(cdp, expectText);
    };

    const snap = async (name, opts = {}, captureFull = false) => {
      await scrollTop(cdp);
      await captureRaw(cdp, name);
      jobs.push({ rawName: name, outName: name, ...opts });
      if (captureFull) {
        const fullH = await measureFullHeight(cdp);
        if (fullH > 880) {
          await setViewport(cdp, 390, fullH, 2, true);
          await sleep(250);
          await scrollTop(cdp);
          await captureRaw(cdp, `${name}-full`);
          jobs.push({ rawName: `${name}-full`, outName: `${name}-full`, ...opts });
          await setViewport(cdp, 390, 844, 2, true);
        }
      }
    };

    console.log("Capturing raw promo screens from current build...");

    // Onboarding
    await seedStorage(cdp, baseUrl, { theme: "light", country: "BE", language: "en", onboardingDone: false });
    await go("/onboarding");
    await snap("onboarding", { statusBg: "#EDF3EF" });

    // Light BE screens
    await seedStorage(cdp, baseUrl, { theme: "light", country: "BE", language: "en", onboardingDone: true });

    await go("/", "Check first");
    await snap("home", { statusBg: "#06231F", lightIcons: true }, true);

    await go("/link-check", "Check a link");
    await clickByText(cdp, "Use example link");
    await waitForAppReady(cdp, "Check link");
    await snap("link-check", { statusBg: "#EDF3EF" });

    await clickByText(cdp, "Check link", { exact: true });
    await waitForAppReady(cdp, "Observed");
    await snap("link-result", { statusBg: "#EDF3EF" }, true);

    await go("/message-check", "Check a message");
    await clickByText(cdp, "Use example message");
    await sleep(200);
    await snap("message-check", { statusBg: "#EDF3EF" });

    await clickByText(cdp, "Analyze message");
    await waitForAppReady(cdp, "Observed");
    await snap("message-result", { statusBg: "#EDF3EF" }, true);

    await go("/number-check", "Check a phone number");
    await clickByText(cdp, "Use example number");
    await sleep(200);
    await snap("number-check", { statusBg: "#EDF3EF" });

    await clickByText(cdp, "Check number");
    await waitForAppReady(cdp, "Observed");
    await snap("number-result", { statusBg: "#EDF3EF" });

    await go("/qr-check", "QR");
    await clickByText(cdp, "Use example QR content");
    await sleep(200);
    await snap("qr-check", { statusBg: "#EDF3EF" });

    await clickByText(cdp, "Analyze QR code");
    await waitForAppReady(cdp, "Observed");
    await snap("qr-result", { statusBg: "#EDF3EF" });

    await go("/screenshot-check", "Screenshot");
    await snap("screenshot-check", { statusBg: "#EDF3EF" });

    await go("/email-header-check", "Forward");
    await snap("email-header-check", { statusBg: "#EDF3EF" });

    await go("/alerts", "Recent alerts");
    await sleep(450);
    await snap("belgium-alerts", { statusBg: "#06231F", lightIcons: true });

    await go("/family-safety", "Family safety");
    await snap("family-safety", { statusBg: "#EDF3EF" });

    await go("/quiz", "Is this legit");
    await snap("quiz", { statusBg: "#EDF3EF" });

    await go("/profiel", "Country");
    await snap("profile", { statusBg: "#EDF3EF" });

    await go("/privacy", "Your data");
    await snap("privacy", { statusBg: "#EDF3EF" });

    await go("/nood", "already clicked");
    try {
      await clickByText(cdp, "Paid or shared codes");
      await sleep(180);
      await clickByText(cdp, "Call your national card-blocking hotline");
      await sleep(180);
    } catch {
      // non-fatal
    }
    await snap("emergency", { statusBg: "#EDF3EF" }, true);

    // NL alerts
    await seedStorage(cdp, baseUrl, { theme: "light", country: "NL", language: "en", onboardingDone: true });
    await go("/alerts", "Recent alerts");
    await sleep(450);
    await snap("netherlands-alerts", { statusBg: "#06231F", lightIcons: true });

    // LU alerts
    await seedStorage(cdp, baseUrl, { theme: "light", country: "LU", language: "en", onboardingDone: true });
    await go("/alerts", "Recent alerts");
    await sleep(450);
    await snap("luxembourg-alerts", { statusBg: "#06231F", lightIcons: true });

    // Dark mode home
    await seedStorage(cdp, baseUrl, { theme: "dark", country: "BE", language: "en", onboardingDone: true });
    await go("/", "Check first");
    await snap("home-dark", { statusBg: "#06231F", lightIcons: true });

    console.log("Compositing clean full-bleed status-bar screens...");
    const results = {};
    for (const job of jobs) {
      results[job.outName] = await addStatusBar(cdp, baseUrl, job.rawName, job.outName, {
        statusBg: job.statusBg,
        lightIcons: Boolean(job.lightIcons),
      });
    }

    const scrollSummary = Object.values(results)
      .filter((r) => r.outName.endsWith("-full"))
      .map((r) => ({ file: `${r.outName}.png`, size: `${r.width}x${r.height}`, scrollPx: r.maxScrollPx }));
    console.log("\nRecommended scrollPx for Main60s.tsx:");
    console.log(JSON.stringify(scrollSummary, null, 2));
  } finally {
    chrome?.cdp?.close();
    chrome?.proc?.kill("SIGTERM");
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
