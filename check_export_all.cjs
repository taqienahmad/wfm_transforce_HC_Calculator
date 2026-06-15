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
      if (ex.length) { ex.sort((a,b)=>a.textContent.length-b.textContent.length); return ex[0]; }
      let inc = els.filter(e => e.textContent.includes(t));
      inc.sort((a,b)=>a.textContent.length-b.textContent.length);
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
    s.call(e, v); e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));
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

  // Enable distribution & calculate
  await page.evaluate(() => { const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='▼'&&b.offsetParent!==null); if(b)b.click(); });
  await page.waitForTimeout(700);
  await click('button,div,span,a', 'Gunakan Distribusi Traffic'); await page.waitForTimeout(700);
  await click('button', 'Hitung FTE'); await page.waitForTimeout(2500);

  // Open Simulasi card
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
  // Generate
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => /Generate/.test(b.textContent) && b.offsetParent !== null);
    const btn = btns.find(b => b.textContent.includes('→')) || btns[btns.length - 1];
    if (btn) { btn.scrollIntoView({block:'center'}); btn.click(); }
  });
  await page.waitForTimeout(4000);

  // Check Export All button exists
  const btnInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null);
    const csvBtn = btns.find(b => b.textContent.includes('Export CSV'));
    const xlsmBtn = btns.find(b => b.textContent.includes('Export All'));
    return {
      csvBtnFound: !!csvBtn,
      xlsmBtnFound: !!xlsmBtn,
      xlsmBtnText: xlsmBtn?.textContent.trim(),
      xlsmBtnTitle: xlsmBtn?.title,
    };
  });
  console.log('Button check:', JSON.stringify(btnInfo));

  // Scroll to buttons and screenshot
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Export All') && b.offsetParent !== null);
    if (btn) btn.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'export_all_btn.png' });
  console.log('Screenshot: export_all_btn.png');

  // Click Export All and check for errors
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Export All') && b.offsetParent !== null);
    if (btn) btn.click();
  });
  await page.waitForTimeout(3000);
  console.log('Console errors after click:', errs.length ? errs.slice(0,5) : 'none');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
