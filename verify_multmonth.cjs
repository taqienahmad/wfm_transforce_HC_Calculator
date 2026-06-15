// Verifikasi skenario multi-bulan: June + September di forecastMonths,
// simulasi untuk masing-masing bulan → harus S0x bukan P/S/M
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 2000, height: 1100 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('isLoggedIn', 'true'));
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  async function clickByText(selector, txt) {
    const h = await page.evaluateHandle(({sel, t}) => {
      const els = [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null);
      let exact = els.filter(e => e.textContent.trim() === t);
      if (exact.length) { exact.sort((a,b) => a.textContent.length - b.textContent.length); return exact[0]; }
      let inc = els.filter(e => e.textContent.includes(t));
      inc.sort((a,b) => a.textContent.length - b.textContent.length);
      return inc[0];
    }, {sel: selector, t: txt});
    const el = h.asElement();
    if (el) { await el.click(); return true; }
    return false;
  }

  // Navigate
  await clickByText('a,button,div,span', 'Workforce Planning');
  await page.waitForTimeout(800);
  await clickByText('a,button,div,span', 'Voice & Digital FTE');
  await page.waitForTimeout(1200);

  // Enable Phone channel
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Phone') && d.querySelectorAll('*').length < 40);
    for (const r of rows) { const sw = r.querySelector('input[type="checkbox"], [role="switch"], button'); if (sw) { sw.click(); return; } }
  });
  await page.waitForTimeout(800);

  // Add BOTH months at once: open modal once, add June then September
  console.log('=== Adding June + September forecast volumes ===');
  await clickByText('button,div,span', 'Set Volume');
  await page.waitForTimeout(700);
  await clickByText('button,div,span,a', 'Forecast Volume Bulanan');
  await page.waitForTimeout(500);

  // Helper: add a month entry in the open modal
  async function addMonthEntry(monthVal, volumeVal) {
    const modal = await page.evaluateHandle(() =>
      [...document.querySelectorAll('div')].find(e =>
        e.textContent.includes('Forecast Volume Bulanan') && e.querySelectorAll('input').length > 0));
    const modalEl = modal.asElement();
    if (!modalEl) { console.log('modal not found for', monthVal); return false; }

    const monthInput = await modalEl.$('input[type="month"]');
    if (monthInput) {
      await monthInput.evaluate((e, v) => {
        const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        s.call(e, v);
        e.dispatchEvent(new Event('input', {bubbles:true}));
        e.dispatchEvent(new Event('change', {bubbles:true}));
      }, monthVal);
      await page.waitForTimeout(200);
    }

    const inputs = await modalEl.$$('input');
    for (const inp of inputs) {
      const visible = await inp.evaluate(e => !!e.offsetParent);
      const type = await inp.evaluate(e => e.type);
      const val = await inp.evaluate(e => e.value);
      if (visible && type === 'number' && (val === '' || val === '0')) {
        await inp.click({ clickCount: 3 });
        await inp.fill(String(volumeVal));
        break;
      }
    }
    await clickByText('button', '+ Tambah');
    await page.waitForTimeout(500);
    console.log(`Added ${monthVal} volume=${volumeVal}`);
    return true;
  }

  await addMonthEntry('2026-06', 5000);
  await addMonthEntry('2026-09', 8000);

  // Verify both months in table
  const tableRows = await page.evaluate(() => {
    const modal = [...document.querySelectorAll('div')].find(e =>
      e.textContent.includes('Forecast Volume Bulanan') && e.querySelectorAll('input').length > 0);
    if (!modal) return [];
    return [...modal.querySelectorAll('tbody tr')].map(r => r.textContent.replace(/\s+/g,' ').trim().slice(0,40));
  });
  console.log('forecast table rows:', tableRows);

  // Save
  await clickByText('button', 'Simpan Volume');
  await page.waitForTimeout(800);

  // Expand row, enable distribution
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '▼' && b.offsetParent !== null);
    if (b) b.click();
  });
  await page.waitForTimeout(800);
  await clickByText('button,div,span,a', 'Gunakan Distribusi Traffic');
  await page.waitForTimeout(800);

  // Hitung FTE
  await clickByText('button', 'Hitung FTE');
  await page.waitForTimeout(3000);

  // Open Simulasi card
  const cardHandle = await page.evaluateHandle(() => {
    let el = [...document.querySelectorAll('*')].find(e => e.children.length < 6 && e.textContent.trim().startsWith('🗓') && e.textContent.includes('Simulasi Jadwal Shift'));
    while (el && !(el.innerText && el.innerText.includes('Simulasi Jadwal Shift') && el.querySelector && el.querySelector('button'))) el = el.parentElement;
    return el;
  });
  const card = cardHandle.asElement();
  if (card) {
    await card.scrollIntoViewIfNeeded();
    const h = await card.evaluateHandle(c => [...c.querySelectorAll('*')].find(e => e.textContent.trim().startsWith('🗓Simulasi Jadwal Shift')));
    const hEl = h.asElement();
    if (hEl) { await hEl.click(); await page.waitForTimeout(1000); }
  }

  // Check dropdown options
  const dropdown = await page.evaluate(() => {
    const s = [...document.querySelectorAll('select')].filter(s => s.offsetParent !== null)
      .find(s => [...s.options].some(o => o.value.includes('2026')));
    return s ? { value: s.value, opts: [...s.options].map(o => ({v: o.value, t: o.text.trim()})) } : null;
  });
  console.log('\nDropdown:', JSON.stringify(dropdown));

  async function runGenerateAndCheck(monthKey, label) {
    console.log(`\n=== Generate for ${label} ===`);
    // Select month
    await page.evaluate((mk) => {
      const s = [...document.querySelectorAll('select')].filter(s => s.offsetParent !== null)
        .find(s => [...s.options].some(o => o.value.includes('2026')));
      if (s && [...s.options].some(o => o.value === mk)) {
        const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        nativeSetter.call(s, mk);
        s.dispatchEvent(new Event('change', {bubbles:true}));
      }
    }, monthKey);
    await page.waitForTimeout(500);

    // Generate
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll('button')].filter(b => /Generate/.test(b.textContent) && b.offsetParent !== null);
      const btn = btns.find(b => b.textContent.includes('→')) || btns[btns.length-1];
      if (btn) { btn.scrollIntoView({block:'center'}); btn.click(); }
    });
    await page.waitForTimeout(3000);

    const info = await page.evaluate(() => {
      const ths = [...document.querySelectorAll('th')];
      const agenTh = ths.find(t => t.textContent.trim() === 'Agen');
      if (!agenTh) return { found: false };
      const table = agenTh.closest('table');
      const rows = [...table.querySelectorAll('tbody tr')];
      const codes = new Set();
      rows.forEach(row => {
        const cells = [...row.querySelectorAll('td')];
        cells.slice(2, cells.length - 4).forEach(td => {
          const t = td.textContent.trim();
          if (t && t !== 'OFF' && t !== 'C' && t !== 'L') codes.add(t);
        });
      });
      const hint = [...document.querySelectorAll('*')].find(e => e.textContent.includes('Pagi/Siang/Malam') && e.children.length < 4);
      return { found: true, rows: rows.length, uniqueCodes: [...codes].sort(), psmHint: !!hint };
    });
    console.log(`${label} roster:`, JSON.stringify(info));
    await page.screenshot({ path: `multi_${monthKey.replace('-','')}.png` });
    return info;
  }

  const juneInfo = await runGenerateAndCheck('2026-06', 'June 2026');
  const sepInfo  = await runGenerateAndCheck('2026-09', 'September 2026');

  const juneOK = juneInfo.uniqueCodes?.some(c => /^S\d{2}$/.test(c)) && !juneInfo.psmHint;
  const sepOK  = sepInfo.uniqueCodes?.some(c => /^S\d{2}$/.test(c)) && !sepInfo.psmHint;

  console.log('\n=== RESULTS ===');
  console.log(juneOK ? '✅ PASS' : '❌ FAIL', `June 2026:`, juneInfo.uniqueCodes);
  console.log(sepOK  ? '✅ PASS' : '❌ FAIL', `Sep  2026:`, sepInfo.uniqueCodes);
  console.log('Errors:', errors.length > 0 ? errors.slice(0,5) : 'none');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
