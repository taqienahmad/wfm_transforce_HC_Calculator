const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 2000, height: 1100 } });
  const errors = [];
  const consoleLogs = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', msg => {
    const txt = msg.text();
    if (msg.type() === 'error') errors.push('console: ' + txt);
    if (txt.includes('[generate]') || txt.includes('[calcIntervalHCMatrix]')) consoleLogs.push(txt);
  });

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

  // Navigate to Voice & Digital FTE
  await clickByText('a,button,div,span', 'Workforce Planning');
  await page.waitForTimeout(800);
  await clickByText('a,button,div,span', 'Voice & Digital FTE');
  await page.waitForTimeout(1200);

  // Toggle Phone channel on
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Phone') && d.querySelectorAll('*').length < 40);
    for (const r of rows) { const sw = r.querySelector('input[type="checkbox"], [role="switch"], button'); if (sw) { sw.click(); return; } }
  });
  await page.waitForTimeout(800);

  // Step 1: Open volume modal and set volume for JULY 2026
  console.log('=== Step 1: Set volume for July 2026 ===');
  await clickByText('button,div,span', 'Set Volume');
  await page.waitForTimeout(800);
  await clickByText('button,div,span,a', 'Forecast Volume Bulanan');
  await page.waitForTimeout(500);

  const modal = await page.evaluateHandle(() => {
    const els = [...document.querySelectorAll('div')];
    return els.find(e => e.textContent.includes('Forecast Volume Bulanan') && e.querySelectorAll('input').length > 0);
  });
  const modalEl = modal.asElement();
  if (!modalEl) { console.log('ERROR: modal not found'); process.exit(1); }

  // Set month to July 2026
  const monthInput = await modalEl.$('input[type="month"]');
  if (monthInput) {
    await monthInput.click({ clickCount: 3 });
    await monthInput.type('2026-07');
    await page.waitForTimeout(200);
    await monthInput.evaluate(e => {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(e, '2026-07');
      e.dispatchEvent(new Event('input', {bubbles:true, cancelable:true}));
      e.dispatchEvent(new Event('change', {bubbles:true, cancelable:true}));
    });
    await page.waitForTimeout(300);
    const newVal = await monthInput.evaluate(e => e.value);
    console.log('month input value:', newVal);
  }

  // Fill volume
  const inputs = await modalEl.$$('input');
  for (const inp of inputs) {
    const visible = await inp.evaluate(e => !!e.offsetParent);
    const type = await inp.evaluate(e => e.type);
    const val = await inp.evaluate(e => e.value);
    if (visible && type === 'number' && (val === '' || val === '0')) {
      await inp.click(); await inp.fill('6000');
      console.log('filled volume = 6000 for July');
      break;
    }
  }

  const added = await clickByText('button', '+ Tambah');
  console.log('clicked + Tambah:', added);
  await page.waitForTimeout(600);

  const addedEntry = await modalEl.evaluate(e => {
    const rows = [...e.querySelectorAll('tbody tr')];
    return rows.map(r => r.textContent.replace(/\s+/g,' ').trim()).join(' | ');
  });
  console.log('modal table after add:', addedEntry);

  const saved = await clickByText('button', 'Simpan Volume');
  console.log('clicked Simpan:', saved);
  await page.waitForTimeout(800);

  // Step 2: Expand row settings, enable distribution
  console.log('\n=== Step 2: Enable distribution ===');
  // First expand the row
  const expanded = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')];
    const b = btns.find(b => b.textContent.trim() === '▼' && b.offsetParent !== null);
    if (b) { b.click(); return 'expanded'; }
    return 'no expand btn found';
  });
  console.log('expand row:', expanded);
  await page.waitForTimeout(800);

  // Find and show all buttons visible after expansion
  const visibleBtns = await page.evaluate(() => {
    return [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null)
      .map(b => b.textContent.trim().slice(0, 60))
      .filter(t => t.length > 0);
  });
  console.log('visible buttons after expand:', visibleBtns.slice(0, 20));

  // Click distribution toggle
  const distClicked = await clickByText('button,div,span,a', 'Gunakan Distribusi Traffic');
  console.log('clicked Gunakan Distribusi Traffic:', distClicked);
  await page.waitForTimeout(800);

  // Check what the distribution button now shows (toggled state)
  const distBtnText = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null);
    const b = btns.find(b => b.textContent.includes('Distribusi') || b.textContent.includes('distribusi'));
    return b ? b.textContent.trim() : 'not found';
  });
  console.log('distribution button text after toggle:', distBtnText);

  // Step 3: Hitung FTE
  console.log('\n=== Step 3: Hitung FTE ===');
  await clickByText('button', 'Hitung FTE');
  await page.waitForTimeout(3000);

  // Print any diagnostic logs from calcIntervalHCMatrix
  console.log('\n--- Diagnostic logs so far:', consoleLogs.length, 'entries ---');
  consoleLogs.forEach(l => console.log(' ', l));
  consoleLogs.length = 0;

  await page.screenshot({ path: 'july_step2.png' });

  // Step 4: Open Simulasi Jadwal Shift card
  console.log('\n=== Step 4: Simulasi Jadwal Shift ===');
  const cardHandle = await page.evaluateHandle(() => {
    const els = [...document.querySelectorAll('*')];
    let el = els.find(e => e.children.length < 6 && e.textContent.trim().startsWith('🗓') && e.textContent.includes('Simulasi Jadwal Shift'));
    while (el && !(el.innerText && el.innerText.includes('Simulasi Jadwal Shift') && el.querySelector && el.querySelector('button'))) el = el.parentElement;
    return el;
  });
  const card = cardHandle.asElement();
  if (card) {
    await card.scrollIntoViewIfNeeded();
    const header = await card.evaluateHandle((c) => [...c.querySelectorAll('*')].find(e => e.textContent.trim().startsWith('🗓Simulasi Jadwal Shift')));
    const headerEl = header.asElement();
    if (headerEl) { await headerEl.click(); await page.waitForTimeout(1000); }
  }

  // Check selected month dropdown value
  const monthDropdown = await page.evaluate(() => {
    const selects = [...document.querySelectorAll('select')].filter(s => s.offsetParent !== null);
    for (const s of selects) {
      const opts = [...s.options].map(o => o.value);
      if (opts.some(v => v.includes('2026'))) return { value: s.value, opts: opts.join(', ') };
    }
    return null;
  });
  console.log('Simulasi month dropdown:', JSON.stringify(monthDropdown));

  // If showing July, great. If not, try to select July.
  if (monthDropdown && !monthDropdown.value.includes('2026-07')) {
    const changed = await page.evaluate(() => {
      const selects = [...document.querySelectorAll('select')].filter(s => s.offsetParent !== null);
      for (const s of selects) {
        const opts = [...s.options].map(o => o.value);
        if (opts.includes('2026-07')) {
          s.value = '2026-07';
          s.dispatchEvent(new Event('change', {bubbles:true}));
          return '2026-07 selected';
        }
      }
      return 'could not select July';
    });
    console.log('month select change:', changed);
    await page.waitForTimeout(500);
  }

  // Click Generate
  const genClicked = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => /Generate/.test(b.textContent) && b.offsetParent !== null);
    const actionBtn = btns.find(b => b.textContent.includes('→')) || btns[btns.length-1];
    if (actionBtn) { actionBtn.scrollIntoView({block:'center'}); actionBtn.click(); return actionBtn.textContent.trim(); }
    return null;
  });
  console.log('clicked generate:', genClicked);
  await page.waitForTimeout(3000);

  // Print diagnostic logs from generate()
  console.log('\n--- Diagnostic logs after generate:', consoleLogs.length, 'entries ---');
  consoleLogs.forEach(l => console.log(' ', l));

  // Step 5: Inspect shift codes in roster
  console.log('\n=== Step 5: Inspect shift codes ===');
  const rosterInfo = await page.evaluate(() => {
    const ths = [...document.querySelectorAll('th')];
    const agenTh = ths.find(t => t.textContent.trim() === 'Agen');
    if (!agenTh) return { found: false };
    const table = agenTh.closest('table');
    const rows = [...table.querySelectorAll('tbody tr')];
    if (!rows.length) return { found: true, rows: 0, note: 'no tbody rows' };
    const codes = new Set();
    rows.forEach(row => {
      const cells = [...row.querySelectorAll('td')];
      cells.slice(2, cells.length - 4).forEach(td => {
        const t = td.textContent.trim();
        if (t && t !== 'OFF' && t !== 'C' && t !== 'L') codes.add(t);
      });
    });
    const hint = [...document.querySelectorAll('*')].find(e => e.textContent.includes('Pagi/Siang/Malam') && e.children.length < 4);
    return {
      found: true,
      rows: rows.length,
      uniqueCodes: [...codes].sort(),
      psmHintShown: !!hint,
    };
  });
  console.log('roster info:', JSON.stringify(rosterInfo, null, 2));

  await page.evaluate(() => {
    const ths = [...document.querySelectorAll('th')];
    const agenTh = ths.find(t => t.textContent.trim() === 'Agen');
    if (agenTh) { const r = agenTh.closest('table').getBoundingClientRect(); window.scrollTo(0, r.top + window.scrollY - 80); }
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'july_step3.png' });

  console.log('\n=== RESULT ===');
  const hasPSM = rosterInfo.uniqueCodes?.some(c => ['P','S','M'].includes(c));
  const hasSXX = rosterInfo.uniqueCodes?.some(c => /^S\d{2}$/.test(c));
  if (hasPSM) console.log('❌ FAIL: P/S/M blok masih muncul:', rosterInfo.uniqueCodes);
  else if (hasSXX) console.log('✅ PASS: Kode berbasis jam terdeteksi:', rosterInfo.uniqueCodes);
  else console.log('⚠️  UNKNOWN: Kode tak terduga:', rosterInfo.uniqueCodes, 'rows=', rosterInfo.rows);
  console.log('Console errors:', errors.length > 0 ? errors : 'none');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
