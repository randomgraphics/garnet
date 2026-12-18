const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({ TextDecoder, performance });
vm.runInContext(fs.readFileSync('media/worker.js', 'utf8'), ctx);
const start = performance.now();
const moduleWasm = new WebAssembly.Module(fs.readFileSync('media/texture.wasm'));
console.log('Wasm compile ms', Math.round(performance.now() - start));
function load(kind, data, selection = [0, 0, 0, 0]) {
  const wasm = new WebAssembly.Instance(moduleWasm).exports;
  const address = wasm.reserve(data.length);
  new Uint8Array(wasm.memory.buffer, address, data.length).set(data);
  const img = { kind, wasm, name: 'fixture' };
  ctx.select(img, selection);
  return img;
}
function dds(w, h, depth, layers, mips, fmt, data) {
  const b = Buffer.alloc(148);
  b.write('DDS ');
  b.write('DX10', 84);
  for (const [offset, v] of [
    [4, 124],
    [8, 0x2100f | (depth > 1 ? 0x800000 : 0)],
    [12, h],
    [16, w],
    [20, 4 * w],
    [24, depth > 1 ? depth : 0],
    [28, mips],
    [76, 32],
    [80, 4],
    [108, 0x401008],
    [112, depth > 1 ? 0x200000 : 0],
    [128, fmt],
    [132, depth > 1 ? 4 : 3],
    [140, layers],
  ])
    b.writeUInt32LE(v, offset);
  return Buffer.concat([b, data]);
}
test('DDS mip, array and volume offsets, truncated and malformed surfaces', () => {
  const bytes = Buffer.concat([Buffer.alloc(16, 11), Buffer.alloc(16, 22), Buffer.alloc(4, 33)]);
  const vol = load(1, dds(2, 2, 2, 1, 2, 28, bytes));
  assert.deepEqual([...vol.meta.shape], [2, 2, 2, 2, 1, 1]);
  assert.equal(vol.raw[0], 11);
  ctx.select(vol, [0, 0, 0, 1]);
  assert.equal(vol.raw[0], 22);
  ctx.select(vol, [1, 0, 0, 1]);
  assert.equal(vol.raw[0], 33);
  assert.equal(vol.key, '1/0/0/0');
  const arr = load(1, dds(2, 2, 1, 2, 1, 29, bytes), [0, 1, 0, 0]);
  assert.equal(arr.raw[0], 22);
  assert.equal(arr.meta.srgb, true);
  assert.throws(() => load(1, dds(2, 2, 1, 1, 1, 28, Buffer.alloc(1))), /Truncated/);
  assert.throws(() => load(1, Buffer.alloc(0)));
  assert.throws(() => load(1, dds(99999, 1, 1, 1, 1, 28, Buffer.alloc(4))));
});
test('DX10 BC1-7, cube faces, warm surface timings', () => {
  for (const fmt of [71, 74, 77, 80, 83, 95, 98]) {
    const img = load(1, dds(4, 4, 1, 1, 1, fmt, Buffer.alloc(16)));
    assert.equal(img.raw.length, 64);
    if (fmt === 95) assert.equal(img.meta.float, true);
  }
  const cube = load(1, fs.readFileSync('../../../media/texture/cube1.dds'));
  for (let f = 0; f < 6; f++)
    for (let m = 0; m < 5; m++) {
      ctx.select(cube, [m, 0, f, 0]);
      assert.equal(cube.w, 16 >> m);
    }
  const file = fs.readFileSync('../../../media/model/R.F.R01/RF001.dds');
  const timings = [];
  for (let i = 0; i < 6; i++) {
    const t = performance.now(),
      img = load(1, file);
    timings.push(+(performance.now() - t).toFixed(2));
    const old = img.raw;
    ctx.select(img, [0, 0, 0, 0]);
    assert.equal(old, img.raw);
    assert.equal(img.w, 512);
  }
  console.log('512x512 BC1, instantiate + copy + decode ms', timings);
});
test('KTX1, KTX2, ETC, ASTC and invalid supercompression', () => {
  const a = Buffer.alloc(72);
  a.set(Buffer.from('\xabKTX 11\xbb\r\n\x1a\n', 'latin1'));
  for (const [i, n] of [
    [12, 0x04030201],
    [16, 0x1401],
    [20, 1],
    [24, 0x1908],
    [28, 0x8058],
    [32, 0x1908],
    [36, 1],
    [40, 1],
    [52, 1],
    [56, 1],
    [64, 4],
  ])
    a.writeUInt32LE(n, i);
  a.set([11, 22, 33, 44], 68);
  assert.deepEqual([...load(2, a).raw], [11, 22, 33, 44]);
  const b = Buffer.alloc(120);
  b.set(Buffer.from('\xabKTX 20\xbb\r\n\x1a\n', 'latin1'));
  for (const [i, n] of [
    [12, 43],
    [16, 1],
    [20, 1],
    [24, 1],
    [36, 1],
    [40, 1],
    [80, 104],
    [88, 4],
    [96, 4],
  ])
    b.writeUInt32LE(n, i);
  b.set([31, 21, 11, 255], 104);
  assert.deepEqual([...load(3, b).raw], [31, 21, 11, 255]);
  b[44] = 1;
  assert.throws(() => load(3, b), /Supercompressed/);
  b[44] = 0;
  b[12] = 147;
  b[88] = 8;
  assert.equal(load(3, b).meta.format, 'ETC2');
  const c = Buffer.alloc(32);
  c.set([
    0x13, 0xab, 0xa1, 0x5c, 4, 4, 1, 4, 0, 0, 4, 0, 0, 1, 0, 0, 0xfc, 0xfd, 255, 255, 255, 255, 255, 255, 255,
    255, 0, 0, 0, 0, 255, 255,
  ]);
  assert.deepEqual([...load(4, c).raw.slice(0, 4)], [255, 0, 0, 255]);
});
test('HDR values, negative floats, channels, source transfer and histogram', () => {
  const hdr = load(
    7,
    Buffer.concat([
      Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 1\n'),
      Buffer.from([128, 64, 32, 130]),
    ]),
  );
  assert.deepEqual([...hdr.raw], [2, 1, 0.5, 1]);
  const img = load(1, dds(1, 1, 1, 1, 1, 2, Buffer.from(new Float32Array([0.5, -1, 4, 0.25]).buffer)));
  const render = (channel = 'rgba', space = 'linear', ev = 0) => [
    ...ctx.paint(img, { space, channel, ev }).pixels,
  ];
  assert.deepEqual(render(), [188, 0, 255, 64]);
  assert.deepEqual(render('rgba', 'raw'), [128, 0, 255, 64]);
  assert.deepEqual(render('a'), [64, 64, 64, 255]);
  assert.deepEqual(render('r', 'linear', 1), [255, 255, 255, 255]);
  assert.deepEqual(render('g'), [0, 0, 0, 255]);
  assert.deepEqual(render('rgba', 'srgb'), [128, 0, 255, 64]);
  assert.deepEqual([...ctx.sample(img, 0, 0)], [0.5, -1, 4, 0.25]);
  assert.equal(ctx.sample(img, 1, 1), null);
  assert.equal(
    img.hist.reduce((a, b) => a + b),
    1,
  );
  for (const x of [0, 0.003, 0.04045, 0.5, 1])
    assert.ok(Math.abs(ctx.display(ctx.linear(x, 'srgb')) - x) < 1e-6);
});
test('raw alpha-only diff, same data and mismatched sizes', () => {
  const a = { w: 1, h: 1, meta: {}, raw: [2, 3, 4, 0] },
    b = { ...a, raw: [2, 3, 4, 255] };
  assert.match(ctx.compare([a, b], [], { channel: 'rgba' }), /^1 /);
  assert.match(ctx.compare([a, b], [], { channel: 'rgb' }), /^0 /);
  assert.match(ctx.compare([a, a], [], { channel: 'rgba' }), /^0 /);
  assert.match(ctx.compare([a, { ...b, w: 2 }], [], {}), /unavailable/);
});

test('OpenEXR uncompressed scanline preserves negative and bright values', () => {
  const word = (n) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n);
    return b;
  };
  const str = (s) => Buffer.from(s + '\0');
  const attr = (name, type, value) => Buffer.concat([str(name), str(type), word(value.length), value]);
  const f = (n) => Buffer.from(new Float32Array([n]).buffer);
  const channels = Buffer.concat([
    ...['A', 'B', 'G', 'R'].map((s) => Buffer.concat([str(s), word(2), word(0), word(1), word(1)])),
    Buffer.alloc(1),
  ]);
  const header = Buffer.concat([
    word(20000630),
    word(2),
    attr('channels', 'chlist', channels),
    attr('compression', 'compression', Buffer.alloc(1)),
    attr('dataWindow', 'box2i', Buffer.alloc(16)),
    attr('displayWindow', 'box2i', Buffer.alloc(16)),
    attr('lineOrder', 'lineOrder', Buffer.alloc(1)),
    attr('pixelAspectRatio', 'float', f(1)),
    attr('screenWindowCenter', 'v2f', Buffer.alloc(8)),
    attr('screenWindowWidth', 'float', f(1)),
    Buffer.alloc(1),
  ]);
  const file = Buffer.concat([
    header,
    word(header.length + 8),
    word(0),
    word(0),
    word(16),
    f(0.5),
    f(3),
    f(-2),
    f(1),
  ]);
  assert.deepEqual([...load(6, file).raw], [1, -2, 3, 0.5]);
});

test('libjxl distance zero preserves hidden RGB, alpha and 16-bit samples', () => {
  const a = load(9, Buffer.from('/woAcLASCAAQAFgASxiLFcIJ7JiWcAERACJwsWEa7XV/AQ==', 'base64'));
  assert.deepEqual([...a.raw], [9, 7, 88, 0, 10, 20, 30, 255]);
  const b = load(
    9,
    Buffer.from(
      'AAAADEpYTCANCocKAAAAFGZ0eXBqeGwgAAAAAGp4bCAAAAAJanhsbAoAAAAtanhsY/8KAHD8QAIIAAEAYABLGIsVwiFsXAbUFwgBIAHOQLNFgPwjhQE=',
      'base64',
    ),
  );
  assert.deepEqual(
    [...b.raw].map((x) => Math.round(x * 65535)),
    [513, 1027, 1541, 65535, 2055, 2569, 3083, 65535],
  );
});
