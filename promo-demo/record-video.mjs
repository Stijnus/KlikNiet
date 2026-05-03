import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('c:/tmp/promo-videos', { recursive: true });

const scenes = [
  'onboarding','home','link-check','message-check','number-check','qr-check',
  'screenshot-check','email-header-check','profile','belgium-alerts','netherlands-alerts',
  'luxembourg-alerts','link-result','message-result','number-result','qr-result',
  'screenshot-result','email-header-result','privacy','emergency','closing'
];

// Collapse page layout so phone fills entire 390×844 viewport
const collapsedCSS = `
  html, body { margin: 0 !important; padding: 0 !important; overflow: hidden !important; }
  body > main { display: block !important; padding: 0 !important; min-height: 0 !important; }
  body > main > aside.controls { display: none !important; }
  .studio { padding: 0 !important; min-height: 0 !important; grid-template-columns: 1fr !important; gap: 0 !important; }
  .stage { min-height: 0 !important; margin: 0 !important; }
  .phone-shell { border-radius: 0 !important; box-shadow: none !important; border: none !important; transform: none !important; }
  .phone-shell::before { display: none !important; }
  .phone-status { display: none !important; }
  .phone-screen { padding: 12px 24px 24px !important; }
`;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  recordVideo: { dir: 'c:/tmp/promo-videos/', size: { width: 390, height: 844 } }
});
const page = await context.newPage();

// Warm up — load home to fetch Google Fonts
console.log('Warming up fonts...');
await page.goto('http://localhost:8090/promo-demo/?scene=home', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// Scenes that should scroll (content taller than one screen)
const tallScenes = new Set([
  'onboarding','home','profile',
  'link-result','message-result','number-result','qr-result','screenshot-result','email-header-result',
  'emergency','closing'
]);

const startTime = Date.now();

for (let i = 0; i < scenes.length; i++) {
  const scene = scenes[i];
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[${elapsed}s]  ${String(i + 1).padStart(2, '0')}/${scenes.length}  ${scene}`);

  await page.goto(`http://localhost:8090/promo-demo/?scene=${scene}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: collapsedCSS });
  await page.waitForTimeout(500); // let animation finish

  if (tallScenes.has(scene)) {
    // Pause at top, then smooth-scroll down
    await page.waitForTimeout(800);
    await page.evaluate(async () => {
      const el = document.querySelector('.phone-screen');
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 10) return;
      el.scrollTo({ top: max, behavior: 'smooth' });
      await new Promise(r => setTimeout(r, 4200));
    });
    await page.waitForTimeout(4600);
  } else {
    // Static scene — comfortable reading time
    await page.waitForTimeout(2800);
  }
}

console.log(`Total recording: ${((Date.now() - startTime) / 1000).toFixed(0)}s`);
await context.close();
await browser.close();
console.log('Video saved to c:/tmp/promo-videos/');
