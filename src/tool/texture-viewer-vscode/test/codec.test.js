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
const { dds } = require('./fixtures');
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
  const cube = load(1, require('./fixtures').cube());
  for (let f = 0; f < 6; f++)
    for (let m = 0; m < 5; m++) {
      ctx.select(cube, [m, 0, f, 0]);
      assert.equal(cube.w, 16 >> m);
    }
  const file = dds(512, 512, 1, 1, 1, 71, Buffer.alloc(131072));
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
  assert.deepEqual(render('rgba', 'gamma'), [128, 0, 255, 64]);
  assert.deepEqual(render('ra'), [188, 0, 0, 64]);
  assert.deepEqual(render('rb'), [188, 0, 255, 255]);
  assert.deepEqual(render('a'), [64, 64, 64, 255]);
  assert.deepEqual(render('r', 'linear', 1), [255, 255, 255, 255]);
  assert.deepEqual(render('g'), [0, 0, 0, 255]);
  assert.deepEqual(render('rgba', 'srgb'), [128, 0, 255, 64]);
  assert.deepEqual([...ctx.sample(img, 0, 0)], [0.5, -1, 4, 0.25]);
  assert.equal(ctx.sample(img, 1, 1), null);
  assert.equal(
    ctx.distribution(img, true)[0].reduce((a, b) => a + b),
    1,
  );
  for (const x of [0, 0.003, 0.04045, 0.5, 1])
    assert.ok(Math.abs(ctx.display(ctx.linear(x, 'srgb')) - x) < 1e-6);
});
test('HDR display curves match the Python viewer without changing samples, alpha or luminance', () => {
  const img = { w: 1, h: 1, meta: { float: true }, raw: Float32Array.of(0.5, 1, 4, 0.25) };
  const render = (options) => [
    ...ctx.paint(img, { space: 'linear', channel: 'rgba', output: 'linear', ...options }).pixels,
  ];
  assert.deepEqual(render({}), [128, 255, 255, 64]);
  const bins = [...ctx.distribution(img, true)[0]];
  for (const [tone, rgb] of Object.entries({
    reinhard: [85, 128, 204],
    extended: [88, 135, 255],
    aces: [157, 205, 248],
    filmic: [78, 126, 234],
  })) {
    assert.deepEqual(render({ tone }), [...rgb, 64]);
    assert.ok(render({ tone, ev: -1 })[0] < rgb[0]);
    assert.deepEqual([...ctx.distribution(img, true)[0]], bins);
  }
  assert.deepEqual(render({ tone: 'extended', white: 1 }), [128, 255, 255, 64]);
  assert.deepEqual(render({ output: 'gamma', gamma: 2.2 }), [186, 255, 255, 64]);
  assert.deepEqual(render({ output: 'srgb' }), [188, 255, 255, 64]);
  assert.deepEqual([...img.raw], [0.5, 1, 4, 0.25]);
  const bytes = { w: 1, h: 1, meta: {}, raw: Uint8Array.of(0, 85, 255, 128) };
  assert.deepEqual(
    [...ctx.paint(bytes, { space: 'linear', channel: 'rgba', tone: 'reinhard', output: 'linear' }).pixels],
    [0, 64, 128, 128],
  );
  for (const tone of ['linear', 'reinhard', 'extended', 'aces', 'filmic']) {
    const convert = ctx.displayTransform({ tone, output: 'gamma', gamma: 4 });
    assert.equal(convert(-1), 0);
    assert.equal(convert(Infinity), 255);
  }
});

test('raw alpha-only diff, same data and mismatched sizes', () => {
  const a = { w: 1, h: 1, meta: {}, raw: [2, 3, 4, 0] },
    b = { ...a, raw: [2, 3, 4, 255] };
  assert.match(ctx.compare([a, b], [], { channel: 'rgba' }), /^1 /);
  assert.match(ctx.compare([a, b], [], { channel: 'rgb' }), /^0 /);
  assert.match(ctx.compare([a, b], [], { channel: 'ra' }), /^1 /);
  assert.match(ctx.compare([a, b], [], { channel: 'rb' }), /^0 /);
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

test('PNG16 decoder keeps packed samples and expands grayscale, alpha and RGB in place', () => {
  const fixtures = [
    [
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABEAAAAACB2fwVAAAADUlEQVR4nGNgYGRhAAAAEAAGA0K0NgAAAABJRU5ErkJggg==',
      [1, 1, 1, 65535, 1024, 1024, 1024, 65535],
    ],
    [
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABEAQAAAAOu2tCAAAAEUlEQVR4nGNgYGxgYGFg0gYAA08As9kD1bgAAAAASUVORK5CYII=',
      [1, 1, 1, 32768, 1024, 1024, 1024, 555],
    ],
    [
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABEAIAAAAr0DSeAAAAFUlEQVR4nGNgYGxg+P+PhYFJm9EXABTyAv6Is/7zAAAAAElFTkSuQmCC',
      [1, 32768, 65534, 65535, 1024, 555, 333, 65535],
    ],
    [
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABEAYAAACksqPJAAAAGUlEQVR4nGNgYGxg+P+PgYGFgUmb0ZdxDwAgqgO7fUrOQAAAAABJRU5ErkJggg==',
      [1, 32768, 65534, 0, 1024, 555, 333, 444],
    ],
  ];
  for (const [png, expected] of fixtures) {
    const img = load(8, Buffer.from(png, 'base64'));
    assert.ok(img.meta.u16 && !img.meta.float);
    assert.equal(img.raw.BYTES_PER_ELEMENT, 2);
    assert.deepEqual([...img.raw], expected);
  }
});

test('PNG16 handles all filters across split IDAT and rejects truncated or damaged chunks', () => {
  // Independent fixture with filter sequence Average, None, Sub, Up, Average, Paeth.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAMAAAAGEAYAAABWdfhPAAAAEUlEQVR4nGNm8Jx0WyV323+P3InbomN3FuoAAAB2SURBVOoXn8iZuDWqbvHxHIbE06bzOYvvum+Ubn0feVh3OmP2VfuVwrXPGQ/53kh+V8nSH4EGmBKbFh95yqbukdm1+sxbPv2Awkmbr3wVM49gLn718Ia/m+2WzEquWautfWJya/vk9PcHJLDAdRQUQHVIg3UAADFQQx1oY7HIAAAAAElFTkSuQmCC',
    'base64',
  );
  const img = load(8, png);
  const wasm = new WebAssembly.Instance(moduleWasm).exports;
  function stream(bytes, chunkSize) {
    const address = wasm.reserve(chunkSize);
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.subarray(offset, offset + chunkSize);
      new Uint8Array(wasm.memory.buffer, address, chunk.length).set(chunk);
      const last = offset + chunk.length === bytes.length;
      const status = wasm.png_push(chunk.length, +last);
      if (status < 0 || last) return status;
      assert.equal(status, 0);
    }
  }
  for (const size of [1, 7, 31, 128]) {
    assert.equal(stream(png, size), 1);
    const meta = JSON.parse(
      new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.info(), wasm.png_info_len())),
    );
    assert.deepEqual(meta.shape, [3, 6, 1, 1, 1, 1]);
    assert.deepEqual([...new Uint16Array(wasm.memory.buffer, wasm.pixels(), 72)], [...img.raw]);
  }
  assert.equal(stream(png.subarray(0, -1), 5), -2);
  for (let y = 0; y < 6; y++) {
    const byte = (x) => (73 * x + 97 * y + 33 * x * y) & 255;
    for (let x = 0; x < 12; x++) {
      assert.equal(img.raw[y * 12 + x], byte(2 * x) * 256 + byte(2 * x + 1));
    }
  }
  assert.throws(() => load(8, png.subarray(0, -13)), /truncated/i);
  png[58] ^= 1;
  assert.throws(() => load(8, png), /crc/i);
  assert.equal(stream(png, 16), -2);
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
    Array.from(ctx.normalizedComponents(b, [0, 0], Array.from(b.raw.slice(0, 4))), (row) => row.integer),
    [513, 1027, 1541, 65535],
  );
  assert.deepEqual(
    [...b.raw].map((x) => Math.round(x * 65535)),
    [513, 1027, 1541, 65535, 2055, 2569, 3083, 65535],
  );
});

test('histogram counts linear intensity and RGBA separately and caches only matching input', () => {
  const img = { w: 2, h: 1, meta: { float: true }, raw: Float32Array.of(1, 0, 0, 0.5, -1, 2, 0.25, 1) };
  const paint = (space) => ctx.paint(img, { space, channel: 'r', tone: 'aces', ev: 2 });
  paint('linear');
  assert.equal(img.hist, null);
  const rows = ctx.distribution(img, false);
  for (const row of rows)
    assert.equal(
      row.reduce((a, b) => a + b),
      2,
    );
  assert.deepEqual(
    Array.from(rows, (row) => [...row].flatMap((v, i) => (v ? [i] : []))).flat(),
    [27, 127, 0, 127, 0, 127, 0, 32, 64, 127],
  );
  paint('linear');
  assert.equal(ctx.distribution(img, false), rows);
  const ev = ctx.distribution(img, true);
  assert.equal(ev[1][64], 1);
  assert.equal(ev[2][68], 1);
  assert.equal(ev[3][56], 1);
  assert.equal(ev[4][60], 1);
  paint('srgb');
  assert.equal(img.hist, null);
  assert.equal(ctx.distribution(img, false)[4][64], 1);
});

test('waveform preserves X and Y positions, sums to the histogram and invalidates on source changes', () => {
  // Red varies across columns, green down rows and alpha along the diagonal.
  const img = {
    w: 2,
    h: 2,
    raw: Uint8Array.of(0, 0, 128, 255, 255, 0, 128, 0, 0, 255, 128, 0, 255, 255, 128, 255),
    meta: {},
  };
  ctx.paint(img, { channel: 'rgba', space: 'linear' });
  const x = ctx.distribution(img, false, 'x'),
    y = ctx.distribution(img, false, 'y');
  assert.equal(x[1][0], 2);
  assert.equal(x[1][128 + 127], 2);
  assert.equal(y[1][0], 1);
  assert.equal(y[2][0], 2);
  assert.equal(y[2][128 + 127], 2);
  assert.equal(x[3][64], 2);
  assert.equal(y[4][127], 1);
  const hist = ctx.distribution(img, false);
  for (const axis of [x, y])
    for (let c = 0; c < 5; c++)
      for (let i = 0; i < 128; i++) assert.equal(axis[c][i] + axis[c][128 + i], hist[c][i]);
  ctx.paint(img, { channel: 'b', tone: 'aces', space: 'linear', ev: 3 });
  assert.equal(ctx.distribution(img, false, 'x'), x);
  ctx.paint(img, { channel: 'rgba', space: 'srgb' });
  assert.notEqual(ctx.distribution(img, false, 'x'), x);
  assert.equal(ctx.distribution(img, false, 'x')[3][27], 2);
  assert.equal(ctx.distribution(img, true, 'x')[1][128 + 64], 2);
  const wide = { w: 513, h: 1, meta: {}, raw: new Uint8Array(513 * 4) };
  const bins = ctx.distribution(wide, false, 'x')[0];
  assert.equal(bins.length, 256 * 128);
  assert.equal(
    bins.reduce((a, b) => a + b),
    513,
  );
  const cube = load(1, require('./fixtures').cube());
  ctx.distribution(cube, false, 'x');
  ctx.select(cube, [1, 0, 0, 0]);
  assert.equal(cube.hist, null);
});
