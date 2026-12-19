const { test } = require('node:test');
const assert = require('node:assert/strict');
const p = require('../pixels'),
  fs = require('node:fs');
const wasm = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('media/texture.wasm'))).exports;
p.initArm(fs.readFileSync('astc.wasm'));
test('every advertised storage format decodes a bounded surface and rejects short input', () => {
  for (let id = 1; id <= 184; id++) assert.ok(p.ids.Vulkan[id], id + ' absent');
  for (const f of Object.values(p.catalog)) {
    const bytes = p.length(f, 16, 16);
    const data = new Uint8Array(bytes);
    const img = p.decode(wasm, f, data, 16, 16);
    assert.equal(img.raw.length, 1024, f.key);
    assert.throws(() => p.decode(wasm, f, data.subarray(1), 16, 16), /Truncated/, f.key);
  }
});
test('API-independent formats preserve every mapped layout and interpretation', () => {
  const { views, catalog } = require('../formats');
  assert.deepEqual(JSON.parse(fs.readFileSync('media/views.json', 'utf8')), Object.keys(views).sort());
  assert.equal(Object.values(views).flatMap((v) => v.aliases).length, Object.keys(catalog).length);
  for (const f of Object.values(catalog)) {
    const v = views[f.storage];
    assert.ok(v.aliases.includes(f.key), f.key);
    assert.equal(v.layout, f.layout, f.key);
    assert.equal(v.srgb, f.srgb, f.key);
    assert.doesNotMatch(v.key, /[·_]|\d[RGBAIXLDSE]\d/);
    if (f.channels) {
      const fields = [...f.channels].sort((a, b) => a.offset - b.offset).map((c) => c.key + c.bits);
      assert.deepEqual(v.key.split(' ').slice(0, fields.length), fields, f.key);
    }
    const src = Uint8Array.from({ length: p.length(f, 8, 8) }, (_, i) => (i * 11 + 7) % 256);
    const decode = (format) => p.decode(wasm, format, src, 8, 8).raw.slice();
    assert.deepEqual(decode(v), decode(f), f.key);
  }
  for (const api of ['Vulkan', 'DXGI', 'D3D9', 'GL', 'Metal'])
    assert.ok(views['R8 G8 B8 A8 UNORM'].aliases.some((s) => s.startsWith(api + ' · ')));
  assert.notEqual(views['R8 G8 B8 A8 UNORM'], views['B8 G8 R8 A8 UNORM']);
});
test('typeless defaults, original bits, signed and packed channels', () => {
  const sample = (api, id, bytes) =>
    p.decode(wasm, p.ids[api][id], Uint8Array.from(bytes), 1, 1).inspect(0, 0);
  assert.deepEqual(sample('DXGI', 27, [1, 2, 3, 255]), [1, 2, 3, 255]);
  assert.deepEqual(sample('DXGI', 39, [255, 255, 255, 255]), [4294967295]);
  assert.deepEqual(sample('DXGI', 41, [0, 0, 128, 63]), [1]);
  assert.deepEqual(sample('Vulkan', 110, [255, 255, 255, 255, 255, 255, 255, 255]), ['18446744073709551615']);
  assert.deepEqual(sample('D3D9', 21, [1, 2, 3, 4]), [1 / 255, 2 / 255, 3 / 255, 4 / 255]);
  assert.deepEqual(sample('Vulkan', 14, [255]), [-1]);
  assert.deepEqual(sample('DXGI', 45, [255, 255, 255, 31]), [1, 31]);
  assert.deepEqual(sample('Vulkan', 76, [0, 60]), [1]);
  assert.deepEqual(sample('DXGI', 103, [8, 128, 129]), [8, 128, 129, 255]);
  assert.deepEqual([...p.decode(wasm, p.ids.Vulkan[4], Uint8Array.of(0, 248), 1, 1).raw], [1, 0, 0, 1]);
});

test('normalized inspection keeps signed endpoints, packed widths and mixed types', () => {
  const rows = (id, ...bytes) =>
    p.decode(wasm, p.ids.DXGI[id], Uint8Array.from(bytes), 1, 1).normalized(0, 0);
  assert.deepEqual(
    rows(31, 128, 129, 0, 127).map((r) => [r.integer, r.value]),
    [
      [-128, -1],
      [-127, -1],
      [0, 0],
      [127, 1],
    ],
  );
  assert.deepEqual(
    rows(24, 255, 3, 0, 128).map((r) => [r.bits, r.integer, r.value]),
    [
      [10, 1023, 1],
      [10, 0, 0],
      [10, 0, 0],
      [2, 2, 2 / 3],
    ],
  );
  assert.deepEqual(rows(45, 255, 255, 255, 31), [{ key: 'D', bits: 24, integer: 16777215, value: 1 }]);
  assert.equal(rows(29, 128, 1, 2, 3)[0].value, 128 / 255);
  assert.deepEqual(rows(30, 128, 1, 2, 3), []);
});
test('ASTC HDR 2D and 3D slabs preserve float values, including Z > 0', () => {
  const block = Uint8Array.of(252, 255, 255, 255, 255, 255, 255, 255, 0, 64, 0, 60, 0, 56, 0, 60);
  for (const key of [
    'Vulkan · ASTC_4x4_SFLOAT_BLOCK',
    'Vulkan · ASTC_3x3x3_SFLOAT_BLOCK_EXT',
    'Metal · ASTC_4x4_HDR',
  ]) {
    const img = p.decode(wasm, p.catalog[key], block, 2, 2, 1);
    assert.deepEqual([...img.raw.slice(0, 4)], [2, 1, 0.5, 1]);
  }
});
test('FXT1 high mode and ATC explicit alpha', () => {
  const block = new Uint8Array(16);
  block[13] = 124;
  assert.deepEqual(
    [...p.decode(wasm, p.catalog['GL · COMPRESSED_RGBA_FXT1_3DFX'], block, 8, 4).raw.slice(0, 4)],
    [255, 0, 0, 255],
  );
  block[0] = 0x74;
  const out = p.decode(wasm, p.catalog['GL · ATC_RGBA_EXPLICIT_ALPHA_AMD'], block, 4, 4);
  assert.equal(out.raw[3], 68);
  assert.equal(out.raw[7], 119);
});

test('ASTC wrapper needs neither shared memory nor a host runtime', () => {
  const m = new WebAssembly.Module(fs.readFileSync('astc.wasm'));
  assert.deepEqual(
    WebAssembly.Module.imports(m)
      .map((i) => [i.module, i.name, i.kind])
      .sort(),
    ['fd_close', 'fd_seek', 'fd_write'].map((name) => ['wasi_snapshot_preview1', name, 'function']),
  );
  const stub = () => 8;
  const instance = new WebAssembly.Instance(m, {
    wasi_snapshot_preview1: { fd_close: stub, fd_seek: stub, fd_write: stub },
  });
  assert.ok(instance.exports.memory.buffer instanceof ArrayBuffer);
});
