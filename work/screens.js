// node screens.js <site> <tag> : home portrait, splash, quiz on a phone sideways
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [site, tag, W = 727, H = 312] = process.argv.slice(2);
const OUT = path.join(__dirname, 'out', tag); fs.mkdirSync(OUT, { recursive: true });
const route = p => p.route('http://site.test/**', r => { const u = new URL(r.request().url()); let f = path.join(site, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : 'image/jpeg' }); });
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const res = {};
  { // home, portrait phone
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, screen: { width: 390, height: 844 } });
    const p = await ctx.newPage(); await route(p); await p.goto('http://site.test/'); await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(OUT, 'home-portrait.png') });
    res.note = await p.evaluate(() => { const n = document.querySelector('.panel .turnnote'); if (!n) return null; const r = n.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width), getComputedStyle(n).display]; });
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, screen: { width: 390, height: 844 } });
  const p = await ctx.newPage(); await route(p);
  await p.addInitScript(r => { try { localStorage.setItem('floor-shift-v2', JSON.stringify({ role: r, unlocked: 9, tips: false })); } catch (e) {} }, process.env.ROLE || 'ca');
  await p.goto('http://site.test/'); await p.waitForTimeout(1000);
  await p.screenshot({ path: path.join(OUT, 'home-land.png') });
  await p.goto('http://site.test/index.html#creator'); await p.waitForTimeout(800);
  await p.click('[data-cr="1"]'); await p.waitForTimeout(900);
  await p.screenshot({ path: path.join(OUT, 'splash1.png') });
  res.go = await p.evaluate(() => { const r = document.getElementById('go').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; });
  await p.click('#go'); await p.waitForTimeout(3600);
  let cards = 0, quiz = 0; const t0 = Date.now();
  while (Date.now() - t0 < 150000 && (!res.gotIt || quiz < 1)) {
    await p.waitForTimeout(250);
    if (await p.$('#overlay:not([hidden]) .qopt')) {
      quiz++; await p.screenshot({ path: path.join(OUT, `quiz-${quiz}.png`) });
      res['quiz' + quiz] = await p.evaluate(() => { const r = document.querySelector('.panel.quiz').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight, document.getElementById('overlay').scrollHeight > innerHeight + 1]; });
      await (await p.$$('.qopt'))[0].click(); await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(OUT, `quiz-${quiz}-answered.png`) });
      res['quizA' + quiz] = await p.evaluate(() => { const r = document.querySelector('.panel.quiz').getBoundingClientRect(), q = document.getElementById('qback').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(q.bottom), innerHeight]; });
      await p.click('#qback'); continue;
    }
    if (!res.gotIt && await p.evaluate(() => [...document.querySelectorAll('.fx')].some(f => /got it/i.test(f.textContent)))) { res.gotIt = true; await p.screenshot({ path: path.join(OUT, 'gotit.png') }); }
    if (await p.$('#overlay:not([hidden]) .mrows, #overlay:not([hidden]) #next')) break;
    const card = await p.$('#coachcard');
    if (card) {
      cards++; await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, `coach-${cards}.png`) });
      const ring = await p.$('#coachring'); const bb = await ring.boundingBox();
      await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(500); continue;
    }
    // help anyone with a need so the round moves on
    const act = [];
    for (const c of await p.$$('.client:not(.leaving)')) { const k = await c.evaluate(e => e.querySelector('.bubble').className + '|' + e.querySelector('.bubble').innerHTML.trim().length); if (/ask|opp|alert/.test(k) && !k.endsWith('|0')) act.push(c); }
    if (act.length && Math.random() < .3) { const t = await act[0].$('.token'); try { await t.dispatchEvent('pointerdown'); } catch (e) {} }
  }
  res.cards = cards; res.quiz = quiz;
  console.log(JSON.stringify(res));
  await b.close();
})();
