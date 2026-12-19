const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { crc32, deflateSync } = require('node:zlib');
const worker = fs.readFileSync('media/worker.js', 'utf8');
const { paint, compare } = vm.runInThisContext(
  '(function(){let onmessage;' + worker + '\nreturn {paint,compare};})()',
);

test('16-bit display agrees with Float32 for every code and preserves recycled bytes and source values', () => {
  const raw = Uint16Array.from({ length: 65536 * 4 }, (_, i) => ((i >> 2) + (i % 4) * 19719) & 65535);
  const source = raw.slice();
  const img = { raw, w: 256, h: 256, meta: { u16: true, srgb: true } };
  const reference = {
    ...img,
    meta: { float: true, srgb: true },
    raw: Float32Array.from(raw, (x) => x / 65535),
  };
  const recycle = new Uint8ClampedArray(raw.length);
  for (const [space, output, tone, ev, channel] of [
    ['auto', 'srgb', 'linear', 0, 'rgba'],
    ['linear', 'linear', 'linear', 0, 'rgba'],
    ['srgb', 'srgb', 'linear', 1, 'rgb'],
    ['gamma', 'gamma', 'extended', -2, 'rb'],
    ['srgb', 'linear', 'filmic', 1, 'g'],
    ['auto', 'gamma', 'aces', 0, 'a'],
    ['linear', 'srgb', 'reinhard', -2, 'ra'],
  ]) {
    const options = { space, output, tone, ev, channel };
    const actual = paint(img, options, recycle).pixels;
    assert.equal(actual, recycle);
    assert.equal(
      Buffer.compare(Buffer.from(actual.buffer), Buffer.from(paint(reference, options).pixels.buffer)),
      0,
      JSON.stringify(options),
    );
  }
  assert.deepEqual(raw, source);
  const a = { meta: img.meta, w: 1, h: 1, raw: [1, 0, 65535, 0] },
    b = { ...a, meta: {}, raw: [0, 0, 255, 0] };
  for (let i = 0; i < 256; i++) {
    a.raw[1] = i * 257;
    b.raw[1] = i;
    assert.match(compare([a, b], [], { channel: 'g' }), /^0 /);
  }
  assert.match(compare([a, b], [], { channel: 'rgba' }), /^1 /);
  assert.match(compare([a, b], [], { channel: 'rgba', threshold: 1 / 65535 }), /^0 /);
});

function chunk(type, payload) {
  const out = Buffer.alloc(payload.length + 12);
  out.writeUInt32BE(payload.length);
  out.write(type, 4);
  payload.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}
// The odd height makes the last worker responsible for one extra row.
function image(w, h) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header.set([16, 6], 8);
  const rows = Buffer.alloc((w * 8 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = rows.subarray(y * (w * 8 + 1) + 1, (y + 1) * (w * 8 + 1));
    row.fill(Buffer.from([y >> 8, y & 255, 0, 1, 255, 254, 255, 255]));
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('parallel PNG rendering, point queries, reinterpretation and scopes match the portable single worker', async (t) => {
  const browser = await require('playwright-core').chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' },
  );
  t.after(() => browser.close());
  const page = await browser.newPage();
  const script = fs.readFileSync('media/decoder.js', 'utf8');
  const png = image(2048, 2049).toString('base64');
  async function run(simd) {
    const wasm = fs.readFileSync(simd ? 'media/texture-simd.wasm' : 'media/texture.wasm', 'base64');
    return page.evaluate(
      async ({ script, wasm, png, simd }) => {
        const unpack = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
        const code =
          "Object.defineProperty(navigator,'hardwareConcurrency',{value:2});" +
          (simd ? '' : 'self.Worker = undefined;') +
          script;
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
        const w = new Worker(url);
        const request = (msg) =>
          new Promise((resolve, reject) => {
            w.onerror = (e) => reject(Error(e.message));
            w.onmessage = ({ data }) => (data.error ? reject(Error(data.error)) : resolve(data));
            w.postMessage(msg);
          });
        const file = unpack(png);
        const images = [{ selection: [0, 0, 0, 0], display: { space: 'auto', ev: 0, channel: 'rgba' } }];
        const result = request({
          files: [{ name: 'test.png', streamSize: file.byteLength }],
          decoder: unpack(wasm),
          images,
        });
        for (let offset = 0; offset < file.byteLength; offset += 32749)
          w.postMessage({ offset, chunk: file.slice(offset, offset + 32749) });
        const frame = (await result).frames[0],
          bands = frame.bands || [frame.pixels];
        function checksum(arrays) {
          let hash = 0;
          for (const values of arrays)
            for (let i = 0; i < values.length; i++) hash = (Math.imul(hash, 31) + values[i]) | 0;
          return hash;
        }
        const checks = [frame.meta.shape, checksum(bands)];
        for (const y of [0, 1023, 1024, 2048, 2049])
          checks.push((await request({ point: [1337, y] })).samples[0]);
        images[0].display.ev = 1;
        const changed = (await request({ images, recycle: [bands] })).frames[0];
        checks.push(checksum(changed.bands || [changed.pixels]));
        for (const axis of ['x', 'y', 'hist'])
          checks.push(
            checksum((await request({ histogram: { index: 0, ev: false, id: 1, axis } })).histogram),
          );
        const view = frame.meta.choices.find((k) => k === 'R16 G16 B16 A16 UINT');
        if (!view) throw Error('Missing UINT16 view');
        await request({ images, views: [view] });
        checks.push((await request({ point: [0, 2048] })).native[0]);
        await request({ images, views: [''] });
        checks.push((await request({ point: [0, 2048] })).samples[0]);
        w.terminate();
        URL.revokeObjectURL(url);
        return { count: bands.length, checks };
      },
      { script, wasm, png, simd },
    );
  }
  const serial = await run(false),
    parallel = await run(true);
  assert.equal(serial.count, 1);
  assert.equal(parallel.count, 2);
  assert.deepEqual(serial.checks, parallel.checks);
  assert.deepEqual(serial.checks[0], [2048, 2049, 1, 1, 1, 1]);
  assert.deepEqual(serial.checks[5], [2048, 1, 65534, 65535]);
  assert.equal(serial.checks[6], null);
  assert.deepEqual(serial.checks.at(-1), serial.checks[5]);
});
