const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  const errs = [];
  page.on('console', msg => { if (msg.type() === 'error') errs.push(msg.text()); });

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
  if (!me) { console.log('ERROR: modal'); await browser.close(); return; }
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
  await page.waitForTimeout(3500);

  // ── Check shift codes ──
  const codes = await page.evaluate(() => {
    const ths = [...document.querySelectorAll('th')];
    const agenTh = ths.find(t => t.textContent.trim() === 'Agen');
    if (!agenTh) return [];
    const rows = [...agenTh.closest('table').querySelectorAll('tbody tr')];
    const s = new Set();
    rows.forEach(r => [...r.querySelectorAll('td')].slice(2, -4).forEach(td => {
      const t = td.textContent.trim();
      if (t && !['OFF','C','L'].includes(t)) s.add(t);
    }));
    return [...s].sort();
  });
  console.log('Shift codes:', codes);

  // ── Scroll to Distribusi table ──
  await page.evaluate(() => {
    const all = [...document.querySelectorAll('*')];
    const el = all.find(e => e.children.length < 5 && e.textContent.includes('Distribusi Agent per Interval'));
    if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'fixed_dist.png' });
  console.log('Screenshot: fixed_dist.png');

  // ── Check zero-coverage in ops intervals ──
  const zeroCheck = await page.evaluate(() => {
    const all = [...document.querySelectorAll('*')];
    const hdr = all.find(e => e.children.length < 5 && e.textContent.includes('Distribusi Agent per Interval'));
    if (!hdr) return { found: false };
    // Walk up DOM until we find a container that has a table
    let el = hdr, table = null;
    while (el && !table) { table = el.querySelector('table'); el = el.parentElement; }
    if (!table) return { found: true, noTable: true };
    const rows = [...table.querySelectorAll('tbody tr')];
    let zeros = 0, opsTotal = 0;
    rows.forEach(r => {
      const tds = [...r.querySelectorAll('td')].slice(2); // skip label + spacer
      tds.forEach(td => {
        const style = window.getComputedStyle(td);
        const bg = style.backgroundColor;
        // grey = rgb(245,245,245) = non-ops day
        const isNonOpsDay = bg === 'rgb(245, 245, 245)';
        if (!isNonOpsDay) {
          opsTotal++;
          if (!td.textContent.trim()) zeros++;
        }
      });
    });
    return { found: true, opsTotal, zeroIntervals: zeros };
  });
  console.log('Zero-coverage check:', JSON.stringify(zeroCheck));

  // ── Column width measurements ──
  const colMeasure = await page.evaluate(() => {
    const tables = [...document.querySelectorAll('table')];
    const result = [];
    tables.forEach(t => {
      const ths = [...t.querySelectorAll('th')].map(th => th.textContent.trim().slice(0, 20));
      const hasRoster = ths.some(h => h === 'Agen');
      const hasDist   = ths.some(h => h.includes('Agen On-Floor'));
      const hasGap    = ths.some(h => h.includes('Gap (Sch'));
      if (!hasRoster && !hasDist && !hasGap) return;

      const tbody = t.querySelector('tbody');
      if (!tbody) return;
      const firstRow = tbody.querySelector('tr');
      if (!firstRow) return;
      const tds = [...firstRow.querySelectorAll('td')];
      const dayTd = tds[2]; // label(0) + spacer(1) + first day col(2)
      if (!dayTd) return;
      const r = dayTd.getBoundingClientRect();
      result.push({
        type: hasRoster ? 'roster' : hasDist ? 'dist' : 'gap',
        dayColW: Math.round(r.width),
        dayColH: Math.round(r.height),
        dayColX: Math.round(r.left),
      });
    });
    return result;
  });
  console.log('Column measurements:', JSON.stringify(colMeasure));
  console.log('Errors:', errs.length ? errs.slice(0,5) : 'none');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
