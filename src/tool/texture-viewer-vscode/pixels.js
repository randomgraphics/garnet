const { catalog, ids } = require('./formats');
function length(f, w, h) {
  if (f.video) {
    if (f.video === 'AYUV' || f.video === 'Y410') return w * h * 4;
    if (f.video === 'Y416') return w * h * 8;
    if (!f.video.includes('-')) return Math.ceil(w / 2) * h * 4 * f.bytes;
    const [sx, sy] = subsampling(f.video);
    return (w * h + 2 * Math.ceil(w / sx) * Math.ceil(h / sy)) * f.bytes;
  }
  const min = f.code === 201 || f.code === 202 ? 2 : 1;
  return (
    Math.ceil(Math.max(min, Math.ceil(w / (f.x || 1))) * f.bytes) * Math.max(min, Math.ceil(h / (f.y || 1)))
  );
}
function subsampling(layout) {
  return { 420: [2, 2], 422: [2, 1], 444: [1, 1], 411: [4, 1], 440: [1, 2] }[layout.slice(2)];
}
function yuv(f, view, w, h) {
  const { bits, bytes, video } = f;
  const max = 2 ** bits - 1;
  const read = (i) => (bytes === 1 ? view.getUint8(i) : view.getUint16(i * 2, true) >>> (16 - bits));
  return (x, y) => {
    const i = y * w + x;
    let l,
      u,
      v,
      a = max;
    if (video === 'AYUV' || video === 'Y416') {
      const j = 4 * i;
      [u, l, v, a] =
        video === 'AYUV'
          ? [read(j + 1), read(j + 2), read(j), read(j + 3)]
          : [read(j), read(j + 1), read(j + 2), read(j + 3)];
    } else if (video === 'Y410') {
      const p = view.getUint32(i * 4, true);
      u = p & 1023;
      l = (p >>> 10) & 1023;
      v = (p >>> 20) & 1023;
      a = (p >>> 30) * 341;
    } else if (video.includes('-')) {
      const [sx, sy] = subsampling(video),
        pitch = Math.ceil(w / sx),
        j = Math.floor(y / sy) * pitch + Math.floor(x / sx);
      const uv = w * h + j * (video[0] === '2' ? 2 : 1);
      l = read(i);
      u = read(uv);
      v = read(uv + (video[0] === '2' ? 1 : pitch * Math.ceil(h / sy)));
    } else {
      const j = (y * Math.ceil(w / 2) + (x >> 1)) * 4,
        offset = video === 'YUY2' ? 0 : 1;
      l = read(j + offset + 2 * (x & 1));
      u = read(j + 1 - offset);
      v = read(j + 3 - offset);
    }
    // Full range BT.601 preview. The inspector still exposes native Y, U, V codes.
    const cb = (u - (1 << (bits - 1))) / max,
      cr = (v - (1 << (bits - 1))) / max;
    return {
      values: [l, u, v, a],
      rgba: [l / max + 1.402 * cr, l / max - 0.344136 * cb - 0.714136 * cr, l / max + 1.772 * cb, a / max],
    };
  };
}
function smallFloat(value, m, bias, finite = false) {
  const frac = value % 2 ** m,
    exp = (value >>> m) & (2 * bias + 1),
    sign = value >>> (m + Math.log2(2 * bias + 2)) ? -1 : 1;
  if (exp === 2 * bias + 1 && (!finite || frac === 2 ** m - 1)) return frac ? NaN : sign * Infinity;
  return sign * (Number(exp !== 0) + frac / 2 ** m) * 2 ** ((exp || 1) - bias);
}
function component(c, view) {
  const { bits: b, offset: k, type } = c,
    byte = k >> 3;
  if (type === 'SFLOAT' || type === 'FLOAT') {
    if (b === 16) return (i) => smallFloat(view.getUint16(i + byte, true), 10, 15);
    if (b === 32) return (i) => view.getFloat32(i + byte, true);
    if (b === 64) return (i) => view.getFloat64(i + byte, true);
  }
  const signed = ['SNORM', 'SINT', 'SSCALED', 'FIXED'].includes(type);
  if (b === 64)
    return signed ? (i) => view.getBigInt64(i + byte, true) : (i) => view.getBigUint64(i + byte, true);
  if (b === 32) return signed ? (i) => view.getInt32(i + byte, true) : (i) => view.getUint32(i + byte, true);
  if (b === 16 && !(k % 8))
    return signed ? (i) => view.getInt16(i + byte, true) : (i) => view.getUint16(i + byte, true);
  if (b === 8 && !(k % 8)) return signed ? (i) => view.getInt8(i + byte) : (i) => view.getUint8(i + byte);
  return (i, bit) => {
    const start = k + bit;
    let v = 0;
    for (let n = 0; n < Math.ceil(((start & 7) + b) / 8); n++)
      v += view.getUint8(i + (start >> 3) + n) * 2 ** (8 * n);
    v = Math.floor(v / 2 ** (start & 7)) % 2 ** b;
    return signed && v >= 2 ** (b - 1) ? v - 2 ** b : v;
  };
}
function unpack(f, source, w, h) {
  const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
  if (f.video) return yuv(f, view, w, h);
  const data = f.channels.filter((c) => c.key !== 'X').map((c) => ({ ...c, get: component(c, view) }));
  const tmp = new DataView(new ArrayBuffer(4));
  return (x, y, normalized) => {
    const pos = Math.ceil(f.bytes * w) * y + x * f.bytes;
    const rgba = [0, 0, 0, 1],
      values = [];
    for (const c of data) {
      const { type, bits, key } = c;
      let value = c.get(Math.floor(pos), (pos % 1) * 8);
      const n = Number(value),
        max = 2 ** bits - 1;
      let display;
      switch (type) {
        case 'BOOL':
          value = Number(!!n);
          break;
        case 'E4M3':
          value = smallFloat(n, 3, 7, true);
          break;
        case 'E5M2':
          value = smallFloat(n, 2, 15);
          break;
        case 'BFLOAT':
          tmp.setUint32(0, n << 16);
          value = tmp.getFloat32(0);
          break;
        case 'FIXED':
          value = n / 32;
          break;
        case 'XR':
          value = key === 'A' ? n / max : (n - 384) / 510;
          break;
        case 'SNORM':
          value = Math.max(-1, n / (2 ** (bits - 1) - 1));
          break;
        case 'SRGB':
        case 'UNORM':
          value = n / max;
          break;
        case 'UINT':
        case 'USCALED':
          display = n / max;
          break;
        case 'SINT':
        case 'SSCALED':
          display = (n + 2 ** (bits - 1)) / max;
          break;
      }
      // SNORM maps two distinct codes to -1. Keep the original bits on inspection only.
      if (normalized && (type === 'SNORM' || type === 'UNORM' || type === 'SRGB'))
        normalized.push({ key, bits, integer: n, value });
      values.push(typeof value === 'bigint' ? value.toString() : value);
      const p = display ?? Number(value);
      if (key === 'I') rgba.fill(p);
      else if (key === 'L' || key === 'D' || (key === 'S' && data.length === 1)) rgba.fill(p, 0, 3);
      else if (key === 'S') rgba[1] = p;
      else rgba['RGBA'.indexOf(key)] = p;
    }
    if (f.normal) rgba[2] = Math.sqrt(Math.max(0, 1 - rgba[0] ** 2 - rgba[1] ** 2));
    return { values, rgba };
  };
}
let arm;
function initArm(binary) {
  const unavailable = () => 8;
  arm = new WebAssembly.Instance(new WebAssembly.Module(binary), {
    wasi_snapshot_preview1: { fd_close: unavailable, fd_seek: unavailable, fd_write: unavailable },
  }).exports;
  arm._initialize();
}
function armSurface(f, src, w, h, slice) {
  const stride = w * h * 16;
  if (stride * f.z > 1024 ** 3) throw Error('ASTC slab exceeds memory limit');
  const input = arm.malloc(src.length),
    out = arm.malloc(stride * f.z);
  try {
    if (!input || !out) throw Error('ASTC allocation failed');
    new Uint8Array(arm.memory.buffer, input, src.length).set(src);
    if (arm.unpack(input, src.length, out, w, h, f.x, f.y, f.z, +f.hdr)) throw Error('Invalid ASTC blocks');
    return {
      float: true,
      raw: new Float32Array(arm.memory.buffer, out + stride * (slice % f.z), w * h * 4).slice(),
    };
  } finally {
    arm.free(out);
    arm.free(input);
  }
}
function decode(wasm, format, src, w, h, slice = 0) {
  if (!Number.isSafeInteger(w * h) || w < 1 || h < 1 || w > 32768 || h > 32768 || w * h > 67108864)
    throw Error('Invalid dimensions or surface exceeds 64 megapixels');
  if (src.length < length(format, w, h)) throw Error('Truncated ' + format.storage);
  const f = format;
  if (f.fxt)
    return {
      raw: require('./legacy-blocks').fxt1(src, w, h, f.name.startsWith('COMPRESSED_RGB_')),
      float: false,
    };
  if (f.explicit) return require('./legacy-blocks').explicitAlpha(wasm, src, w, h, decode);
  if (f.arm) return armSurface(f, src, w, h, slice);
  if (f.integerBlock) {
    const dv = new DataView(src.buffer, src.byteOffset, src.byteLength);
    const inspect = (x, y) =>
      Array.from({ length: f.bytes / 4 }, (_, i) =>
        dv.getUint32((Math.floor(y / 4) * Math.ceil(w / 4) + Math.floor(x / 4)) * f.bytes + 4 * i, true),
      );
    const raw = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const words = inspect(x, y);
        raw.set(
          [words[0] / 4294967295, words[1] / 4294967295, (words[2] || 0) / 4294967295, 1],
          (y * w + x) * 4,
        );
      }
    return { raw, inspect, labels: 'Block UINT32', float: true };
  }
  if (f.code !== undefined) {
    const ptr = wasm.reserve(src.length);
    new Uint8Array(wasm.memory.buffer, ptr, src.length).set(src);
    const n = wasm.blocks(f.code, w, h);
    const info = JSON.parse(new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.info(), n)));
    if (info.error) throw Error(info.error);
    const raw = new (info.float ? Float32Array : Uint8Array)(wasm.memory.buffer, wasm.pixels(), w * h * 4);
    if (f.code === 131 || f.code === 132 || /PVRTC_RGB_/.test(f.name))
      for (let i = 3; i < raw.length; i += 4) raw[i] = 255;
    return { raw, float: info.float };
  }
  const read = unpack(f, src, w, h);
  const normalized = (x, y) => {
    const entries = [];
    read(x, y, entries);
    return entries;
  };
  const labels = f.video
    ? 'YUVA'
    : f.channels
        .filter((c) => c.key !== 'X')
        .map((c) => c.key)
        .join('');
  if (
    f.bytes === 4 &&
    labels === 'RGBA' &&
    f.channels.every((c) => c.bits === 8 && ['SRGB', 'UNORM', 'UINT'].includes(c.type))
  ) {
    return {
      raw: src.subarray(0, w * h * 4),
      float: false,
      labels,
      normalized,
      inspect: (x, y) => read(x, y).values,
    };
  }
  const raw = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(read(x, y).rgba, 4 * (y * w + x));
  return { raw, labels, float: true, normalized, inspect: (x, y) => read(x, y).values };
}
module.exports = { initArm, length, decode, catalog, ids };
