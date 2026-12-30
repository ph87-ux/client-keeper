// Rush stress test: node hunt.js <siteDir> <role> <w> <h> <tag> [secs] [round]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [site, role, w, h, tag, secs = 90, round = 2] = process.argv.slice(2);
const OUT = path.join(__dirname, 'out', tag); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const phone = +h < 600;
  const ctx = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: phone, isMobile: phone, deviceScaleFactor: +(process.env.DSF || 1) });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('http://site.test/**', r => { const u = new URL(r.request().url()); let f = path.join(site, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : f.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream' }); });
  await p.addInitScript(r => { try { localStorage.setItem('floor-shift-v2', JSON.stringify({ role: r, unlocked: 9, tips: false })); } catch (e) {} }, role);
  await p.goto('http://site.test/#creator'); await p.waitForTimeout(800);
  await p.click(`[data-cr="${round}"]`); await p.waitForTimeout(600);
  await p.click('#go'); await p.waitForTimeout(3300);
  const seen = {}, log = []; let probes = 0, lastTap = 0, shot = 0; const t0 = Date.now();
  while (Date.now() - t0 < +secs * 1000) {
    await p.waitForTimeout(200);
    if (await p.$('#overlay:not([hidden]) .qopt')) { await (await p.$$('.qopt'))[0].click(); await p.waitForTimeout(300); await p.click('#qback'); continue; }
    if (await p.$('#overlay:not([hidden]) .mrows, #overlay:not([hidden]) #next')) break;
    if (await p.$('#overlay:not([hidden])')) { await p.waitForTimeout(300); continue; }
    probes++;
    const ev = await p.evaluate(OVL => {
      const WR = document.getElementById('wrap').getBoundingClientRect();
      const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      const cl = [...document.querySelectorAll('#actors .client:not(.leaving)')].map(c => {
        const bub = c.querySelector('.bubble'), cs = getComputedStyle(bub);
        return { dbg: [c.style.transform, c.style.zIndex, bub.style.cssText, bub.offsetWidth, bub.offsetHeight], bub, tr: c.querySelector('.token').getBoundingClientRect(), r: bub.getBoundingClientRect(), cls: bub.className, t: bub.textContent.trim(),
          on: bub.innerHTML.trim() !== '' && cs.display !== 'none' && +cs.opacity > .2 && cs.visibility !== 'hidden', clip: (bub.offsetHeight < 16 ? 99 : 0) + Math.max(0, bub.scrollWidth - bub.clientWidth) };
      }).filter(c => c.on);
      const out = [];
      for (const c of cl) {
        const off = Math.max(WR.top - c.r.top, c.r.bottom - WR.bottom, WR.left - c.r.left, c.r.right - WR.right);
        if (off > 2) out.push({ k: 'offFloor', d: { t: c.t, cls: c.cls, off: Math.round(off) } });
        if (c.clip > 3) out.push({ k: 'clipped', d: { t: c.t, cls: c.cls, clip: c.clip } });
      }
      for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
        const a = inter(cl[i].r, cl[j].r), mn = Math.min(cl[i].r.width * cl[i].r.height, cl[j].r.width * cl[j].r.height);
        if (a / mn > OVL) out.push({ k: /quiet/.test(cl[i].cls + cl[j].cls) ? 'overlapTimer' : 'overlap', d: { a: cl[i].t, b: cl[j].t, frac: Math.round(a / mn * 100) / 100, da: cl[i].dbg, db: cl[j].dbg } });
      }
      const toks = [...document.querySelectorAll('#actors .client:not(.leaving) .token')].map(t => t.getBoundingClientRect()).filter(r => r.left >= WR.left);
      const tabs = [...document.querySelectorAll('#changing b')].map(t => t.getBoundingClientRect());
      for (const c of cl) {
        for (const t of toks) { if (Math.abs(t.left - c.tr.left) < 1 && Math.abs(t.top - c.tr.top) < 1) continue; if (inter(c.r, t) / (t.width * t.height) > .5) out.push({ k: 'faceCovered', d: { t: c.t } }); }
        if (c.tr.left >= WR.left) for (const t of tabs) if (inter(c.r, t) / (t.width * t.height) > .4) out.push({ k: 'tabCovered', d: { t: c.t } });
        if (!/side/.test(c.cls) && c.bub.style.getPropertyValue('--aa').trim() === '0' && Math.abs(parseFloat(c.bub.style.getPropertyValue('--dy') || 0)) <= 4 && Math.abs(parseFloat(c.bub.style.getPropertyValue('--dx') || 0)) < 20) out.push({ k: 'tailMissing', d: { t: c.t } });
      }
      const sr = document.querySelector('.score').getBoundingClientRect(), cr = document.querySelector('#clock').getBoundingClientRect();
      if (sr.right > cr.left + 1 && sr.bottom > cr.top && sr.top < cr.bottom) out.push({ k: 'scoreOverClock', d: {} });
      if (document.scrollingElement.scrollTop > 0 || document.documentElement.scrollHeight > innerHeight + 1) out.push({ k: 'pageScroll', d: {} });
      return out;
    }, +(process.env.OVL || .15));
    for (const e of ev) { seen[e.k] = (seen[e.k] || 0) + 1; if (seen[e.k] <= 2) { await p.screenshot({ path: path.join(OUT, `${e.k}-${seen[e.k]}.png`) }); log.push(e); } }
    if (shot < 3 && Date.now() - t0 > 20000 + shot * 25000) { shot++; await p.screenshot({ path: path.join(OUT, `rush-${shot}.png`) }); }
    if (Date.now() - lastTap > 2500) {
      lastTap = Date.now();
      const act = [];
      for (const c of await p.$$('.client:not(.leaving)')) { const k = await c.evaluate(e => { const bb = e.querySelector('.bubble'); return bb.innerHTML.trim() ? bb.className : ''; }); if (/ask|opp|alert/.test(k) && !/key/.test(k)) act.push(c); }
      if (act.length) { const t = await act[Math.floor(Math.random() * act.length)].$('.token'); try { await t.dispatchEvent('pointerdown'); } catch (e) {} }
    }
  }
  const geo = await p.evaluate(() => ({ stage: document.getElementById('stage').style.width + 'x' + document.getElementById('stage').style.height, tiny: document.getElementById('stage').classList.contains('tiny'), scale: document.getElementById('stage').style.transform }));
  console.log(JSON.stringify({ tag, probes, geo, counts: seen, log: log.slice(0, 10), errs: errs.slice(0, 5) }));
  await b.close();
})();
