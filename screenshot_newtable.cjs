const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
  page.on('console', msg => { if (msg.type() === 'error') console.log('ERR:', msg.text()); });

  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('isLoggedIn', 'true'));
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  async function clickByText(sel, t) {
    const h = await page.evaluateHandle(({sel,t}) => {
      const els = [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null);
      let exact = els.filter(e => e.textContent.trim() === t);
      if (exact.length) { exact.sort((a,b)=>a.textContent.length-b.textContent.length); return exact[0]; }
      let inc = els.filter(e => e.textContent.includes(t));
      inc.sort((a,b)=>a.textContent.length-b.textContent.length); return inc[0];
    }, {sel,t});
    const el = h.asElement(); if (el) { await el.click(); return true; } return false;
  }

  await clickByText('a,button,div,span', 'Workforce Planning'); await page.waitForTimeout(800);
  await clickByText('a,button,div,span', 'Voice & Digital FTE'); await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Phone') && d.querySelectorAll('*').length < 40);
    for (const r of rows) { const sw = r.querySelector('input[type="checkbox"],[role="switch"],button'); if (sw) { sw.click(); return; } }
  });
  await page.waitForTimeout(800);

  // Add July volume
  await clickByText('button,div,span', 'Set Volume'); await page.waitForTimeout(700);
  await clickByText('button,div,span,a', 'Forecast Volume Bulanan'); await page.waitForTimeout(500);
  const modal = await page.evaluateHandle(() =>
    [...document.querySelectorAll('div')].find(e => e.textContent.includes('Forecast Volume Bulanan') && e.querySelectorAll('input').length > 0));
  const modalEl = modal.asElement();
  const mi = await modalEl.$('input[type="month"]');
  await mi.evaluate((e,v) => { const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; s.call(e,v); e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); }, '2026-07');
  await page.waitForTimeout(200);
  const inps = await modalEl.$$('input');
  for (const inp of inps) { const vis=await inp.evaluate(e=>!!e.offsetParent); const tp=await inp.evaluate(e=>e.type); const vl=await inp.evaluate(e=>e.value); if(vis&&tp==='number'&&(vl===''||vl==='0')){ await inp.fill('6000'); break; } }
  await clickByText('button','+ Tambah'); await page.waitForTimeout(500);
  await clickByText('button','Simpan Volume'); await page.waitForTimeout(700);

  // Enable distribution
  await page.evaluate(() => { const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='▼'&&b.offsetParent!==null); if(b)b.click(); });
  await page.waitForTimeout(700);
  await clickByText('button,div,span,a','Gunakan Distribusi Traffic'); await page.waitForTimeout(700);
  await clickByText('button','Hitung FTE'); await page.waitForTimeout(2500);

  // Open Simulasi card and Generate
  const cardH = await page.evaluateHandle(() => {
    let el = [...document.querySelectorAll('*')].find(e => e.children.length<6 && e.textContent.trim().startsWith('🗓') && e.textContent.includes('Simulasi Jadwal Shift'));
    while (el && !(el.innerText && el.innerText.includes('Simulasi Jadwal Shift') && el.querySelector && el.querySelector('button'))) el = el.parentElement;
    return el;
  });
  const card = cardH.asElement();
  if (card) {
    await card.scrollIntoViewIfNeeded();
    const hh = await card.evaluateHandle(c => [...c.querySelectorAll('*')].find(e => e.textContent.trim().startsWith('🗓Simulasi Jadwal Shift')));
    const hhEl = hh.asElement(); if (hhEl) { await hhEl.click(); await page.waitForTimeout(800); }
  }
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b=>/Generate/.test(b.textContent)&&b.offsetParent!==null);
    const btn = btns.find(b=>b.textContent.includes('→'))||btns[btns.length-1];
    if(btn){btn.scrollIntoView({block:'center'});btn.click();}
  });
  await page.waitForTimeout(3000);

  // Scroll to "Distribusi Agent per Interval"
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find(e =>
      e.textContent.includes('Distribusi Agent per Interval') && e.children.length < 6);
    if (el) el.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'newtable.png' });
  console.log('Screenshot saved: newtable.png');

  // Check table exists and has data
  const tableInfo = await page.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find(e =>
      e.textContent.includes('Distribusi Agent per Interval') && e.children.length < 6);
    if (!el) return { found: false };
    const section = el.closest('div[style]');
    const table = section?.querySelector('table');
    if (!table) return { found: true, hasTable: false };
    const trs = [...table.querySelectorAll('tbody tr')];
    const codes = new Set();
    trs.forEach(tr => [...tr.querySelectorAll('td')].slice(1).forEach(td => {
      const t = td.textContent.trim(); if (t && /^\d+$/.test(t)) codes.add(+t);
    }));
    return { found: true, hasTable: true, bodyRows: trs.length, values: [...codes].sort((a,b)=>a-b) };
  });
  console.log('New table info:', JSON.stringify(tableInfo));

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
