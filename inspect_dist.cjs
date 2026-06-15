const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  page.on('console', msg => { if (msg.type() === 'error') console.log('ERR:', msg.text()); });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('isLoggedIn', 'true'));
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  async function click(sel, t) {
    const h = await page.evaluateHandle(({sel, t}) => {
      const els = [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null);
      let ex = els.filter(e => e.textContent.trim() === t);
      if (ex.length) { ex.sort((a,b) => a.textContent.length - b.textContent.length); return ex[0]; }
      let inc = els.filter(e => e.textContent.includes(t));
      inc.sort((a,b) => a.textContent.length - b.textContent.length);
      return inc[0];
    }, {sel, t});
    const el = h.asElement();
    if (el) { await el.click(); return true; }
    return false;
  }

  await click('a,button,div,span', 'Workforce Planning'); await page.waitForTimeout(800);
  await click('a,button,div,span', 'Voice & Digital FTE'); await page.waitForTimeout(1500);

  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Phone') && d.querySelectorAll('*').length < 40);
    for (const r of rows) { const sw = r.querySelector('input[type="checkbox"],[role="switch"],button'); if (sw) { sw.click(); return; } }
  });
  await page.waitForTimeout(800);

  // Set July volume
  await click('button,div,span', 'Set Volume'); await page.waitForTimeout(700);
  await click('button,div,span,a', 'Forecast Volume Bulanan'); await page.waitForTimeout(500);
  const m = await page.evaluateHandle(() =>
    [...document.querySelectorAll('div')].find(e => e.textContent.includes('Forecast Volume Bulanan') && e.querySelectorAll('input').length > 0));
  const me = m.asElement();
  const mi = await me.$('input[type="month"]');
  await mi.evaluate((e, v) => {
    const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    s.call(e, v);
    e.dispatchEvent(new Event('input', {bubbles:true}));
    e.dispatchEvent(new Event('change', {bubbles:true}));
  }, '2026-07');
  await page.waitForTimeout(200);
  const inps = await me.$$('input');
  for (const inp of inps) {
    const vis = await inp.evaluate(e => !!e.offsetParent);
    const tp  = await inp.evaluate(e => e.type);
    const vl  = await inp.evaluate(e => e.value);
    if (vis && tp === 'number' && (vl === '' || vl === '0')) { await inp.fill('6000'); break; }
  }
  await click('button', '+ Tambah'); await page.waitForTimeout(500);
  await click('button', 'Simpan Volume'); await page.waitForTimeout(700);

  // Enable distribution
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '▼' && b.offsetParent !== null);
    if (b) b.click();
  });
  await page.waitForTimeout(700);
  await click('button,div,span,a', 'Gunakan Distribusi Traffic'); await page.waitForTimeout(700);
  await click('button', 'Hitung FTE'); await page.waitForTimeout(2500);

  // Open Simulasi card & Generate
  const ch = await page.evaluateHandle(() => {
    let el = [...document.querySelectorAll('*')].find(e => e.children.length < 6 && e.textContent.trim().startsWith('🗓') && e.textContent.includes('Simulasi Jadwal Shift'));
    while (el && !(el.innerText && el.innerText.includes('Simulasi Jadwal Shift') && el.querySelector && el.querySelector('button'))) el = el.parentElement;
    return el;
  });
  const ce = ch.asElement();
  if (ce) {
    await ce.scrollIntoViewIfNeeded();
    const hh = await ce.evaluateHandle(c => [...c.querySelectorAll('*')].find(e => e.textContent.trim().startsWith('🗓Simulasi Jadwal Shift')));
    const hhe = hh.asElement();
    if (hhe) { await hhe.click(); await page.waitForTimeout(1000); }
  }
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => /Generate/.test(b.textContent) && b.offsetParent !== null);
    const btn = btns.find(b => b.textContent.includes('→')) || btns[btns.length - 1];
    if (btn) { btn.scrollIntoView({block:'center'}); btn.click(); }
  });
  await page.waitForTimeout(4000);

  // Detailed zero-coverage analysis
  const detail = await page.evaluate(() => {
    const all = [...document.querySelectorAll('*')];
    const hdr = all.find(e => e.children.length < 5 && e.textContent.trim().includes('Distribusi Agent per Interval'));
    if (!hdr) return { found: false };
    let el = hdr, table = null;
    while (el && !table) { table = el.querySelector('table'); el = el.parentElement; }
    if (!table) return { found: true, noTable: true };

    const rows = [...table.querySelectorAll('tbody tr')];
    const result = { found: true, rows: rows.length, cells: [] };

    rows.forEach((r, ri) => {
      const label = r.querySelector('td')?.textContent.trim();
      const tds = [...r.querySelectorAll('td')].slice(2); // skip label + spacer
      tds.forEach((td, ci) => {
        const bg = window.getComputedStyle(td).backgroundColor;
        const txt = td.textContent.trim();
        const isGray = bg === 'rgb(245, 245, 245)';
        if (!isGray && (!txt || txt === '0')) {
          result.cells.push({ row: label, col: ci, bg, txt });
        }
      });
    });
    result.totalOpsRows = rows.length;

    // Also check what colors are actually used
    const bgCounts = {};
    rows.forEach(r => {
      [...r.querySelectorAll('td')].slice(2).forEach(td => {
        const bg = window.getComputedStyle(td).backgroundColor;
        bgCounts[bg] = (bgCounts[bg] || 0) + 1;
      });
    });
    result.bgColors = Object.entries(bgCounts).map(([k,v]) => `${k}: ${v}`).slice(0, 10);

    return result;
  });
  console.log('Detailed zero check:', JSON.stringify(detail, null, 2));

  // Scroll to Distribusi table and screenshot
  await page.evaluate(() => {
    const tables = [...document.querySelectorAll('table')];
    for (const t of tables) {
      const ths = [...t.querySelectorAll('th')].map(h => h.textContent.trim());
      if (ths.some(h => h.includes('Agen On-Floor') || h.includes('Agent per Interval'))) {
        t.scrollIntoView({ block: 'start', behavior: 'instant' });
        return;
      }
    }
    // fallback: find header text
    const hdr = [...document.querySelectorAll('*')].find(e => e.children.length < 5 && e.textContent.trim().includes('Distribusi Agent per Interval'));
    if (hdr) hdr.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'dist_inspect.png' });
  console.log('Screenshot: dist_inspect.png');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
