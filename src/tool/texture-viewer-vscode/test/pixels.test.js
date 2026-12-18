const { test } = require('node:test');
const assert = require('node:assert/strict');
const p = require('../pixels'),
  fs = require('node:fs');
const wasm = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('media/texture.wasm'))).exports;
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
