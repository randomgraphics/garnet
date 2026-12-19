const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { parse, render } = require('../containers');
const { cube, dds } = require('./fixtures');
const wasm = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('media/texture.wasm'))).exports;
function open(data, ext, raw) {
  const texture = parse({ buffer: Uint8Array.from(data).buffer, raw }, ext);
  return (view, ...indices) =>
    render({ name: 'test', texture, wasm }, ...(indices.length ? indices : [0, 0, 0, 0]), view);
}
test('equal-sized views operate on original bytes and preserve cube offsets', () => {
  const sample = open(dds(1, 1, 1, 1, 1, 27, Buffer.from([0, 0, 128, 63])), 'dds');
  assert.deepEqual(sample().inspect(0, 0), [0, 0, 128, 63]);
  assert.deepEqual(sample('DXGI · R32_FLOAT').inspect(0, 0), [1]);
  assert.throws(() => sample('DXGI · R16_FLOAT'), /Incompatible/);
  assert.deepEqual(sample().inspect(0, 0), [0, 0, 128, 63]);
  const cubeView = open(cube(), 'dds');
  assert.deepEqual([...cubeView(null, 4, 0, 5, 0).raw], [240, 240, 120, 255]);
  const bc = open(dds(4, 4, 1, 1, 1, 70, Buffer.alloc(8, 255)), 'dds');
  assert.deepEqual(bc().inspect(0, 0), [4294967295, 4294967295]);
  assert.equal(bc('Vulkan · BC1_RGB_UNORM_BLOCK').raw.length, 64);
  assert.throws(() => bc('Vulkan · R64_UINT'), /Incompatible/);
});
test('PKM, PVR3, raw offsets and KTX2 with zlib and Zstandard', () => {
  const pkm = Buffer.alloc(24);
  pkm.write('PKM 20');
  pkm[13] = pkm[15] = 4;
  assert.equal(open(pkm, 'pkm')().raw.length, 64);
  const pvr = Buffer.alloc(56);
  pvr.writeUInt32LE(0x03525650);
  pvr.write('rgba', 8);
  pvr.fill(8, 12, 16);
  for (const i of [24, 28, 32, 36, 40, 44]) pvr[i] = 1;
  pvr.set([1, 2, 3, 4], 52);
  assert.deepEqual([...open(pvr, 'pvr')().raw], [1, 2, 3, 4]);
  const packed = open([0, 248], 'raw', { format: 'B5 G6 R5 UNORM', w: 1, h: 1, start: 0 });
  assert.deepEqual([...packed().raw], [1, 0, 0, 1]);
  const raw = open([9, 8, 7, 6], 'raw', { format: 'Metal · RG8Uint', w: 1, h: 1, start: 2 });
  assert.deepEqual(raw().inspect(0, 0), [7, 6]);
  for (const method of [0, 2, 3]) {
    const b = Buffer.alloc(104);
    b.write('\xabKTX 20\xbb\r\n\x1a\n', 'latin1');
    const src = Buffer.from([3, 5, 7, 255]);
    const payload =
      method === 0
        ? src
        : method === 2
          ? require('node:zlib').zstdCompressSync(src)
          : require('node:zlib').deflateSync(src);
    for (const [i, v] of [
      [12, 37],
      [16, 1],
      [20, 1],
      [24, 1],
      [36, 1],
      [40, 1],
      [44, method],
      [80, 104],
      [88, payload.length],
      [96, 4],
    ])
      b.writeUInt32LE(v, i);
    assert.deepEqual([...open(Buffer.concat([b, payload]), 'ktx2')().raw], [...src]);
  }
});
