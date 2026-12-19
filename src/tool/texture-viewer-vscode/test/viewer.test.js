const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

test('webview worker, zoom, pan, samples and panel', async (t) => {
  const browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
  );
  t.after(() => browser.close());
  const server = http.createServer((req, res) => {
    const file = path.basename(req.url) || 'index.html';
    if (
      !['index.html', 'viewer.js', 'viewer.css', 'decoder.js', 'texture.wasm', 'texture-simd.wasm'].includes(
        file,
      )
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    const data = fs.readFileSync('media/' + file);
    res.setHeader(
      'Content-Type',
      { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', wasm: 'application/wasm' }[
        file.split('.').pop()
      ],
    );
    res.end(
      file === 'index.html'
        ? data
            .toString()
            .replaceAll('@source', "'self'")
            .replaceAll('@root', '')
            .replace('@dock', 'bottom')
            .replace('@grid', 'on')
        : data,
    );
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => console.error(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.addInitScript(() => {
    window.acquireVsCodeApi = () => ({
      getState: () => JSON.parse(localStorage.getItem('state')),
      setState: (s) => localStorage.setItem('state', JSON.stringify(s)),
      postMessage: (m) => (window.ready = m.action),
    });
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html');
  await page.waitForFunction(() => window.ready === 'ready', null, { timeout: 5000 });
  async function send(...files) {
    await page.evaluate(
      (list) =>
        window.postMessage(
          {
            files: list.map(([name, bytes], i) => ({
              name,
              path: '/textures/' + i + '/' + name,
              buffer: Uint8Array.from(bytes).buffer,
            })),
          },
          '*',
        ),
      files,
    );
    await page.waitForFunction(
      (name) =>
        document.querySelector('#files').textContent.includes(name) && !document.querySelector('.error'),
      files[0][0],
      { timeout: 5000 },
    );
    assert.equal(await page.locator('.error').count(), 0, await page.locator('#status').textContent());
  }

  async function checkBounds() {
    await page.click('#fit');
    await page.mouse.move(2, 2);
    const bounds = () =>
      page.evaluate(() =>
        ['aside', '#stage', '#a'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()),
      );
    const before = await bounds();
    const { x, y, width, height } = before[2];
    const cx = x + width / 2,
      cy = y + height / 2;
    await page.mouse.move(cx, cy);
    await page.waitForFunction(() => document.querySelector('#sample').textContent.includes('0x'));
    assert.deepEqual(await bounds(), before);
    await page.mouse.click(cx, cy);
    await page.waitForSelector('.pin:not([hidden])');
    await page.mouse.move(before[0].x + 4, before[0].y + 4);
    assert.deepEqual(await bounds(), before);
    await page.mouse.click(cx, cy);
    await page.waitForSelector('.pin:not([hidden])', { state: 'hidden' });
    assert.deepEqual(await bounds(), before);
  }

  // Hold a real worker request so every paint during the transition can be
  // checked independently of machine speed and decoder startup time.
  const solid = (r, g, b) => [...Buffer.from('P6\n1 1\n255\n'), r, g, b];
  await send(['red.ppm', solid(255, 0, 0)]);
  assert.equal(await page.isVisible('#status'), false);
  const displayBorder = () =>
    page.locator('#display').evaluate((el) => getComputedStyle(el).borderRightWidth);
  assert.equal(await displayBorder(), '0px');
  await page.evaluate(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data, ...args) {
      // The browser supplies uncompressed pixels for these files. Neither
      // loading nor reinterpreting them should require the Rust decoder.
      if (['demo.jpeg', 'demo.webp'].includes(data.files?.[0]?.name)) delete data.decoder;
      if (data.files?.[0].name.startsWith('held')) {
        window.releaseLoad = () => post.call(this, data, ...args);
        return;
      }
      return post.call(this, data, ...args);
    };
    window.paints = [];
    function observe() {
      const c = document.querySelector('#a');
      const rgba = c.getContext('2d').getImageData(0, 0, 1, 1).data;
      window.paints.push([document.querySelector('#files').textContent, ...rgba].join('/'));
      window.observerId = requestAnimationFrame(observe);
    }
    observe();
  });
  const hold = async (name) => {
    await page.evaluate(
      ({ name, bytes }) => {
        window.releaseLoad = null;
        window.postMessage({ files: [{ name, buffer: Uint8Array.from(bytes).buffer }] }, '*');
      },
      { name, bytes: solid(0, 255, 0) },
    );
    await page.waitForFunction(() => !!window.releaseLoad);
  };
  await hold('held-green.ppm');
  await page.waitForFunction(() => window.paints.length >= 4);
  await page.evaluate(() => window.releaseLoad());
  await page.waitForFunction(() => window.paints.at(-1) === 'held-green.ppm/0/255/0/255');
  assert.deepEqual(
    await page.evaluate(() => {
      cancelAnimationFrame(window.observerId);
      return [...new Set(window.paints)];
    }),
    ['red.ppm/255/0/0/255', 'held-green.ppm/0/255/0/255'],
  );
  await hold('held-stale.ppm');
  await send(['blue.ppm', solid(0, 0, 255)]);
  await page.evaluate(() => {
    window.releaseLoad();
    window.postMessage({ files: [{ name: 'broken.dds', buffer: new ArrayBuffer(1) }] }, '*');
  });
  await page.waitForSelector('#status.error');
  assert.equal(await page.textContent('#files'), 'blue.ppm');
  assert.deepEqual(
    await page.locator('#a').evaluate((c) => [...c.getContext('2d').getImageData(0, 0, 1, 1).data]),
    [0, 0, 255, 255],
  );

  for (const ext of ['png', 'jpeg', 'webp']) {
    const bytes = await page.evaluate(
      async (type) =>
        Array.from(
          new Uint8Array(
            await (
              await new OffscreenCanvas(4, 2).getContext('2d').canvas.convertToBlob({ type: 'image/' + type })
            ).arrayBuffer(),
          ),
        ),
      ext,
    );
    await send(['demo.' + ext, bytes]);
    if (ext === 'png') continue;
    await page.selectOption('#view', 'R8 G8 B8 A8 UINT');
    await page.waitForFunction(() => document.querySelector('#details').textContent.includes('UINT'));
    await page.selectOption('#view', '');
    await page.waitForFunction(
      (name) => document.querySelector('#details').textContent.includes(name),
      ext.toUpperCase(),
    );
  }
  const { dds, cube: makeCube } = require('./fixtures');
  await send(['demo.jxl', [...Buffer.from('/woAcLASCAAQAFgASxiLFcIJ7JiWcAERACJwsWEa7XV/AQ==', 'base64')]]);
  assert.match(await page.textContent('#details'), /JPEG XL/);
  // Constant HDR endpoint block, including all three depth planes of the 3D variant.
  for (const size of [4, 3]) {
    const z = size === 4 ? 1 : 3;
    const hdr = [
      0x13,
      0xab,
      0xa1,
      0x5c,
      size,
      size,
      z,
      size,
      0,
      0,
      size,
      0,
      0,
      z,
      0,
      0,
      252,
      255,
      255,
      255,
      255,
      255,
      255,
      255,
      0,
      64,
      0,
      60,
      0,
      56,
      0,
      60,
    ];
    await send(['hdr-' + size + '.astc', hdr]);
    const name = 'ASTC ' + (z === 1 ? '4x4 HDR' : '3x3x3 HDR');
    await page.selectOption('#view', name);
    await page.waitForFunction((n) => document.querySelector('#details').textContent.includes(n), name);
    if (z === 3) {
      await page.fill('#slice', '2');
      await page.locator('#slice').press('Tab');
    }
    const rect = await page.locator('#a').boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.waitForFunction(() => /2\s+1\s+0\.5\s+1/.test(document.getElementById('sample').textContent));
  }
  await send(['signed.dds', [...dds(1, 1, 1, 1, 1, 31, Buffer.from([128, 129, 0, 127]))]]);
  await page.locator('.pane').first().click();
  await page.waitForFunction(() =>
    /R\s+-128\s+0x80\s+-1\.000000/.test(document.querySelector('#sample').textContent),
  );
  assert.equal(await page.textContent('#view option:checked'), 'Original · R8 G8 B8 A8 SNORM');
  assert.match(await page.textContent('#details'), /R8 G8 B8 A8 SNORM/);
  assert.equal(await page.getAttribute('#files .filename', 'title'), '/textures/0/signed.dds');
  const formatUI = await page
    .locator('#details, #view option')
    .evaluateAll((els) => els.map((el) => el.textContent + ' ' + el.title).join('\n'));
  assert.doesNotMatch(formatUI, /DXGI|D3D9|Vulkan|Metal|\bGL\b/);
  await page.selectOption('#view', 'R8 G8 B8 A8 UINT');
  await page.waitForFunction(
    () =>
      document.querySelector('#sample').textContent.includes('128  129') &&
      !document.querySelector('#sample').textContent.includes('0x80'),
  );
  const typed = dds(1, 1, 1, 1, 1, 27, Buffer.from([0, 0, 128, 63]));
  await send(['typeless.dds', [...typed]]);
  await page.selectOption('#view', 'R32 FLOAT');
  await page.waitForFunction(() => document.querySelector('#details').textContent.includes('R32 FLOAT'));
  assert.equal(await page.locator('#view option[value="R16 UINT"]').count(), 0);
  await page.selectOption('#view', '');
  await page.waitForFunction(() => document.querySelector('#details').textContent.includes('TYPELESS'));
  const cube = makeCube();
  await send(['cube.dds', [...cube]]);
  await checkBounds();
  assert.equal(await page.locator('#face option').count(), 6);
  await page.selectOption('#face', '5');
  await page.selectOption('#mip', '2');
  await page.waitForFunction(() => document.querySelector('#a').width === 4);

  assert.equal(await page.locator('body').getAttribute('class'), 'bottom');
  const grid = page.locator('.grid path').first();
  assert.ok(await grid.getAttribute('d'));
  const box = await page.locator('#a').boundingBox();
  const clip = {
    x: Math.floor(box.x + box.width / 2) - 2,
    y: Math.floor(box.y + box.height / 2) - 2,
    width: 5,
    height: 5,
  };
  async function snapshot() {
    const bytes = await page.screenshot({ clip });
    return page.evaluate(
      async (data) => {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(data)], { type: 'image/png' }));
        const ctx = new OffscreenCanvas(5, 5).getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        return [...ctx.getImageData(0, 0, 5, 5).data];
      },
      [...bytes],
    );
  }
  const inverted = await snapshot();
  await page.uncheck('#grid');
  const plain = await snapshot();
  for (let i = 0; i < 25; i++)
    for (let c = 0; c < 3; c++) {
      const k = 4 * i + c;
      assert.equal(inverted[k], i % 5 === 2 || Math.floor(i / 5) === 2 ? 255 - plain[k] : plain[k]);
    }
  await page.check('#grid');
  await page.click('#actual');
  assert.equal(await grid.getAttribute('d'), null);
  assert.equal(await page.textContent('#zoom'), '100%');
  const center = await page.locator('#a').boundingBox();
  const cx = center.x + 2,
    cy = center.y + 2;
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -400);
  await page.waitForFunction(() => document.querySelector('#zoom').textContent !== '100%');
  const after = await page.locator('#a').boundingBox();
  assert.ok(Math.abs(after.x + after.width / 2 - cx) < 1);
  await page.mouse.down();
  await page.mouse.move(cx + 42, cy);
  await page.mouse.up();
  assert.ok(Math.abs((await page.locator('#a').boundingBox()).x - after.x - 42) < 1);
  await page.mouse.dblclick(cx, cy);
  await page.mouse.click(cx, cy);
  await page.waitForSelector('.pin:not([hidden])');
  const marker = page.locator('.pin').first();
  assert.ok(await marker.isVisible());
  const image = await page.locator('#a').boundingBox();
  const clickTexel = async (col, row) =>
    page.mouse.click(image.x + ((col + 0.5) * image.width) / 4, image.y + ((row + 0.5) * image.height) / 4);
  await clickTexel(0, 0);
  await page.waitForFunction(() => document.querySelector('#coords').textContent === 'Pinned (0, 0)');
  await clickTexel(1, 0);
  await page.waitForFunction(() => document.querySelector('#coords').textContent === 'Pinned (1, 0)');
  assert.ok(await marker.isVisible());
  await clickTexel(1, 0);
  assert.equal(await marker.isVisible(), false);
  await clickTexel(2, 2);
  const beforePin = await marker.boundingBox();
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 15, cy + 10);
  await page.mouse.up();
  await page.waitForFunction(
    (left) => Math.abs(document.querySelector('.pin').getBoundingClientRect().left - left - 15) < 1,
    beforePin.x,
  );
  await page.click('#actual');
  assert.equal((await marker.boundingBox()).width, 11);
  await page.focus('#view');
  await page.keyboard.press('Escape');
  assert.equal(await marker.isVisible(), false);
  await page.waitForFunction(() => document.querySelector('#sample').textContent.includes('RGBA'));

  const pair = [...Buffer.from('P6\n2 1\n255\n'), 255, 0, 0, 0, 0, 0];
  const other = pair.slice();
  other[other.length - 1] = 255;
  await send(['first.dds', [...cube]], ['second.ppm', other]);
  assert.equal(await page.locator('[role=tab]').count(), 2);
  await page.selectOption('#mip', '2');
  await page.waitForFunction(() => document.querySelector('#a').width === 4);
  const layoutBoxes = () =>
    page.evaluate(() =>
      ['#stage', '#a', 'aside'].map((id) => document.querySelector(id).getBoundingClientRect().toJSON()),
    );
  assert.equal(
    await page.locator('#view').evaluate((el) =>
      Array.from(el.parentElement.childNodes)
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent)
        .join('')
        .trim(),
    ),
    '',
  );
  assert.equal(await displayBorder(), '0px');
  const originalBoxes = await layoutBoxes();
  await page.check('#histogram');
  assert.deepEqual(await layoutBoxes(), originalBoxes);
  assert.equal(await page.isVisible('#toggleHist'), false);
  await page.keyboard.press('Escape');
  assert.equal(await page.isChecked('#histogram'), false);
  assert.deepEqual(await layoutBoxes(), originalBoxes);
  const histogram = () => page.locator('#hist').evaluate((el) => el.toDataURL());
  assert.equal(await page.isVisible('#luminance'), false);
  await page.click('#toggleHist');
  assert.equal(await page.isVisible('#luminance'), true);
  assert.equal(await page.isChecked('#histogram'), true);
  assert.equal(await page.locator('#plots canvas').count(), 5);
  await page.waitForFunction(() => document.querySelector('#plots').hasAttribute('aria-valuetext'));
  const firstHistogram = await histogram();
  await page.click('#fileTab1');
  await page.waitForFunction(
    (first) => document.querySelector('#hist').toDataURL() !== first,
    firstHistogram,
  );
  // A two-column fixture makes axis reversal and dropped peaks unambiguous.
  const scope = page.locator('#scopePlot');
  const scopePixel = (x, y) =>
    scope.evaluate((el, [x, y]) => Array.from(el.getContext('2d').getImageData(x, y, 1, 1).data), [x, y]);
  assert.equal(await page.inputValue('#scopeMode'), 'hist');
  await page.selectOption('#scopeMode', 'wave');
  await page.waitForFunction(() => document.querySelector('#scopePlot').width === 256);
  assert.equal(await page.inputValue('#scopeChannel'), 'i');
  await page.selectOption('#scopeChannel', 'r');
  assert.deepEqual(await scopePixel(2, 0), [255, 0, 0, 255]);
  assert.deepEqual(await scopePixel(250, 127), [255, 0, 0, 255]);
  await page.selectOption('#scopeMode', 'parade');
  assert.equal(await scope.evaluate((el) => el.width), 768);
  assert.deepEqual(await scopePixel(260, 127), [83, 255, 144, 255]);
  await page.selectOption('#scopeMode', 'overlay');
  assert.deepEqual(await scopePixel(250, 0), [0, 0, 255, 255]);
  await page.selectOption('#scopeAxis', 'y');
  await page.waitForFunction(() => document.querySelector('#scopePlot').width === 128);
  assert.deepEqual(await scopePixel(127, 120), [182, 0, 182, 255]);
  await page.selectOption('#scopeMode', 'parade');
  assert.equal(await scope.evaluate((el) => el.height), 768);
  await scope.hover();
  assert.match(await page.textContent('#scopeReadout'), /Y 0/);
  await page.selectOption('#scopeMode', 'hist');
  await page.selectOption('#histScale', 'ev');
  await page.waitForFunction(() => document.querySelector('#histMax').textContent === '+16 EV');
  await page.locator('#plots').press('Home');
  assert.equal(await page.getAttribute('#plots', 'aria-valuenow'), '0');
  await page.click('#closeHist');
  assert.equal(await page.isChecked('#histogram'), false);
  assert.equal(await page.isVisible('#luminance'), false);
  assert.equal(await page.isVisible('#mip'), false);
  assert.equal(await page.locator('[role=tabpanel] select[aria-label^=Reinterpret]').count(), 1);
  assert.equal(await page.isVisible('#view'), true);
  assert.match(await page.textContent('#details'), /2 × 1/);
  assert.deepEqual(
    await page.locator('#space option').evaluateAll((options) => options.map((o) => [o.label, o.title])),
    [
      ['Auto', 'Use the color encoding inferred from the file.'],
      ['sRGB', 'Treat input pixels as encoded in sRGB.'],
      ['Linear', 'Treat input pixels as encoded in linear RGB.'],
      ['Gamma 2.2', 'Treat input pixels as encoded in RGB with a gamma of 2.2.'],
    ],
  );
  assert.equal(await page.locator('#tools #checker, #tools #grid').count(), 2);
  await page.selectOption('#tone', 'extended');
  await page.fill('#white', '3');
  await page.press('#white', 'Enter');
  await page.selectOption('#output', 'gamma');
  await page.fill('#gamma', '1.8');
  await page.press('#gamma', 'Enter');
  await page.selectOption('#space', 'gamma');
  await page.selectOption('#view', 'R8 G8 B8 A8 UINT');
  await page.waitForFunction(() => document.querySelector('#details').textContent.includes('UINT'));
  await page.locator('#fileTab1').press('ArrowLeft');
  assert.equal(await page.inputValue('#mip'), '2');
  assert.equal(await page.inputValue('#tone'), 'linear');
  assert.equal(await page.inputValue('#output'), 'srgb');
  assert.equal(await page.isVisible('#white'), false);
  assert.equal(await page.isVisible('#gamma'), false);
  assert.equal(await page.inputValue('#space'), 'auto');
  assert.equal(await page.inputValue('#view'), '');
  await page.click('#fileTab1');
  assert.equal(await page.inputValue('#space'), 'gamma');
  assert.equal(await page.inputValue('#white'), '3');
  assert.equal(await page.inputValue('#gamma'), '1.8');
  assert.equal(await page.isVisible('#white'), true);
  assert.equal(await page.isVisible('#gamma'), true);
  assert.equal(await page.inputValue('#view'), 'R8 G8 B8 A8 UINT');
  await page.click('#reset');
  assert.equal(await page.inputValue('#tone'), 'linear');
  assert.equal(await page.inputValue('#output'), 'srgb');
  assert.equal(await page.inputValue('#gamma'), '2.2');
  await send(['same.ppm', pair], ['same.ppm', other]);
  assert.deepEqual(await page.locator('#files .filename').evaluateAll((nodes) => nodes.map((n) => n.title)), [
    '/textures/0/same.ppm',
    '/textures/1/same.ppm',
  ]);
  // Two identical storage layouts share the same select element and option list.
  // Change its value and immediately switch tabs while a render may still be pending.
  const formatControl = await page.locator('#view').elementHandle();
  await page.selectOption('#view', 'R8 G8 B8 A8 UINT');
  await page.uncheck('#checker');
  await page.click('#fileTab1');
  assert.equal(await page.getAttribute('#imageControls', 'aria-labelledby'), 'fileTab1');
  assert.equal(await page.getAttribute('#fileTab1', 'aria-selected'), 'true');
  assert.equal(await page.inputValue('#view'), '');
  assert.equal(await page.isChecked('#checker'), true);
  await page.selectOption('#view', 'R32 FLOAT');
  await page.waitForFunction(() => document.querySelector('#details').textContent.includes('R32 FLOAT'));
  await page.locator('#fileTab1').press('Home');
  assert.equal(await page.inputValue('#view'), 'R8 G8 B8 A8 UINT');
  assert.equal(await page.isChecked('#checker'), false);
  assert.equal(await formatControl.evaluate((el) => el === document.querySelector('#view')), true);
  await page.check('#checker');
  await page.locator('#fileTab0').press('End');
  assert.equal(await page.inputValue('#view'), 'R32 FLOAT');
  await send(['a.ppm', pair], ['b.ppm', other]);
  assert.match(await page.textContent('#details'), /R8 G8 B8 UNORM/);
  assert.deepEqual(
    await page
      .locator('button,input,select,canvas,output')
      .evaluateAll((els) => els.filter((el) => !el.title).map((el) => el.id)),
    [],
  );
  await page.click('#fit');
  const pos = await page.locator('#a').boundingBox();
  await page.mouse.click(pos.x + pos.width / 4, pos.y + pos.height / 2);
  await page.waitForFunction(() => document.querySelectorAll('.pin:not([hidden])').length === 2);
  const second = await page.locator('#b').boundingBox();
  const selectedTab = () => page.locator('#files [aria-selected=true]').textContent();
  await page.mouse.click(second.x + second.width * 0.75, second.y + second.height / 2);
  assert.equal(await selectedTab(), 'b.ppm');
  await page.mouse.move(pos.x + pos.width / 4, pos.y + pos.height / 2);
  await page.mouse.down();
  await page.mouse.move(pos.x + pos.width / 4 + 12, pos.y + pos.height / 2);
  await page.mouse.up();
  assert.equal(await selectedTab(), 'b.ppm');
  await page.click('#fit');
  await page.waitForFunction(
    () =>
      document.querySelector('#coords').textContent === 'Pinned (1, 0)' &&
      /B\s+255\s+0xFF/.test(document.querySelector('#sample').textContent),
  );
  assert.equal(await page.locator('.pin:visible').count(), 2);
  const readings = page.locator('#sample .reading');
  assert.equal(await readings.count(), 2);
  async function checkSharedInspector() {
    const shared = page.locator('aside > #texels');
    const panel = await page.locator('aside').boundingBox();
    const controls = page.locator('#imageControls');
    const box = await controls.boundingBox();
    const initial = await shared.boundingBox();
    assert.ok(initial.y >= box.y + box.height - 0.01);
    assert.ok(initial.width >= panel.width - 2);
    assert.equal(await shared.evaluate((el) => el.scrollHeight <= el.clientHeight), true);
    const values = await readings.allTextContents();
    assert.ok(values.every((v) => v.includes('0x')));
    const delta = await page.textContent('#delta');
    await controls.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await page.click('#fileTab1');
    assert.deepEqual(await shared.boundingBox(), initial);
    assert.deepEqual(await readings.allTextContents(), values);
    assert.equal(await page.textContent('#delta'), delta);
    await page.click('#fileTab0');
    await controls.evaluate((el) => (el.scrollTop = 0));
  }
  await checkSharedInspector();
  assert.equal(await page.textContent('#delta'), 'Difference (RGBA)  0  0  1  0');
  const pinned = await readings.allTextContents();
  const [first, secondReading] = await Promise.all([
    readings.first().boundingBox(),
    readings.last().boundingBox(),
  ]);
  assert.equal(first.y, secondReading.y);
  assert.ok(secondReading.x > first.x);
  const stable = await page.locator('aside').boundingBox();
  await page.click('#fileTab1');
  assert.deepEqual(await readings.allTextContents(), pinned);
  assert.deepEqual(await page.locator('aside').boundingBox(), stable);
  await page.mouse.click(pos.x + pos.width * 0.75, pos.y + pos.height / 2);
  assert.equal(await selectedTab(), 'a.ppm');
  assert.equal(await page.locator('.pin:visible').count(), 0);
  await page.click('#fileTab1');
  await page.uncheck('#channels input[value=b]');
  await page.waitForFunction(() => document.querySelector('#stats').textContent.startsWith('0 / 2'));
  assert.equal(await page.locator('#channel').count(), 0);
  assert.deepEqual(
    await page.locator('#channels input:checked').evaluateAll((boxes) => boxes.map((b) => b.value)),
    ['r', 'g', 'a'],
  );
  await page.waitForFunction(
    () => document.querySelector('#b').getContext('2d').getImageData(1, 0, 1, 1).data[2] === 0,
  );
  await page.click('#reset');
  await page.waitForFunction(() => document.querySelector('#stats').textContent.startsWith('1 / 2'));
  await page.click('#fileTab0');
  const pairBox = await page.locator('#a').boundingBox();
  await page.mouse.move(pairBox.x + pairBox.width / 4, pairBox.y + pairBox.height / 2);
  await page.waitForFunction(() =>
    document.querySelector('#sample').textContent.includes('b.ppm · RGBA decoded'),
  );
  assert.match(await page.textContent('#sample'), /R\s+255\s+0xFF\s+1\.000000/);
  assert.equal(await page.textContent('#delta'), 'Difference (RGBA)  0  0  0  0');
  assert.match(await page.textContent('#stats'), /1 \/ 2 changed/);
  await page.selectOption('#mode', 'stack');
  await page.waitForFunction(
    () =>
      document.getElementById('b').getBoundingClientRect().y >
      document.getElementById('a').getBoundingClientRect().y,
  );
  const bottomImage = await page.locator('#b').boundingBox();
  await page.mouse.click(bottomImage.x + bottomImage.width / 4, bottomImage.y + bottomImage.height / 2);
  assert.equal(await selectedTab(), 'b.ppm');
  await page.selectOption('#mode', 'binary');
  const pixel = () => Array.from(document.getElementById('a').getContext('2d').getImageData(1, 0, 1, 1).data);
  await page.waitForFunction(
    () => document.getElementById('a').getContext('2d').getImageData(1, 0, 1, 1).data[1] === 35,
  );
  assert.deepEqual(await page.evaluate(pixel), [255, 35, 85, 255]);
  await page.selectOption('#mode', 'heat');
  await page.waitForFunction(
    () => document.getElementById('a').getContext('2d').getImageData(1, 0, 1, 1).data[1] === 0,
  );
  assert.deepEqual(await page.evaluate(pixel), [255, 0, 0, 255]);
  await page.fill('#threshold', '1');
  await page.waitForFunction(() => document.getElementById('stats').textContent.startsWith('0 / 2'));
  assert.equal(await page.locator('body > header, body > footer, main > header, main > footer').count(), 0);
  assert.equal(
    await page
      .locator('button, input, select, output, #status')
      .evaluateAll((els) => els.every((el) => el.closest('aside, #luminance, #toggleHist'))),
    true,
  );
  assert.equal((await page.locator('#stage').boundingBox()).y, 0);
  await page.selectOption('#mode', 'wipe');
  await page.click('#fit');
  assert.equal(await page.locator('.grid path[d]:not([d=""])').count(), 2);
  await page.locator('#wipe').evaluate((el) => {
    el.value = '25';
    el.dispatchEvent(new Event('input'));
  });
  assert.match(await page.locator('#b').evaluate((el) => getComputedStyle(el.parentNode).clipPath), /25%/);
  const stage = await page.locator('#stage').boundingBox();
  await page.mouse.click(2, stage.height / 2);
  assert.equal(await selectedTab(), 'b.ppm');
  const wipeImage = await page.locator('#a').boundingBox();
  await page.mouse.click((wipeImage.x + stage.width / 4) / 2, stage.height / 2);
  assert.equal(await selectedTab(), 'a.ppm');
  await page.mouse.click(wipeImage.x + wipeImage.width * 0.75, stage.height / 2);
  assert.equal(await selectedTab(), 'b.ppm');
  await page.mouse.move(stage.x + stage.width / 4, stage.y + stage.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.75, stage.y + stage.height / 2);
  await page.mouse.up();
  assert.equal(await page.inputValue('#wipe'), '75');
  await page.selectOption('#mode', 'toggle');
  await page.click('#fileTab0');
  await page.click('#flip');
  await page.mouse.click(stage.width / 2, stage.height / 2);
  assert.equal(await selectedTab(), 'b.ppm');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#a'), false);
  assert.equal(await page.isVisible('#b'), true);
  assert.equal(await page.getAttribute('#flip .filename', 'title'), '/textures/0/a.ppm');
  await page.setViewportSize({ width: 1500, height: 1400 });
  const packed = await page.locator('#imageControls').evaluate((controls) => {
    const panel = controls.parentElement;
    const before = panel.offsetHeight;
    controls.style.alignItems = 'start';
    const tallest = Array.from(controls.children).sort((a, b) => b.offsetHeight - a.offsetHeight)[0];
    const excess = controls.clientHeight - tallest.offsetHeight;
    tallest.style.paddingBottom = parseFloat(getComputedStyle(tallest).paddingBottom) + 72 + 'px';
    const growth = panel.offsetHeight - before;
    tallest.style.removeProperty('padding-bottom');
    controls.style.removeProperty('align-items');
    return { excess, growth, restored: panel.offsetHeight === before };
  });
  assert.deepEqual(packed, { excess: 0, growth: 72, restored: true });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.uncheck('#grid');
  assert.equal(await page.isVisible('#compare'), false);
  await page.mouse.click(1260, 710, { button: 'right' });
  assert.equal(await page.isVisible('#commands'), true);
  assert.equal(await page.isVisible('#history'), false);
  const menuBox = await page.locator('#commands').boundingBox();
  assert.ok(menuBox.x + menuBox.width <= 1280 && menuBox.y + menuBox.height <= 720);
  await page.keyboard.press('Escape');
  await page.keyboard.down('Control');
  await page.mouse.click(110, 100);
  await page.keyboard.up('Control');
  assert.equal(await page.isVisible('#commands'), true);
  assert.equal(await page.locator('#unpin').count(), 0);
  await page.click('#dock');
  assert.equal(await page.locator('body').getAttribute('class'), 'side');
  await page.setViewportSize({ width: 430, height: 640 });
  assert.ok(await page.locator('aside').evaluate((el) => el.scrollWidth <= el.clientWidth));
  assert.equal((await page.locator('#stage').boundingBox()).height, 640);
  await checkSharedInspector();
  await page.click('#toggleHist');
  assert.equal(await page.isVisible('#luminance'), true);
  await page.uncheck('#histogram');
  assert.equal(await page.isVisible('#toggleHist'), true);
  const stacked = await readings.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  assert.equal(stacked[0].x, stacked[1].x);
  assert.ok(stacked[1].y > stacked[0].y);
  await page.setViewportSize({ width: 235, height: 390 });
  assert.equal(await page.locator('#imageControls').evaluate((el) => el.offsetWidth), 240);
  assert.ok(await page.locator('aside').evaluate((el) => el.scrollWidth > el.clientWidth));
  await page.keyboard.press('Shift+F10');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  assert.ok((await page.locator('#texels').boundingBox()).width >= 384);
  await page.mouse.click(20, 20, { button: 'right' });
  await page.click('#dock');
  await page.setViewportSize({ width: 430, height: 640 });
  await page.check('#histogram');
  await page.selectOption('#scopeMode', 'wave');
  await page.reload();
  assert.equal(await page.inputValue('#scopeMode'), 'wave');
  assert.equal(await page.inputValue('#scopeChannel'), 'r');
  assert.equal(await page.inputValue('#scopeAxis'), 'y');
  await page.waitForSelector('body.side');
  assert.equal(await page.inputValue('#histScale'), 'ev');
  assert.equal(await page.isVisible('#luminance'), true);
  assert.equal(await page.isChecked('#histogram'), true);
  await page.click('#closeHist');
  await page.reload();
  await page.waitForSelector('#toggleHist');
  assert.equal(await page.inputValue('#histScale'), 'ev');
  assert.equal(await page.isChecked('#histogram'), false);
  assert.equal(await page.isChecked('#grid'), false);
  await page.waitForFunction(() => window.ready === 'ready');
  await page.evaluate(() =>
    window.postMessage({ files: [{ name: 'broken.dds', buffer: new ArrayBuffer(1) }] }, '*'),
  );
  await page.waitForSelector('#status.error');
  await page.mouse.click(20, 20, { button: 'right' });
  await page.click('#reload');
  await page.waitForFunction(() => window.ready === 'reload');
  await send(['recovered.dds', [...cube]]);
  assert.equal(await page.locator('#a').evaluate((c) => c.width), 16);
  await checkBounds();
});

test('overview loads all four packaged examples offline and preserves viewer defaults', async (t) => {
  const browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
  );
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const html = fs
    .readFileSync('media/overview.html', 'utf8')
    .replaceAll('@source', "'self'")
    .replaceAll('@root', '/media')
    .replaceAll('@shots', '/screenshots');
  await page.addInitScript(() => {
    window.messages = [];
    window.acquireVsCodeApi = () => ({ postMessage: (m) => window.messages.push(m) });
  });
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== 'https://overview.invalid') return route.abort();
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: html });
    if (!/^\/(media\/overview\.(css|js)|screenshots\/[a-z]+\.png)$/.test(pathname)) return route.abort();
    return route.fulfill({ path: pathname.slice(1) });
  });
  await page.goto('https://overview.invalid/');
  await page.check('#defaultViewer');
  for (const width of [960, 320]) {
    await page.setViewportSize({ width, height: 720 });
    for (const name of ['textures', 'diff', 'texels', 'scopes']) {
      const button = page.locator('[aria-controls="' + name + '"]');
      await button.click();
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('figure:visible').count(), 1);
      await page.locator('#' + name + ' img').evaluate((img) => img.decode());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  assert.ok(await page.isChecked('#defaultViewer'));
  assert.deepEqual(await page.evaluate(() => window.messages), [
    { action: 'ready' },
    { action: 'defaultViewer', value: true },
  ]);
});
