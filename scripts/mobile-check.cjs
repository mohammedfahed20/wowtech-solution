// Test only the loopback Docker preview. No real chats or external requests.
const { webkit, chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8080';

const failures = [];
async function test(engine) {
  const browser = await engine.launch();
  try {
    for (const device of ['iPhone SE', 'iPhone 13', 'iPhone 14 Pro Max']) {
      assert.ok(devices[device]);
      const context = await browser.newContext({ ...devices[device], reducedMotion: 'reduce' });
      const errors = [];
      await context.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin === base) return route.continue();
        if (u.origin === 'https://wa.me') return route.fulfill({status:204});
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', msg => {
        if (/Content Security Policy|Content-Security-Policy/i.test(msg.text())) errors.push(msg.text());
      });
      for (const prefix of ['/', '/ar/']) {
        for (const path of ['', 'clients.html', 'benefits.html']) {
          console.log(engine.name(), device, prefix + path);
          try {
            const res = await page.goto(base + prefix + path);
            assert.equal(res.status(), 200);
            assert.match(res.headers()['content-security-policy'], /frame-ancestors 'none'/);
            assert.equal(res.headers()['x-content-type-options'], 'nosniff');
            assert.equal(res.headers()['referrer-policy'], 'no-referrer');
            assert.equal(res.headers()['x-frame-options'], 'DENY');
            assert.match(res.headers()['permissions-policy'], /camera=\(\)/);
            const overflow = await page.evaluate(() => {
              if (document.documentElement.scrollWidth <= innerWidth + 1) return null;
              const over = Array.from(document.body.querySelectorAll('*')).filter(el => {
                const bounds = el.getBoundingClientRect();
                return bounds.right > innerWidth + 1 && !el.closest('.clients-grid, .benefits-grid, .hero-shell, .brand-crop, .inner-hero-panel');
              });
              return {width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
                elements:over.slice(0,12).map(el => [el.tagName, el.className.toString(),el.getBoundingClientRect().right])};
            });
            if (overflow) failures.push([engine.name(),device,prefix+path,overflow]);
            const menu = page.locator('.menu-toggle');
            await menu.tap();
            await page.locator('.mobile-nav a').first().waitFor({state:'visible'});
            if (!path) {
              await page.locator('.mobile-nav a[href="#clients"]').tap();
              await page.waitForURL('**/#clients');
            } else await menu.tap();
            await page.locator('.mobile-nav').waitFor({state:'hidden'});
            for (const rail of await page.locator('.benefits-grid,.clients-grid').all()) {
              const id = await rail.getAttribute('id');
              if (id === 'clients-rail') {
                const first = rail.locator(':scope > :first-child');
                assert.equal(await first.getAttribute('href'), 'https://www.integraab.com/en/');
                assert.equal(await first.locator('h3').innerText(), 'Integra Management AB');
                await rail.scrollIntoViewIfNeeded();
                const visible = await first.locator('img').evaluate(async img => {
                  await img.decode();
                  const box = img.getBoundingClientRect();
                  return img.naturalWidth === 360 && box.width > 0 && box.height > 0 &&
                    box.left >= 0 && box.right <= innerWidth;
                });
                assert.ok(visible, 'Integra logo should be visible without a horizontal swipe');
              }
              const buttons = page.locator('button[aria-controls="' + id + '"]');
              const pos = () => rail.evaluate(el => Math.abs(el.scrollLeft));
              const max = await rail.evaluate(el => el.scrollWidth - el.clientWidth);
              assert.ok(max > 0);
              for (let i = 0; i < 3; i++) {
                const before = await pos();
                await buttons.last().tap();
                assert.ok(await pos() > before + 2);
              }
              assert.ok(Math.abs(await pos() - max) < 3);
              for (let i = 0; i < 3; i++) await buttons.first().tap();
              assert.ok(await pos() < 3);
              if (engine === chromium) {
                // Native touch events exercise the scroll compositor, including on links.
                await rail.evaluate(el => el.scrollIntoView({block:'center'}));
                const box = await rail.boundingBox();
                const session = await context.newCDPSession(page);
                const swipe = async reversed => {
                  const points = Array.from({length:13}, (_, i) => ({
                    x: box.x + box.width * (0.8 - i * 0.05), y: box.y + box.height / 2
                  }));
                  if (reversed) points.reverse();
                  for (const [i, point] of points.entries()) {
                    await session.send('Input.dispatchTouchEvent', {
                      type: i ? 'touchMove' : 'touchStart', touchPoints: [point]
                    });
                    await page.waitForTimeout(24);
                  }
                  await session.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
                  await page.waitForTimeout(700);
                };
                await swipe(prefix === '/ar/');
                const moved = await pos();
                assert.ok(moved > 10);
                await swipe(prefix !== '/ar/');
                assert.ok(await pos() < moved);
                await session.detach();
              }
            }
            if (!path) {
              await page.locator('.panel-cta').tap();
              await page.waitForURL('**/#contact');
              await page.locator('#project-name').fill('Test');
              await page.locator('#project-email').fill('test@example.com');
              await page.locator('#project-phone').fill('123');
              await page.locator('#project-service').selectOption({index:1});
              await page.locator('#project-details').fill('Test & تجربة');
              const pending = page.waitForRequest(r => r.url().startsWith('https://wa.me/'));
              const [request] = await Promise.all([pending, page.locator('.form-submit').tap({noWaitAfter:true})]);
              const chat = new URL(request.url());
              assert.equal(chat.pathname, '/971521961007');
              assert.ok(chat.searchParams.get('text').includes('Test & تجربة'));
            }
            assert.deepEqual(errors, []);
          } catch (error) {
            console.error(error.message);
            failures.push([engine.name(),device,prefix+path,error.message]);
            errors.length = 0;
          }
        }
      }
      if (device === 'iPhone 13') {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        for (const root of ['/', '/ar/']) {
          await page.goto(base + root);
          await page.locator('summary').tap();
          await page.locator('.mobile-nav a[href="#benefits"]').tap();
          await page.waitForURL('**/#benefits');
          await page.locator('button[aria-controls="benefits-rail"]').last().tap();
          assert.ok(await page.locator('#benefits-rail').evaluate(el => Math.abs(el.scrollLeft) > 0));
          assert.deepEqual(errors, []);
        }
      }
      await context.close();
    }
  } finally { await browser.close(); }
}
(async () => {
  for (const engine of [webkit, chromium]) await test(engine);
  if (failures.length) throw Error(JSON.stringify(failures));
  console.log('Mobile checks passed');
})().catch(e => {console.error(e); process.exitCode = 1;});
