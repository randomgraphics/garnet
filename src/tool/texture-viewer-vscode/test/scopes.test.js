const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('media/worker.js', 'utf8');
const distribution = vm.runInThisContext(
  '(function(){let onmessage;' + source + '\nreturn distribution;})()',
);

test('PNG16 scopes agree with normalized Float32 samples for all channel codes', () => {
  const raw = new Uint16Array(65536 * 4);
  for (let i = 0; i < 65536; i++) raw.set([i, 65535 - i, i * 241, i * 43], 4 * i);
  const image = { raw, w: 256, h: 256, meta: { u16: true } };
  const reference = { ...image, raw: Float32Array.from(raw, (v) => v / 65535), meta: { float: true } };
  for (const ev of [false, true]) {
    for (const space of ['srgb', 'gamma', 'linear']) {
      image.space = reference.space = space;
      for (const axis of ['hist', 'x', 'y']) {
        const actual = distribution(image, ev, axis);
        assert.deepEqual(actual, distribution(reference, ev, axis));
        assert.equal(actual, distribution(image, ev, axis));
      }
    }
  }
});

test('uneven strips accumulate identical bins in both orientations, including split Y bins', () => {
  const w = 9;
  const h = 517;
  for (const [ArrayType, meta] of [
    [Uint8Array, {}],
    [Uint16Array, { u16: true }],
    [Float32Array, { float: true }],
  ]) {
    const raw = ArrayType.from({ length: 4 * w * h }, (_, i) => (meta.float ? (i % 19) / 17 : i * 173));
    const image = { raw, meta, w, h, space: 'srgb' };
    for (const axis of ['y', 'x', 'hist']) {
      const expected = distribution(image, false, axis);
      const sum = expected.map((row) => new Uint32Array(row.length));
      for (let y = 0; y < h; y += 219) {
        const end = Math.min(y + 219, h);
        const strip = { raw: raw.subarray(y * w * 4, end * w * 4), meta, w, h: end - y, space: 'srgb' };
        const partial = distribution({ ...strip, fullHeight: h, rowOffset: y }, false, axis);
        partial.forEach((row, c) => row.forEach((n, i) => (sum[c][i] += n)));
      }
      assert.deepEqual(sum, expected);
    }
  }
});
