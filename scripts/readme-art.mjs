#!/usr/bin/env node
/**
 * Generate README.md visual assets directly from the real KlikNiet app.
 *
 * Outputs:
 *   docs/screenshots/*.webp      Framed iPhone-style captures of real screens
 *   docs/screenshots/demo.webp   Animated end-to-end product walkthrough
 *   docs/brand/hero.png          README hero banner (2000x760)
 *   docs/brand/social-preview.png GitHub social preview card (1280x640)
 *   docs/brand/logo.png          Horizontal lockup for light backgrounds
 *   docs/brand/logo-white.png    Horizontal lockup for dark backgrounds
 *
 * Requirements:
 *   - Google Chrome installed at /Applications/Google Chrome.app
 *   - cwebp and img2webp on PATH (brew install webp)
 *   - Node.js with global fetch and WebSocket
 *
 * Usage:
 *   npm run readme:art
 *   node scripts/readme-art.mjs --skip-export   # reuse existing temp web export
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SHOTS_DIR = path.join(ROOT, "docs", "screenshots");
const BRAND_DIR = path.join(ROOT, "docs", "brand");
const ICON_PATH = path.join(ROOT, "assets", "icon.png");

const TMP_ROOT = path.join(os.tmpdir(), "klikniet-readme-art");
const WEB_EXPORT_DIR = path.join(TMP_ROOT, "web");
const RAW_DIR = path.join(TMP_ROOT, "raw");
const FRAMED_DIR = path.join(TMP_ROOT, "framed");
const DEMO_DIR = path.join(TMP_ROOT, "demo");
const CHROME_PROFILE_DIR = path.join(TMP_ROOT, "chrome-profile");

const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SKIP_EXPORT = process.argv.includes("--skip-export");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const FONT_FILES = {
  publicSans400: path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/400Regular/PublicSans_400Regular.ttf"),
  publicSans500: path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/500Medium/PublicSans_500Medium.ttf"),
  publicSans600: path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/600SemiBold/PublicSans_600SemiBold.ttf"),
  publicSans700: path.join(ROOT, "node_modules/@expo-google-fonts/public-sans/700Bold/PublicSans_700Bold.ttf"),
  newsreader400i: path.join(ROOT, "node_modules/@expo-google-fonts/newsreader/400Regular_Italic/Newsreader_400Regular_Italic.ttf"),
  newsreader500i: path.join(ROOT, "node_modules/@expo-google-fonts/newsreader/500Medium_Italic/Newsreader_500Medium_Italic.ttf"),
  inter400: path.join(ROOT, "node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf"),
  inter500: path.join(ROOT, "node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf"),
  inter600: path.join(ROOT, "node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf"),
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireBinary(bin, label) {
  try {
    execFileSync("which", [bin], { stdio: "ignore" });
  } catch {
    throw new Error(`Missing required tool: ${label} (${bin})`);
  }
}

const RENDER_PAGES = new Map();

function exportWebApp() {
  if (SKIP_EXPORT && fs.existsSync(path.join(WEB_EXPORT_DIR, "index.html"))) {
    console.log("Reusing existing offline web export:", WEB_EXPORT_DIR);
    return;
  }
  console.log("Exporting web build for README screenshots...");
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

      if (pathname.startsWith("/__readme_render/")) {
        const key = pathname.slice("/__readme_render/".length);
        const html = RENDER_PAGES.get(key);
        if (html !== undefined) {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(html);
          return;
        }
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      if (pathname.startsWith("/__readme_assets/")) {
        const key = pathname.slice("/__readme_assets/".length);
        let filePath = null;
        if (key === "icon.png") {
          filePath = ICON_PATH;
        } else if (key.startsWith("fonts/")) {
          const fontKey = key.slice("fonts/".length).replace(/\.ttf$/, "");
          filePath = FONT_FILES[fontKey] || null;
        } else if (key.startsWith("raw/")) {
          filePath = path.join(RAW_DIR, path.basename(key.slice("raw/".length)));
        } else if (key.startsWith("framed/")) {
          filePath = path.join(FRAMED_DIR, path.basename(key.slice("framed/".length)));
        } else if (key.startsWith("shots/")) {
          filePath = path.join(SHOTS_DIR, path.basename(key.slice("shots/".length)));
        }
        if (filePath && fs.existsSync(filePath)) {
          const ext = path.extname(filePath).toLowerCase();
          res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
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
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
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
        if (msg.error) reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error)})`));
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
    try {
      this.ws.close();
    } catch {
      // ignore
    }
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
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for Chrome DevTools:\n${stderr}`)), 15000);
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
  const targetsRes = await fetch(`${debugBase}/json/list`);
  const targets = await targetsRes.json();
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error("Could not find Chrome page target WebSocket URL");
  }

  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("DOM.enable");
  return { proc, cdp };
}

function buildConfig(theme = "light") {
  return {
    schemaVersion: 1,
    country: "BE",
    language: "en",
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

function buildProfile() {
  return {
    name: "",
    email: "",
    phone: "",
    avatarUri: null,
    bankName: "",
    bankPhone: "",
    trustedContactName: "",
    trustedContactPhone: "",
    familyCodeword: "",
  };
}

async function seedStorage(cdp, baseUrl, { theme = "light", onboardingDone = true } = {}) {
  const cfg = JSON.stringify(buildConfig(theme));
  const prefs = JSON.stringify({ theme, haptics: true, releaseChannel: "stable" });
  const prof = JSON.stringify(buildProfile());
  const seedExpr = `(() => {
    localStorage.clear();
    ${onboardingDone ? `localStorage.setItem("@klikniet/onboarding-complete", "true");` : ""}
    localStorage.setItem("@klikniet/config", ${JSON.stringify(cfg)});
    localStorage.setItem("@klikniet/preferences", ${JSON.stringify(prefs)});
    localStorage.setItem("@klikniet/language", "en");
    localStorage.setItem("@klikniet/country", "BE");
    localStorage.setItem("@klikniet/profile", ${JSON.stringify(prof)});
    return true;
  })()`;

  await cdp.send("Page.navigate", { url: `${baseUrl}/__readme_assets/icon.png` });
  await sleep(150);
  await cdp.send("Runtime.evaluate", { expression: seedExpr, returnByValue: true });
}

async function evaluate(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`Page eval failed: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
  }
  return res.result?.value;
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
        return { ready, isError, hasExpected, len: text.length, sample: text.slice(0, 140) };
      })()`,
    );
    if (state.isError) {
      throw new Error(`App rendered ErrorBoundary: ${state.sample}`);
    }
    if (state.ready && state.hasExpected) {
      await evaluate(cdp, `document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))`);
      await sleep(350);
      return;
    }
    await sleep(150);
  }
  const finalText = await evaluate(cdp, `(document.body?.innerText || "").slice(0, 240)`);
  throw new Error(`Timed out waiting for app screen${expectText ? ` (expected "${expectText}")` : ""}. Saw: ${finalText}`);
}

async function clickByText(cdp, text, { exact = false, index = 0, timeoutMs = 6000 } = {}) {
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
          const raw = (el.innerText || el.getAttribute("aria-label") || "");
          const txt = raw.replace(/[\\uE000-\\uF8FF]/g, "").replace(/\\s+/g, " ").trim().toLowerCase();
          return exact ? txt === target : txt.includes(target);
        });
        matches.sort((a, b) => (a.getBoundingClientRect().width * a.getBoundingClientRect().height) - (b.getBoundingClientRect().width * b.getBoundingClientRect().height));
        const el = matches[${index}];
        if (!el) return null;
        el.scrollIntoView({ behavior: "instant", block: "center" });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || "").trim() };
      })()`,
    );
    if (found) break;
    await sleep(150);
  }
  if (!found) {
    const sample = await evaluate(
      cdp,
      `Array.from(document.querySelectorAll('[role="button"], button, a, div[tabindex="0"]'))
        .map((el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/[\\uE000-\\uF8FF]/g, "").replace(/\\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 20)`,
    );
    throw new Error(`Could not find clickable element matching "${text}". Found: ${JSON.stringify(sample)}`);
  }
  await sleep(120);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: found.x, y: found.y, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: found.x, y: found.y, button: "left", clickCount: 1 });
  await sleep(450);
  return found;
}

async function fillInput(cdp, value, selector = "input, textarea") {
  const rect = await evaluate(
    cdp,
    `(() => {
      const els = Array.from(document.querySelectorAll(${JSON.stringify(selector)}))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 20 && r.height > 10;
        });
      const el = els[0];
      if (!el) return null;
      el.scrollIntoView({ behavior: "instant", block: "center" });
      el.focus();
      const r = el.getBoundingClientRect();
      return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 };
    })()`,
  );
  if (!rect) throw new Error(`No visible input matching ${selector}`);
  await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: rect.x, y: rect.y, button: "left", clickCount: 1 });
  await sleep(80);
  await evaluate(
    cdp,
    `(() => {
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
        setter.call(el, "");
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    })()`,
  );
  await cdp.send("Input.insertText", { text: value });
  await sleep(250);
}

async function scrollMainContainer(cdp, y) {
  await evaluate(
    cdp,
    `(() => {
      const scrollers = Array.from(document.querySelectorAll("div, main, section"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 100 || r.height < 100) return false;
          const cs = getComputedStyle(el);
          return (cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 20;
        })
        .sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
      if (scrollers[0]) {
        scrollers[0].scrollTop = ${y};
        return scrollers[0].scrollTop;
      }
      window.scrollTo(0, ${y});
      return window.scrollY;
    })()`,
  );
  await evaluate(cdp, `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  await sleep(220);
}

async function getMaxScroll(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const scrollers = Array.from(document.querySelectorAll("div, main, section"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 100 || r.height < 100) return false;
          const cs = getComputedStyle(el);
          return (cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight + 20;
        })
        .sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight));
      if (scrollers[0]) return scrollers[0].scrollHeight - scrollers[0].clientHeight;
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    })()`,
  );
}

async function capturePng(cdp, outPath, { omitBackground = false } = {}) {
  if (omitBackground) {
    await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  } else {
    await cdp.send("Emulation.setDefaultBackgroundColorOverride", {});
  }
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
  });
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
}

async function setMobileViewport(cdp) {
  await cdp.send("Emulation.setDefaultBackgroundColorOverride", {});
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
}

async function setCanvasViewport(cdp, width, height, dsf = 1) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: dsf,
    mobile: false,
  });
}

let renderCounter = 0;
async function renderHtmlToPng(cdp, html, outPath, width, height, { dsf = 1, omitBackground = false, baseUrl } = {}) {
  await setCanvasViewport(cdp, width, height, dsf);
  const key = `p-${++renderCounter}.html`;
  RENDER_PAGES.set(key, html);
  try {
    await cdp.send("Page.navigate", { url: `${baseUrl}/__readme_render/${key}` });
    await sleep(120);
    await evaluate(
      cdp,
      `new Promise((resolve) => {
        const done = () => requestAnimationFrame(() => requestAnimationFrame(resolve));
        const timer = setTimeout(done, 4000);
        Promise.all([
          document.fonts.ready,
          ...Array.from(document.images).map((img) =>
            img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })
          ),
        ]).then(() => { clearTimeout(timer); done(); }).catch(() => { clearTimeout(timer); done(); });
      })`,
    );
    await sleep(80);
    await capturePng(cdp, outPath, { omitBackground });
  } finally {
    RENDER_PAGES.delete(key);
  }
}

function fontFaceCss(baseUrl) {
  return `
    @font-face { font-family: "PublicSans"; src: url("${baseUrl}/__readme_assets/fonts/publicSans400.ttf") format("truetype"); font-weight: 400; font-style: normal; }
    @font-face { font-family: "PublicSans"; src: url("${baseUrl}/__readme_assets/fonts/publicSans500.ttf") format("truetype"); font-weight: 500; font-style: normal; }
    @font-face { font-family: "PublicSans"; src: url("${baseUrl}/__readme_assets/fonts/publicSans600.ttf") format("truetype"); font-weight: 600; font-style: normal; }
    @font-face { font-family: "PublicSans"; src: url("${baseUrl}/__readme_assets/fonts/publicSans700.ttf") format("truetype"); font-weight: 700; font-style: normal; }
    @font-face { font-family: "Newsreader"; src: url("${baseUrl}/__readme_assets/fonts/newsreader400i.ttf") format("truetype"); font-weight: 400; font-style: italic; }
    @font-face { font-family: "Newsreader"; src: url("${baseUrl}/__readme_assets/fonts/newsreader500i.ttf") format("truetype"); font-weight: 500; font-style: italic; }
    @font-face { font-family: "Inter"; src: url("${baseUrl}/__readme_assets/fonts/inter400.ttf") format("truetype"); font-weight: 400; font-style: normal; }
    @font-face { font-family: "Inter"; src: url("${baseUrl}/__readme_assets/fonts/inter500.ttf") format("truetype"); font-weight: 500; font-style: normal; }
    @font-face { font-family: "Inter"; src: url("${baseUrl}/__readme_assets/fonts/inter600.ttf") format("truetype"); font-weight: 600; font-style: normal; }
  `;
}

function phoneFrameHtml({ imgUrl, dark = false, statusBg = null, lightStatusBar = false, scale = 1 }) {
  const screenW = 390;
  const screenH = 844;
  const topInset = 44;
  const bezel = 12;
  const innerW = screenW;
  const innerH = screenH + topInset;
  const outerW = innerW + bezel * 2;
  const outerH = innerH + bezel * 2;
  const padX = 36;
  const padTop = 26;
  const padBottom = 46;
  const canvasW = Math.round((outerW + padX * 2) * scale);
  const canvasH = Math.round((outerH + padTop + padBottom) * scale);
  const fg = dark || lightStatusBar ? "#EDF3EF" : "#06231F";
  const barBg = statusBg || (dark ? "#061A17" : "#EDF3EF");

  return {
    canvasW,
    canvasH,
    html: `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${canvasW}px;
    height: ${canvasH}px;
    background: transparent;
    overflow: hidden;
    display: flex;
    align-items: flex-start;
    justify-content: center;
  }
  .stage {
    transform: scale(${scale});
    transform-origin: top center;
    padding: ${padTop}px ${padX}px ${padBottom}px;
  }
  .device {
    width: ${outerW}px;
    height: ${outerH}px;
    border-radius: 56px;
    background: linear-gradient(155deg, #17302C 0%, #091815 55%, #0D221F 100%);
    padding: ${bezel}px;
    position: relative;
    box-shadow:
      0 26px 48px -12px rgba(6, 26, 23, 0.34),
      0 8px 18px -6px rgba(6, 26, 23, 0.22),
      inset 0 0 0 1.5px rgba(255, 255, 255, 0.16),
      inset 0 0 0 3px rgba(0, 0, 0, 0.45);
  }
  .screen {
    width: ${innerW}px;
    height: ${innerH}px;
    border-radius: 44px;
    overflow: hidden;
    background: ${barBg};
    position: relative;
  }
  .statusbar {
    height: ${topInset}px;
    width: 100%;
    background: ${barBg};
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 24px 0;
    position: relative;
    z-index: 2;
  }
  .time {
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.2px;
    color: ${fg};
  }
  .island {
    position: absolute;
    left: 50%;
    top: 10px;
    transform: translateX(-50%);
    width: 108px;
    height: 28px;
    border-radius: 999px;
    background: #050C0B;
  }
  .status-icons {
    display: flex;
    align-items: center;
    gap: 5px;
    color: ${fg};
  }
  .content {
    width: ${screenW}px;
    height: ${screenH}px;
    display: block;
    object-fit: cover;
    object-position: top;
  }
  .home-indicator {
    position: absolute;
    bottom: 7px;
    left: 50%;
    transform: translateX(-50%);
    width: 132px;
    height: 4.5px;
    border-radius: 999px;
    background: ${dark ? "rgba(237,243,239,0.52)" : "rgba(6,35,31,0.28)"};
    z-index: 3;
  }
</style>
</head>
<body>
  <div class="stage">
    <div class="device">
      <div class="screen">
        <div class="statusbar">
          <span class="time">9:41</span>
          <div class="island"></div>
          <div class="status-icons">
            <svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor">
              <rect x="0" y="7" width="2.7" height="4" rx="1"/>
              <rect x="4.2" y="5" width="2.7" height="6" rx="1"/>
              <rect x="8.4" y="2.5" width="2.7" height="8.5" rx="1"/>
              <rect x="12.6" y="0" width="2.7" height="11" rx="1"/>
            </svg>
            <svg width="14" height="11" viewBox="0 0 16 12" fill="currentColor">
              <path d="M8 9.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm-3.3-1.8a5.2 5.2 0 0 1 6.6 0l1.1-1.3a6.9 6.9 0 0 0-8.8 0l1.1 1.3ZM1.9 4.5a9.4 9.4 0 0 1 12.2 0l1.1-1.3a11.1 11.1 0 0 0-14.4 0l1.1 1.3Z"/>
            </svg>
            <svg width="23" height="11" viewBox="0 0 25 12" fill="none">
              <rect x="0.7" y="0.7" width="20.6" height="10.6" rx="3" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.2"/>
              <rect x="2.6" y="2.5" width="16.8" height="7" rx="1.6" fill="currentColor"/>
              <path d="M23 4v4a1.8 1.8 0 0 0 0-4Z" fill="currentColor" fill-opacity="0.45"/>
            </svg>
          </div>
        </div>
        <img class="content" src="${imgUrl}" alt="">
        <div class="home-indicator"></div>
      </div>
    </div>
  </div>
</body>
</html>`,
  };
}

function demoStageHtml({ baseUrl, imgUrl, stepIndex, totalSteps, eyebrow, title, accentTitle, caption, badge, badgeTone = "mint", statusBg = "#06231F", lightStatus = false }) {
  const W = 960;
  const H = 640;
  const fg = lightStatus ? "#06231F" : "#EDF3EF";
  const badgeStyles = {
    mint: "background: rgba(46,230,160,0.16); color: #7AECC0; border: 1px solid rgba(46,230,160,0.34);",
    coral: "background: rgba(255,138,91,0.18); color: #FFB08E; border: 1px solid rgba(255,138,91,0.38);",
    danger: "background: rgba(255,120,117,0.18); color: #FFB4AB; border: 1px solid rgba(255,120,117,0.4);",
    neutral: "background: rgba(255,255,255,0.1); color: #DDF7EC; border: 1px solid rgba(255,255,255,0.2);",
  }[badgeTone];

  const dots = Array.from({ length: totalSteps }, (_, i) => {
    const active = i === stepIndex;
    const done = i < stepIndex;
    return `<div class="step-dot ${active ? "active" : done ? "done" : ""}"></div>`;
  }).join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  ${fontFaceCss(baseUrl)}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #061A17; }
  .canvas {
    width: ${W}px;
    height: ${H}px;
    position: relative;
    background:
      radial-gradient(circle at 22% 20%, rgba(46,230,160,0.20) 0%, rgba(46,230,160,0) 48%),
      radial-gradient(circle at 86% 84%, rgba(255,138,91,0.18) 0%, rgba(255,138,91,0) 46%),
      linear-gradient(155deg, #051613 0%, #0A2C26 56%, #061A17 100%);
    display: flex;
    align-items: center;
    padding: 0 60px;
    gap: 56px;
    font-family: "Inter", sans-serif;
  }
  .dots-grid {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(255,255,255,0.065) 1px, transparent 1px);
    background-size: 24px 24px;
    pointer-events: none;
  }
  .phone-col {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .device {
    width: 274px;
    height: 582px;
    border-radius: 40px;
    background: linear-gradient(155deg, #1E3E38 0%, #071512 60%, #112A26 100%);
    padding: 8px;
    box-shadow:
      0 30px 64px rgba(0, 0, 0, 0.48),
      0 8px 20px rgba(0, 0, 0, 0.3),
      inset 0 0 0 1px rgba(255,255,255,0.18);
  }
  .screen {
    width: 100%;
    height: 100%;
    border-radius: 33px;
    overflow: hidden;
    background: ${statusBg};
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .statusbar {
    height: 26px;
    width: 100%;
    background: ${statusBg};
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 3px 16px 0;
    position: relative;
    flex-shrink: 0;
  }
  .time {
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 9.5px;
    font-weight: 600;
    color: ${fg};
  }
  .island {
    position: absolute;
    left: 50%;
    top: 6px;
    transform: translateX(-50%);
    width: 68px;
    height: 17px;
    border-radius: 999px;
    background: #030807;
  }
  .shot {
    width: 100%;
    flex: 1;
    min-height: 0;
    display: block;
    object-fit: cover;
    object-position: top;
  }
  .info-col {
    position: relative;
    z-index: 2;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 6px;
  }
  .brand-icon {
    width: 34px;
    height: 34px;
    border-radius: 9px;
    box-shadow: 0 6px 16px rgba(0,0,0,0.32);
  }
  .brand-name {
    font-family: "PublicSans", sans-serif;
    font-weight: 700;
    font-size: 19px;
    color: #FFFFFF;
    letter-spacing: -0.4px;
  }
  .eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 1.3px;
    text-transform: uppercase;
    color: #7AECC0;
  }
  .title {
    font-family: "PublicSans", sans-serif;
    font-weight: 600;
    font-size: 40px;
    line-height: 1.08;
    letter-spacing: -1.1px;
    color: #FFFFFF;
  }
  .title .accent {
    font-family: "Newsreader", serif;
    font-style: italic;
    font-weight: 400;
    color: #7AECC0;
    letter-spacing: -0.6px;
  }
  .caption {
    font-size: 17px;
    line-height: 1.5;
    color: rgba(237,243,239,0.78);
    max-width: 470px;
  }
  .badge {
    align-self: flex-start;
    padding: 7px 14px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.1px;
    ${badgeStyles}
  }
  .progress-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
  }
  .step-dot {
    height: 5px;
    width: 18px;
    border-radius: 999px;
    background: rgba(255,255,255,0.16);
  }
  .step-dot.done {
    background: rgba(46,230,160,0.48);
  }
  .step-dot.active {
    width: 42px;
    background: #2EE6A0;
  }
  .step-label {
    margin-left: 8px;
    font-size: 12.5px;
    color: rgba(237,243,239,0.58);
    font-weight: 500;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="dots-grid"></div>
    <div class="phone-col">
      <div class="device">
        <div class="screen">
          <div class="statusbar">
            <span class="time">9:41</span>
            <div class="island"></div>
            <span class="time">5G</span>
          </div>
          <img class="shot" src="${imgUrl}" alt="">
        </div>
      </div>
    </div>
    <div class="info-col">
      <div class="brand-row">
        <img class="brand-icon" src="${baseUrl}/__readme_assets/icon.png" alt="KlikNiet">
        <span class="brand-name">KlikNiet</span>
      </div>
      <div class="eyebrow">${eyebrow}</div>
      <div class="title">${title}${accentTitle ? ` <span class="accent">${accentTitle}</span>` : ""}</div>
      <div class="caption">${caption}</div>
      <div class="badge">${badge}</div>
      <div class="progress-wrap">
        ${dots}
        <span class="step-label">Step ${stepIndex + 1} of ${totalSteps}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function heroBannerHtml(baseUrl) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  ${fontFaceCss(baseUrl)}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 2000px; height: 760px; overflow: hidden; background: #061A17; }
  .hero {
    width: 2000px;
    height: 760px;
    position: relative;
    overflow: hidden;
    background:
      radial-gradient(circle at 72% 16%, rgba(46,230,160,0.28) 0%, rgba(46,230,160,0) 44%),
      radial-gradient(circle at 92% 88%, rgba(255,138,91,0.24) 0%, rgba(255,138,91,0) 38%),
      linear-gradient(168deg, #051613 0%, #0D3B32 100%);
    font-family: "Inter", sans-serif;
  }
  .dots {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(255,255,255,0.075) 1.5px, transparent 1.5px);
    background-size: 32px 32px;
  }
  .left {
    position: absolute;
    left: 112px;
    top: 108px;
    width: 820px;
    z-index: 5;
  }
  .icon {
    width: 146px;
    height: 146px;
    border-radius: 34px;
    box-shadow: 0 24px 54px rgba(2, 24, 20, 0.56), inset 0 0 0 1px rgba(255,255,255,0.16);
    margin-bottom: 34px;
    display: block;
  }
  .wordmark {
    font-family: "PublicSans", sans-serif;
    font-weight: 700;
    font-size: 132px;
    line-height: 1;
    letter-spacing: -4.2px;
    color: #FFFFFF;
    margin-bottom: 20px;
  }
  .tagline {
    font-family: "PublicSans", sans-serif;
    font-weight: 500;
    font-size: 50px;
    line-height: 1.12;
    letter-spacing: -1.1px;
    color: #CFEFE5;
    margin-bottom: 42px;
  }
  .tagline em {
    font-family: "Newsreader", serif;
    font-style: italic;
    font-weight: 400;
    color: #7AECC0;
    font-size: 56px;
    letter-spacing: -0.6px;
  }
  .chips {
    display: flex;
    gap: 18px;
    flex-wrap: nowrap;
  }
  .chip {
    padding: 12px 26px;
    border-radius: 999px;
    background: rgba(255,255,255,0.11);
    border: 1.5px solid rgba(255,255,255,0.28);
    color: #E2F8F1;
    font-size: 25px;
    font-weight: 500;
    white-space: nowrap;
  }
  .phones {
    position: absolute;
    right: -20px;
    top: 0;
    width: 1080px;
    height: 760px;
    z-index: 3;
  }
  .phone {
    position: absolute;
    filter: drop-shadow(0 30px 50px rgba(2, 18, 15, 0.55));
  }
  .p-left {
    width: 390px;
    left: 20px;
    top: 112px;
    transform: rotate(-4deg);
    z-index: 2;
  }
  .p-mid {
    width: 430px;
    left: 316px;
    top: 44px;
    z-index: 4;
  }
  .p-right {
    width: 390px;
    left: 650px;
    top: 124px;
    transform: rotate(4.5deg);
    z-index: 3;
  }
</style>
</head>
<body>
  <div class="hero">
    <div class="dots"></div>
    <div class="left">
      <img class="icon" src="${baseUrl}/__readme_assets/icon.png" alt="KlikNiet icon">
      <div class="wordmark">KlikNiet</div>
      <div class="tagline">Check first, <em>then click.</em></div>
      <div class="chips">
        <div class="chip">On-device first</div>
        <div class="chip">No account</div>
        <div class="chip">iOS · Android · Web</div>
      </div>
    </div>
    <div class="phones">
      <img class="phone p-left" src="${baseUrl}/__readme_assets/framed/emergency.png" alt="">
      <img class="phone p-mid" src="${baseUrl}/__readme_assets/framed/home.png" alt="">
      <img class="phone p-right" src="${baseUrl}/__readme_assets/framed/result-high-risk.png" alt="">
    </div>
  </div>
</body>
</html>`;
}

function socialPreviewHtml(baseUrl) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  ${fontFaceCss(baseUrl)}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1280px; height: 640px; overflow: hidden; background: #061A17; }
  .card {
    width: 1280px;
    height: 640px;
    position: relative;
    background:
      radial-gradient(circle at 82% 16%, rgba(46,230,160,0.28) 0%, rgba(46,230,160,0) 48%),
      radial-gradient(circle at 90% 90%, rgba(255,138,91,0.18) 0%, rgba(255,138,91,0) 40%),
      linear-gradient(170deg, #051613 0%, #0D3B32 100%);
    font-family: "Inter", sans-serif;
  }
  .dots {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(rgba(255,255,255,0.07) 1.2px, transparent 1.2px);
    background-size: 26px 26px;
  }
  .icon {
    position: absolute;
    left: 84px;
    top: 146px;
    width: 168px;
    height: 168px;
    border-radius: 38px;
    box-shadow: 0 20px 44px rgba(0,0,0,0.45);
  }
  .title {
    position: absolute;
    left: 288px;
    top: 142px;
    font-family: "PublicSans", sans-serif;
    font-weight: 700;
    font-size: 126px;
    line-height: 1;
    letter-spacing: -4px;
    color: #FFFFFF;
  }
  .tagline {
    position: absolute;
    left: 292px;
    top: 292px;
    font-family: "PublicSans", sans-serif;
    font-weight: 500;
    font-size: 46px;
    letter-spacing: -1px;
    color: #C8EDE2;
  }
  .tagline em {
    font-family: "Newsreader", serif;
    font-style: italic;
    font-weight: 400;
    color: #7AECC0;
    font-size: 51px;
  }
  .features {
    position: absolute;
    left: 292px;
    top: 372px;
    font-size: 25px;
    color: rgba(200, 237, 226, 0.78);
    letter-spacing: -0.2px;
  }
  .chips {
    position: absolute;
    left: 292px;
    top: 446px;
    display: flex;
    gap: 14px;
  }
  .chip {
    padding: 9px 22px;
    border-radius: 999px;
    background: rgba(255,255,255,0.11);
    border: 1.5px solid rgba(255,255,255,0.28);
    color: #E2F8F1;
    font-size: 22px;
    font-weight: 500;
  }
  .footer {
    position: absolute;
    left: 84px;
    top: 556px;
    font-size: 24px;
    font-weight: 500;
    color: rgba(162, 218, 203, 0.84);
  }
</style>
</head>
<body>
  <div class="card">
    <div class="dots"></div>
    <img class="icon" src="${baseUrl}/__readme_assets/icon.png" alt="KlikNiet">
    <div class="title">KlikNiet</div>
    <div class="tagline">Check first, <em>then click.</em></div>
    <div class="features">Links · Messages · Phone · Email · QR · Screenshots · Benelux Alerts</div>
    <div class="chips">
      <div class="chip">On-device first</div>
      <div class="chip">BE · NL · LU</div>
      <div class="chip">MIT</div>
    </div>
    <div class="footer">github.com/Stijnus/KlikNiet</div>
  </div>
</body>
</html>`;
}

function logoLockupHtml(baseUrl, wordColor) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  ${fontFaceCss(baseUrl)}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 860px; height: 220px; background: transparent; overflow: hidden; display: flex; align-items: center; }
  .lockup { display: flex; align-items: center; gap: 50px; }
  .icon { width: 220px; height: 220px; border-radius: 50px; display: block; }
  .word {
    font-family: "PublicSans", sans-serif;
    font-weight: 700;
    font-size: 146px;
    line-height: 1;
    letter-spacing: -4.5px;
    color: ${wordColor};
  }
</style>
</head>
<body>
  <div class="lockup">
    <img class="icon" src="${baseUrl}/__readme_assets/icon.png" alt="KlikNiet">
    <span class="word">KlikNiet</span>
  </div>
</body>
</html>`;
}

function convertToWebp(inPng, outWebp, quality = 90) {
  execFileSync("cwebp", ["-quiet", "-q", String(quality), "-m", "6", inPng, "-o", outWebp], { stdio: "inherit" });
}

async function captureScreenshots(cdp, baseUrl) {
  console.log("Capturing raw screens...");
  const screens = [];

  await setMobileViewport(cdp);

  // Light mode captures
  await seedStorage(cdp, baseUrl, { theme: "light", onboardingDone: true });

  const go = async (route, expectText = null) => {
    await cdp.send("Page.navigate", { url: `${baseUrl}${route}` });
    await waitForAppReady(cdp, expectText);
  };

  // 1. Home (Light)
  await go("/", "Check first");
  await capturePng(cdp, path.join(RAW_DIR, "home.png"));
  screens.push({ name: "home", dark: false, statusBg: "#06231F", lightStatusBar: true });
  console.log("  raw home.png");

  // 2. Link Check (example filled) -> capture, then analyze for Result High Risk
  await go("/link-check", "Check a link");
  await clickByText(cdp, "Use example link");
  await waitForAppReady(cdp, "Check link");
  await scrollMainContainer(cdp, 0);
  await capturePng(cdp, path.join(RAW_DIR, "link-check.png"));
  screens.push({ name: "link-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw link-check.png");

  // 3. Result (High Risk) from real analysis pipeline
  await clickByText(cdp, "Check link", { exact: true });
  await waitForAppReady(cdp, "Observed");
  await capturePng(cdp, path.join(RAW_DIR, "result-high-risk.png"));
  screens.push({ name: "result-high-risk", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw result-high-risk.png");

  // 4. Message Check (example filled, scrolled back to top)
  await go("/message-check", "Check a message");
  await clickByText(cdp, "Use example message");
  await sleep(250);
  await scrollMainContainer(cdp, 0);
  await capturePng(cdp, path.join(RAW_DIR, "message-check.png"));
  screens.push({ name: "message-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw message-check.png");

  // 5. Number Check (example filled)
  await go("/number-check", "Check a phone number");
  await clickByText(cdp, "Use example number");
  await sleep(250);
  await scrollMainContainer(cdp, 0);
  await capturePng(cdp, path.join(RAW_DIR, "number-check.png"));
  screens.push({ name: "number-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw number-check.png");

  // 6. Email Header Check (Forward-to-Scan)
  await go("/email-header-check", "Forward");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "email-header-check.png"));
  screens.push({ name: "email-header-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw email-header-check.png");

  // 7. QR Code Check
  await go("/qr-check", "QR");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "qr-check.png"));
  screens.push({ name: "qr-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw qr-check.png");

  // 8. Screenshot Check
  await go("/screenshot-check", "Screenshot");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "screenshot-check.png"));
  screens.push({ name: "screenshot-check", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw screenshot-check.png");

  // 9. Alerts (offline curated Benelux examples)
  await go("/alerts", "Recent alerts");
  await sleep(500);
  await capturePng(cdp, path.join(RAW_DIR, "alerts.png"));
  screens.push({ name: "alerts", dark: false, statusBg: "#06231F", lightStatusBar: true });
  console.log("  raw alerts.png");

  // 10. Emergency triage (scenario selected + first step checked)
  await go("/nood", "already clicked");
  try {
    await clickByText(cdp, "Paid or shared codes");
    await sleep(200);
    await clickByText(cdp, "Call your national card-blocking hotline");
    await sleep(200);
  } catch {
    // non-fatal
  }
  await capturePng(cdp, path.join(RAW_DIR, "emergency.png"));
  screens.push({ name: "emergency", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw emergency.png");

  // 11. Family safety
  await go("/family-safety", "Family safety");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "family-safety.png"));
  screens.push({ name: "family-safety", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw family-safety.png");

  // 12. Quiz
  await go("/quiz", "Is this legit");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "quiz.png"));
  screens.push({ name: "quiz", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw quiz.png");

  // 13. Settings
  await go("/settings", "Settings");
  await sleep(300);
  await capturePng(cdp, path.join(RAW_DIR, "settings.png"));
  screens.push({ name: "settings", dark: false, statusBg: "#EDF3EF" });
  console.log("  raw settings.png");

  // 14. Home (Dark mode)
  await seedStorage(cdp, baseUrl, { theme: "dark", onboardingDone: true });
  await go("/", "Check first");
  await capturePng(cdp, path.join(RAW_DIR, "home-dark.png"));
  screens.push({ name: "home-dark", dark: true, statusBg: "#06231F" });
  console.log("  raw home-dark.png");

  return screens;
}

async function captureDemoFrames(cdp, baseUrl) {
  console.log("Capturing demo walkthrough frames...");
  const frames = [];
  const addFrame = async (name, meta, delayMs) => {
    const rawPath = path.join(RAW_DIR, `demo-${name}.png`);
    await capturePng(cdp, rawPath);
    frames.push({ name, rawUrl: `${baseUrl}/__readme_assets/raw/demo-${name}.png`, delayMs, meta });
  };

  const totalSteps = 6;
  await setMobileViewport(cdp);
  await seedStorage(cdp, baseUrl, { theme: "light", onboardingDone: true });

  // Step 1: Home
  await cdp.send("Page.navigate", { url: `${baseUrl}/` });
  await waitForAppReady(cdp, "Check first");
  await addFrame(
    "01-home",
    {
      stepIndex: 0,
      totalSteps,
      eyebrow: "On-device anti-phishing",
      title: "Start from",
      accentTitle: "one smart box.",
      caption: "Paste a suspicious link, phone number, SMS, WhatsApp export, or raw email header. KlikNiet detects the type automatically.",
      badge: "BE · NL · LU · Local-first",
      badgeTone: "mint",
    },
    1700,
  );

  // Step 2: Universal input filled
  await fillInput(cdp, "http://bpost-pakket-verificatie.xyz/login?id=8821");
  await sleep(300);
  await addFrame(
    "02-input-detected",
    {
      stepIndex: 1,
      totalSteps,
      eyebrow: "Universal Smart Input",
      title: "Auto-detected",
      accentTitle: "before you tap.",
      caption: "As soon as you paste content, KlikNiet identifies whether it's a link, number, message, or email header and routes you to the right check.",
      badge: "✦ Detected: link",
      badgeTone: "mint",
    },
    1500,
  );

  // Step 3: Tap Analyze -> Link check ready
  await clickByText(cdp, "Analyze", { exact: true });
  await waitForAppReady(cdp, "Check link");
  await addFrame(
    "03-link-check",
    {
      stepIndex: 2,
      totalSteps,
      eyebrow: "Link Check",
      title: "Inspect without",
      accentTitle: "opening.",
      caption: "Nothing is loaded in a browser. KlikNiet evaluates domain shape, brand impersonation, HTTP usage, pressure words, and optional reputation APIs.",
      badge: "Safe offline inspection",
      badgeTone: "neutral",
      statusBg: "#EDF3EF",
      lightStatus: true,
    },
    1200,
  );

  // Step 4: Run analysis -> High Risk Result top
  await clickByText(cdp, "Check link", { exact: true });
  await waitForAppReady(cdp, "Observed");
  await addFrame(
    "04-result-top",
    {
      stepIndex: 3,
      totalSteps,
      eyebrow: "Shared Result Screen",
      title: "Clear verdict,",
      accentTitle: "plain reasons.",
      caption: "Red is reserved strictly for high risk. Every verdict explains which signals triggered — no vague scores or scare tactics.",
      badge: "⚠ High risk detected",
      badgeTone: "danger",
      statusBg: "#EDF3EF",
      lightStatus: true,
    },
    2200,
  );

  // Step 5: Smooth scroll result to evidence & actions
  const scrollTarget = await evaluate(
    cdp,
    `(() => {
      const nodes = Array.from(document.querySelectorAll("div, h2, h3, span, p"))
        .filter((el) => (el.innerText || "").trim().toLowerCase() === "observed details");
      const target = nodes[nodes.length - 1];
      if (!target) return false;
      target.scrollIntoView({ behavior: "instant", block: "start" });
      return true;
    })()`,
  );
  if (scrollTarget) {
    await sleep(300);
    await addFrame(
      "05-result-evidence",
      {
        stepIndex: 3,
        totalSteps,
        eyebrow: "Shared Result Screen",
        title: "Evidence &",
        accentTitle: "next steps.",
        caption: "See the exact observed domain, protocol, and query path — plus concrete actions and one-tap sharing for family or colleagues.",
        badge: "Share as text or image card",
        badgeTone: "danger",
        statusBg: "#EDF3EF",
        lightStatus: true,
      },
      2100,
    );
  }

  // Step 6: Emergency Triage
  await cdp.send("Page.navigate", { url: `${baseUrl}/nood` });
  await waitForAppReady(cdp, "already clicked");
  await addFrame(
    "06a-emergency",
    {
      stepIndex: 4,
      totalSteps,
      eyebrow: "Emergency Triage",
      title: "Already clicked?",
      accentTitle: "Stay calm.",
      caption: "Instant access to Card Stop, bank fraud lines, your offline emergency card, and scenario-specific recovery steps.",
      badge: "Works offline anytime",
      badgeTone: "coral",
      statusBg: "#EDF3EF",
      lightStatus: true,
    },
    1400,
  );

  try {
    await clickByText(cdp, "Paid or shared codes");
    await sleep(200);
    await clickByText(cdp, "Call your national card-blocking hotline");
    await sleep(250);
    await addFrame(
      "06b-emergency-scenario",
      {
        stepIndex: 4,
        totalSteps,
        eyebrow: "Interactive Checklist",
        title: "Step-by-step",
        accentTitle: "recovery.",
        caption: "Pick what happened and check off each action — from calling Card Stop to preserving screenshots as evidence for the police.",
        badge: "Scenario: Paid or shared codes",
        badgeTone: "coral",
        statusBg: "#EDF3EF",
        lightStatus: true,
      },
      1700,
    );
  } catch {
    // non-fatal
  }

  // Step 7: Alerts
  await cdp.send("Page.navigate", { url: `${baseUrl}/alerts` });
  await waitForAppReady(cdp, "Recent alerts");
  await sleep(350);
  await addFrame(
    "07-alerts",
    {
      stepIndex: 5,
      totalSteps,
      eyebrow: "Benelux Live Alerts",
      title: "Stay ahead of",
      accentTitle: "active scams.",
      caption: "Curated warnings from Belgian, Dutch, and Luxembourgish authorities — with labelled offline examples when you're disconnected.",
      badge: "FSMA · AFM · GOVCERT.LU",
      badgeTone: "mint",
    },
    1800,
  );

  return frames;
}

async function frameAllScreenshots(cdp, baseUrl, screens) {
  console.log("Framing screenshots...");
  for (const screen of screens) {
    const { canvasW, canvasH, html } = phoneFrameHtml({
      imgUrl: `${baseUrl}/__readme_assets/raw/${screen.name}.png`,
      dark: screen.dark,
      statusBg: screen.statusBg,
      lightStatusBar: Boolean(screen.lightStatusBar),
      scale: 0.62,
    });
    const framedPng = path.join(FRAMED_DIR, `${screen.name}.png`);
    const outWebp = path.join(SHOTS_DIR, `${screen.name}.webp`);
    await renderHtmlToPng(cdp, html, framedPng, canvasW, canvasH, {
      dsf: 2,
      omitBackground: true,
      baseUrl,
    });
    convertToWebp(framedPng, outWebp, 90);
    const kb = Math.round(fs.statSync(outWebp).size / 1024);
    console.log(`  ${screen.name}.webp  (${kb} KB)`);
  }
}

async function buildDemoWebp(cdp, baseUrl, frames) {
  console.log("Rendering animated demo frames...");
  const args = ["-loop", "0"];
  for (const frame of frames) {
    const html = demoStageHtml({
      baseUrl,
      imgUrl: frame.rawUrl,
      ...frame.meta,
    });
    const outPng = path.join(DEMO_DIR, `${frame.name}.png`);
    await renderHtmlToPng(cdp, html, outPng, 960, 640, { dsf: 1, baseUrl });
    args.push("-lossy", "-q", "82", "-m", "5", "-d", String(frame.delayMs), outPng);
  }
  const outWebp = path.join(SHOTS_DIR, "demo.webp");
  args.push("-o", outWebp);
  execFileSync("img2webp", args, { stdio: "inherit" });
  const kb = Math.round(fs.statSync(outWebp).size / 1024);
  console.log(`  demo.webp  (${frames.length} frames, ${kb} KB)`);
}

async function buildBrandAssets(cdp, baseUrl) {
  console.log("Generating brand assets...");

  const heroOut = path.join(BRAND_DIR, "hero.png");
  await renderHtmlToPng(cdp, heroBannerHtml(baseUrl), heroOut, 2000, 760, { dsf: 1, baseUrl });
  console.log(`  hero.png  (${Math.round(fs.statSync(heroOut).size / 1024)} KB)`);

  const socialOut = path.join(BRAND_DIR, "social-preview.png");
  await renderHtmlToPng(cdp, socialPreviewHtml(baseUrl), socialOut, 1280, 640, { dsf: 1, baseUrl });
  console.log(`  social-preview.png  (${Math.round(fs.statSync(socialOut).size / 1024)} KB)`);

  const logoOut = path.join(BRAND_DIR, "logo.png");
  await renderHtmlToPng(cdp, logoLockupHtml(baseUrl, "#06231F"), logoOut, 860, 220, {
    dsf: 1,
    omitBackground: true,
    baseUrl,
  });
  console.log(`  logo.png  (${Math.round(fs.statSync(logoOut).size / 1024)} KB)`);

  const logoWhiteOut = path.join(BRAND_DIR, "logo-white.png");
  await renderHtmlToPng(cdp, logoLockupHtml(baseUrl, "#FFFFFF"), logoWhiteOut, 860, 220, {
    dsf: 1,
    omitBackground: true,
    baseUrl,
  });
  console.log(`  logo-white.png  (${Math.round(fs.statSync(logoWhiteOut).size / 1024)} KB)`);
}

async function main() {
  requireBinary("cwebp", "WebP encoder (brew install webp)");
  requireBinary("img2webp", "Animated WebP encoder (brew install webp)");
  if (!fs.existsSync(CHROME_BIN)) {
    throw new Error(`Google Chrome not found at ${CHROME_BIN}`);
  }

  ensureDir(SHOTS_DIR);
  ensureDir(BRAND_DIR);
  fs.rmSync(RAW_DIR, { recursive: true, force: true });
  fs.rmSync(FRAMED_DIR, { recursive: true, force: true });
  fs.rmSync(DEMO_DIR, { recursive: true, force: true });
  ensureDir(RAW_DIR);
  ensureDir(FRAMED_DIR);
  ensureDir(DEMO_DIR);

  exportWebApp();

  const { server, baseUrl } = await startStaticServer();
  let chrome = null;
  try {
    chrome = await launchChrome();
    const screens = await captureScreenshots(chrome.cdp, baseUrl);
    const demoFrames = await captureDemoFrames(chrome.cdp, baseUrl);
    await frameAllScreenshots(chrome.cdp, baseUrl, screens);
    await buildDemoWebp(chrome.cdp, baseUrl, demoFrames);
    await buildBrandAssets(chrome.cdp, baseUrl);
    console.log("Done! All README assets generated.");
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
