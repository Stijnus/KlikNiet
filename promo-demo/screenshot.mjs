import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'fs';
if (!existsSync('c:/tmp/promo-shots/fixed')) mkdirSync('c:/tmp/promo-shots/fixed', { recursive: true });
if (!existsSync('c:/tmp/promo-shots/full')) mkdirSync('c:/tmp/promo-shots/full', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 }, deviceScaleFactor: 2 });

const scenes = ['onboarding','home','link-check','message-check','number-check','qr-check','screenshot-check','email-header-check','profile','belgium-alerts','netherlands-alerts','luxembourg-alerts','link-result','message-result','number-result','qr-result','screenshot-result','email-header-result','privacy','emergency','closing'];
const fullScenes = new Set(['onboarding','home','profile','link-result','message-result','number-result','qr-result','screenshot-result','email-header-result','emergency','closing']);
for (const scene of scenes) {
  await page.goto('http://localhost:8090/promo-demo/?scene=' + scene, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: 'html, body { background: transparent !important; }' });

  // ── Fixed: phone-shell at native resolution (scale:1) ──
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--phone-scale', '1');
  });
  const phoneShell = page.locator('.phone-shell');
  const shellBox = await phoneShell.boundingBox();
  await page.screenshot({ path: 'c:/tmp/promo-shots/fixed/' + scene + '.png', clip: shellBox, omitBackground: true });
  console.log(('✓ fixed ' + scene).padEnd(32) + '| ' + Math.round(shellBox.width) + 'x' + Math.round(shellBox.height));

  // ── Full: phone-shell full height (scale:1, no radius, straight bezel) ──
  if (!fullScenes.has(scene)) continue;
  await page.evaluate(() => {
    const shell = document.querySelector('.phone-shell');
    const screen = document.querySelector('.phone-screen');
    if (shell) { shell.style.height = 'auto'; shell.style.overflow = 'visible'; shell.style.borderRadius = '0'; }
    if (screen) { screen.style.height = 'auto'; screen.style.overflow = 'visible'; }
    document.documentElement.style.setProperty('--phone-scale', '1');
  });
  const fullH = await page.locator('.phone-shell').evaluate(el => el.offsetHeight);
  await page.setViewportSize({ width: 1440, height: Math.round(fullH + 500) });
  const fullShell = page.locator('.phone-shell');
  const fullBox = await fullShell.boundingBox();
  await page.screenshot({ path: 'c:/tmp/promo-shots/full/' + scene + '.png', clip: fullBox, omitBackground: true });
  console.log(('✓ full  ' + scene).padEnd(32) + '| ' + Math.round(fullBox.width) + 'x' + Math.round(fullBox.height));
}
await browser.close();
console.log('Done.');
