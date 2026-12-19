// FXT1 selectors address two 4x4 tiles. Mixed mode stores an additional
// green bit per tile in the mode word. Alpha mode shares the middle endpoint.
function fxt1(src, w, h, opaque) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0, offset = 0; y < h; y += 4)
    for (let x = 0; x < w; x += 8, offset += 16) {
      const bits = (k, count) =>
        ((src[offset + (k >> 3)] | (src[offset + (k >> 3) + 1] << 8)) >>> (k & 7)) & ((1 << count) - 1);
      const mode = bits(125, 3),
        flag = bits(124, 1);
      const color = (i, alpha = false) => {
        const start = (mode < 2 ? 96 : 64) + 15 * i;
        const up = (k) => Math.round((bits(k, 5) * 255) / 31);
        return [up(start + 10), up(start + 5), up(start), alpha ? up(109 + i * 5) : 255];
      };
      const lerp = (a, b, t, n) =>
        a.map((v, c) => (n === 2 ? Math.floor : Math.round)((v * (n - t) + b[c] * t) / n));
      for (let j = 0; j < 4 && j + y < h; j++)
        for (let i = 0; i < 8 && i + x < w; i++) {
          const tile = i >> 2,
            p = tile * 16 + j * 4 + (i % 4),
            t = bits(p * 2, 2);
          let c = [0, 0, 0, 0];
          if (mode < 2) {
            const index = bits(p * 3, 3);
            if (index < 7) c = lerp(color(0), color(1), index, 6);
          } else if (mode === 2) c = color(t);
          else if (mode === 3) {
            if (flag) c = lerp(color(tile * 2, true), color(1, true), t, 3);
            else if (t < 3) c = color(t, true);
          } else if (!flag || t < 3) {
            const a = color(tile * 2),
              b = color(tile * 2 + 1),
              green = bits(125 + tile, 1);
            const up = (k, lsb) => Math.round(((bits(k + 30 * tile, 5) * 2 + lsb) * 255) / 63);
            if (!flag) a[1] = up(69, green ^ bits(1 + 32 * tile, 1));
            b[1] = up(84, green);
            c = lerp(a, b, t, flag ? 2 : 3);
          }
          if (opaque) c[3] = 255;
          out.set(c, ((y + j) * w + x + i) * 4);
        }
    }
  return out;
}
function explicitAlpha(wasm, src, w, h, decode) {
  const colors = new Uint8Array(src.length / 2);
  for (let i = 0; i < src.length; i += 16) colors.set(src.subarray(i + 8, i + 16), i / 2);
  const result = decode(wasm, { code: 203, x: 4, y: 4, bytes: 8 }, colors, w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const block = Math.floor(y / 4) * Math.ceil(w / 4) + Math.floor(x / 4);
      const k = (y % 4) * 4 + (x % 4);
      result.raw[(y * w + x) * 4 + 3] = ((src[block * 16 + (k >> 1)] >> ((k & 1) * 4)) & 15) * 17;
    }
  return result;
}
module.exports = { fxt1, explicitAlpha };
