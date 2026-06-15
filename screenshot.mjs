import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

async function login() {
  await page.goto('http://localhost:3000');
  await page.evaluate(() => localStorage.setItem('isLoggedIn', 'true'));
  await page.reload();
  await page.waitForLoadState('networkidle');
}

// ── Screenshot 1: Voice & Digital FTE ────────────────────────────────────────
await login();
await page.locator('button', { hasText: 'Voice & Digital FTE' }).first().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: 'screenshot_voice_digital_fte.png', fullPage: true });
console.log('Saved: screenshot_voice_digital_fte.png');

// Debug: list buttons after Voice & Digital FTE navigation
const buttons = await page.locator('button').allTextContents();
console.log('Buttons after VoiceDigital navigation:', buttons.slice(0, 30));

// ── Screenshot 2: Outbound FTE ───────────────────────────────────────────────
// From Voice & Digital FTE view, click FTE Calculator sub-nav group
// The sub-nav should be in the header area. Let's find it.
const fteButtons = await page.locator('button').all();
for (const btn of fteButtons) {
  const text = await btn.textContent();
  if (text && text.includes('FTE Calculator')) {
    console.log('Found FTE Calculator button:', JSON.stringify(text));
    await btn.click();
    await page.waitForTimeout(400);

    // Now find Outbound FTE in dropdown
    const outboundBtn = page.locator('button', { hasText: 'Outbound FTE' });
    if (await outboundBtn.count() > 0) {
      await outboundBtn.first().click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: 'screenshot_outbound_fte.png', fullPage: true });
      console.log('Saved: screenshot_outbound_fte.png');
    } else {
      console.log('Outbound FTE button not found after clicking FTE Calculator');
      const allBtns = await page.locator('button').allTextContents();
      console.log('All buttons now:', allBtns);
      await page.screenshot({ path: 'screenshot_debug2.png' });
    }
    break;
  }
}

await browser.close();
console.log('Done.');
