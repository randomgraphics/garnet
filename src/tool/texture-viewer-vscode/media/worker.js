// One worker per document. Source samples stay here, independent of display settings.
const kinds = {
  dds: 1,
  jxl: 9,
  ktx: 2,
  ktx2: 3,
  astc: 4,
  tga: 5,
  exr: 6,
  hdr: 7,
  rgbe: 7,
  png: 8,
  tif: 8,
  tiff: 8,
  qoi: 8,
  ppm: 8,
  pgm: 8,
  pbm: 8,
  ico: 8,
  bmp: 8,
};
let images = [],
  modulePromise;
async function open(file, decoder) {
  const ext = file.name.split('.').pop().toLowerCase();
  const texture = gpu.parse(file, ext);
  const kind = Object.hasOwn(kinds, ext) ? kinds[ext] : 0;
  const bytes = new Uint8Array(file.buffer);
  if (new TextDecoder().decode(bytes.subarray(0, 43)).startsWith('version https://git-lfs.github.com'))
    throw Error('Git LFS pointer. Fetch the image content first.');
  // Preserve PNG16 precision, invisible RGB and palette transparency.
  if (!kind && !texture) {
    const bitmap = await createImageBitmap(new Blob([file.buffer]));
    const { width: w, height: h } = bitmap;
    if (w * h > 67108864 || w > 32768 || h > 32768) {
      bitmap.close();
      throw Error('Image exceeds the surface limit.');
    }
    const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    modulePromise ??= WebAssembly.compile(decoder);
    return {
      wasmRaster: (await WebAssembly.instantiate(await modulePromise)).exports,
      meta: { name: file.name, shape: [w, h, 1, 1, 1, 1], format: ext.toUpperCase(), srgb: true },
      raw: ctx.getImageData(0, 0, w, h).data,
      w,
      h,
    };
  }
  modulePromise ??= WebAssembly.compile(decoder);
  const wasm = (await WebAssembly.instantiate(await modulePromise)).exports;
  if (texture) {
    if (texture.basis) await gpu.basis(texture, bytes);
    return { texture, wasm, name: file.name };
  }
  const ptr = wasm.reserve(bytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
  return { wasm, kind, name: file.name };
}
function select(img, selection, view = '') {
  if (!img.wasm && !img.texture) return;
  if (img.original && !view) {
    if (img.view) Object.assign(img, img.original, { view: '', inspect: null, normalized: null, hist: null });
    return;
  }
  const { wasm, kind, name } = img;
  let [m, l, f, z] = selection;
  if (!img.meta && (m || l || f || z)) select(img, [0, 0, 0, 0]);
  if (img.meta) {
    const [, , depth, levels, layers, faces] = img.meta.shape;
    m = Math.min(m, levels - 1);
    l = Math.min(l, layers - 1);
    f = Math.min(f, faces - 1);
    z = Math.min(z, Math.max(1, depth >>> m) - 1);
  }
  const key = [m, l, f, z].join('/');
  if (key === img.key && (img.view || '') === view) return;
  if (img.texture) {
    const result = gpu.render(img, m, l, f, z, view);
    Object.assign(img, result, { key, view, hist: null });
    return;
  }
  const len = wasm.read(kind, m, l, f, z);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm.info(), len)));
  if (meta.error) throw Error(name + ' · ' + meta.error);
  const w = Math.max(1, meta.shape[0] >>> m),
    h = Math.max(1, meta.shape[1] >>> m);
  const raw = new (meta.float ? Float32Array : Uint8Array)(wasm.memory.buffer, wasm.pixels(), w * h * 4);
  Object.assign(img, { raw, meta: { ...meta, name }, w, h, key, hist: null });
}

function linear(x, space) {
  if (space === 'srgb') return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  if (space === 'gamma') return Math.max(0, x) ** 2.2;
  return x;
}
function display(x) {
  return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
}
// Hable's Uncharted 2 curve, normalized to the reference white at 11.2.
function filmic(x) {
  return (x * (0.15 * x + 0.05) + 0.004) / (x * (0.15 * x + 0.5) + 0.06) - 0.02 / 0.3;
}
function displayTransform({ tone, white = 4, output, gamma = 2.2, ev = 0 }) {
  const gain = 2 ** ev;
  const encode = output === 'linear' ? (x) => x : output === 'gamma' ? (x) => x ** (1 / gamma) : display;
  let curve;
  switch (tone) {
    case 'reinhard':
      curve = (x) => x / (1 + x);
      break;
    case 'extended': {
      const whiteSquared = white * white;
      curve = (x) => (x * (1 + x / whiteSquared)) / (1 + x);
      break;
    }
    case 'aces':
      // Narkowicz's per-channel approximation, matching the Python viewer.
      curve = (x) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
      break;
    case 'filmic': {
      const scale = 1 / filmic(11.2);
      curve = (x) => filmic(2 * x) * scale;
      break;
    }
    default:
      return (x) => 255 * encode(Math.min(1, Math.max(0, x * gain)));
  }
  // Negative HDR values can hit poles in the curves. Preserve them only in source readings.
  return (x) => (x > 0 ? (x === Infinity ? 255 : 255 * encode(Math.min(1, curve(x * gain)))) : 0);
}
// The overlay requests only the selected surface. Keep its counts across exposure,
// channel mask and tone changes, which do not affect the underlying linear samples.
function distribution(img, ev, axis = 'hist') {
  // At most two 640 KiB spatial grids per surface, reused by all waveform modes.
  if (!img.hist || img.hist.ev !== ev || img.hist.space !== img.space) img.hist = { ev, space: img.space };
  if (img.hist[axis]) return img.hist[axis];
  const { raw, meta, space } = img;
  // Parallel strips must use global coordinates so their bins can be added directly.
  const height = img.fullHeight ?? img.h;
  const rowOffset = img.rowOffset ?? 0;
  const positions = axis === 'hist' ? 1 : Math.min(256, axis === 'x' ? img.w : height);
  const rows = Array.from({ length: 5 }, () => new Uint32Array(positions * 128));
  const [intensity, red, green, blue, alpha] = rows;
  // Fold out-of-range samples into the end bins, including black in EV mode.
  function bin(x) {
    if (!(x > 0)) return 0;
    return ev
      ? Math.min(127, Math.max(0, Math.floor(64 + 4 * Math.log2(x))))
      : Math.min(127, Math.floor(x * 128));
  }
  const columns =
    axis === 'x'
      ? Uint16Array.from({ length: img.w }, (_, x) => Math.floor((x * positions) / img.w) * 128)
      : null;
  // Integer RGB and alpha have a bounded domain. Reuse tables across position axes.
  // Match the old PNG16 float decoder's rounding before applying the transfer curve.
  if (!meta.float && !img.hist.tables) {
    const size = meta.u16 ? 65536 : 256;
    const lut = meta.u16 ? new Float64Array(size) : new Float32Array(size);
    const rgbBins = new Uint8Array(size);
    const alphaBins = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      const value = meta.u16 ? Math.fround(i / 65535) : i / 255;
      lut[i] = linear(value, space);
      rgbBins[i] = bin(lut[i]);
      alphaBins[i] = bin(value);
    }
    img.hist.tables = { lut, rgbBins, alphaBins };
  }
  // Position-major storage keeps intensity bins contiguous for each source column or row.
  if (img.hist.tables) {
    const { lut, rgbBins, alphaBins } = img.hist.tables;
    for (let y = 0, i = 0; y < img.h; y++) {
      const offset = axis === 'y' ? Math.floor(((rowOffset + y) * positions) / height) * 128 : 0;
      for (let x = 0; x < img.w; x++, i += 4) {
        const base = columns ? columns[x] : offset;
        const r = raw[i],
          g = raw[i + 1],
          b = raw[i + 2];
        const luma = 0.2126 * lut[r] + 0.7152 * lut[g] + 0.0722 * lut[b];
        intensity[base + (ev ? bin(luma) : Math.min(127, (128 * luma) | 0))]++;
        red[base + rgbBins[r]]++;
        green[base + rgbBins[g]]++;
        blue[base + rgbBins[b]]++;
        alpha[base + alphaBins[raw[i + 3]]]++;
      }
    }
    img.hist[axis] = rows;
    return rows;
  }
  for (let y = 0, i = 0; y < img.h; y++) {
    const offset = axis === 'y' ? Math.floor(((rowOffset + y) * positions) / height) * 128 : 0;
    for (let x = 0; x < img.w; x++, i += 4) {
      const base = columns ? columns[x] : offset;
      const r = linear(raw[i], space);
      const g = linear(raw[i + 1], space);
      const b = linear(raw[i + 2], space);
      intensity[base + bin(0.2126 * r + 0.7152 * g + 0.0722 * b)]++;
      red[base + bin(r)]++;
      green[base + bin(g)]++;
      blue[base + bin(b)]++;
      alpha[base + bin(raw[i + 3])]++;
    }
  }
  img.hist[axis] = rows;
  return rows;
}
function paint(img, options) {
  const { meta, w, h, raw } = img;
  const space = options.space === 'auto' ? (meta.srgb ? 'srgb' : 'linear') : options.space;
  const scale = meta.float ? 1 : 1 / 255;
  const pixels = new Uint8ClampedArray(w * h * 4);
  const channel = ['r', 'g', 'b', 'a'].indexOf(options.channel);
  const [red, green, blue, alpha] = Array.from('rgba', (c) => options.channel.includes(c));
  const convert = displayTransform(options);
  const lut = meta.float ? null : Float32Array.from({ length: 256 }, (_, i) => linear(i / 255, space));
  const encoded = lut?.map(convert);
  for (let i = 0; i < raw.length; i += 4) {
    const r = lut ? lut[raw[i]] : linear(raw[i], space),
      g = lut ? lut[raw[i + 1]] : linear(raw[i + 1], space),
      b = lut ? lut[raw[i + 2]] : linear(raw[i + 2], space);
    if (channel >= 0) {
      pixels[i] =
        pixels[i + 1] =
        pixels[i + 2] =
          channel === 3
            ? raw[i + 3] * scale * 255
            : encoded
              ? encoded[raw[i + channel]]
              : convert(channel === 0 ? r : channel === 1 ? g : b);
    } else {
      pixels[i] = red ? (encoded ? encoded[raw[i]] : convert(r)) : 0;
      pixels[i + 1] = green ? (encoded ? encoded[raw[i + 1]] : convert(g)) : 0;
      pixels[i + 2] = blue ? (encoded ? encoded[raw[i + 2]] : convert(b)) : 0;
    }
    pixels[i + 3] = alpha && channel < 0 ? raw[i + 3] * scale * 255 : 255;
  }
  if (img.space !== space) img.hist = null;
  img.space = space;
  return { meta, w, h, pixels, key: img.key, view: img.view, space };
}
function sample(img, x, y) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return null;
  const i = (y * img.w + x) * 4;
  return Array.from(img.raw.subarray(i, i + 4));
}
function normalizedComponents(img, point, samples) {
  if (!samples) return [];
  if (img.normalized) return img.normalized(...point);
  if (img.inspect) return [];
  // Raster and block decoders expose expanded RGBA. Recover 16-bit raster codes
  // only when the decoder reports that precision explicitly.
  const bits = img.meta.float ? (/\b(?:Rgb|Rgba|L|La)16$/.test(img.meta.format) ? 16 : 0) : 8;
  if (!bits) return [];
  const max = 2 ** bits - 1;
  return samples.map((n, i) => {
    const integer = bits === 16 ? Math.round(n * max) : n;
    return { key: 'RGBA'[i], bits, integer, value: integer / max, decoded: true };
  });
}
// Compare original components, never the display transform or checkerboard.
function compare([a, b], frames, options) {
  if (!b) return;
  if (a.w !== b.w || a.h !== b.h) return 'Different dimensions · pixel diff unavailable';
  const threshold = Math.max(0, Number(options.threshold) || 0);
  const ca = a.meta.float ? 1 : 1 / 255,
    cb = b.meta.float ? 1 : 1 / 255;
  if (!options.channel) return 'No shared channels selected';
  const selected = Array.from(options.channel, (c) => 'rgba'.indexOf(c));
  let changed = 0,
    peak = 0;
  for (let i = 0; i < a.raw.length; i += 4) {
    let delta = 0;
    for (let k = 0; k < selected.length; k++) {
      const c = selected[k];
      const x = a.raw[i + c] * ca,
        y = b.raw[i + c] * cb;
      if (x !== y && !Object.is(x, y)) delta = Math.max(delta, Math.abs(x - y) || Infinity);
    }
    peak = Math.max(peak, delta);
    if (delta <= threshold) continue;
    changed++;
    if (options.mode === 'heat') {
      const t = Math.min(1, Math.sqrt(delta));
      const p = frames[0].pixels;
      p[i] = 255 * Math.min(1, t * 2);
      p[i + 1] = 255 * (1 - t);
      p[i + 2] = 0;
      p[i + 3] = 255;
    } else if (options.mode === 'binary' || options.highlight) {
      for (const f of frames) {
        f.pixels[i] = 255;
        f.pixels[i + 1] = 35;
        f.pixels[i + 2] = 85;
        f.pixels[i + 3] = 255;
      }
    }
  }
  return (
    changed.toLocaleString() +
    ' / ' +
    (a.w * a.h).toLocaleString() +
    ' changed · peak Δ ' +
    Number(peak.toPrecision(5))
  );
}
function inspectPoint(point) {
  const samples = images.map((img) => sample(img, ...point));
  return {
    point,
    samples,
    normalized: images.map((img, i) => normalizedComponents(img, point, samples[i])),
    native: images.map((img, i) => samples[i] && img.inspect?.(...point)),
  };
}
onmessage = async ({ data }) => {
  try {
    if (data.histogram) {
      const { index, ev, id, axis } = data.histogram;
      postMessage({ histogram: distribution(images[index], ev, axis), id });
      return;
    }
    if (data.point) {
      postMessage(inspectPoint(data.point));
      return;
    }
    const start = performance.now();
    if (data.files) images = await Promise.all(data.files.map((f) => open(f, data.decoder)));
    if (!images.length) return;
    for (const [index, img] of images.entries()) {
      const view = data.views?.[index] || '';
      select(img, data.images[index].selection, view);
      // Raster files have decoded RGBA samples, not a GPU storage header.
      if (!img.texture) {
        img.wasm ??= img.wasmRaster;
        const storage = gpu.rgba(img.raw, img.meta.float);
        const copy = img.raw.slice();
        const raw = new Uint8Array(copy.buffer, copy.byteOffset, copy.byteLength);
        img.texture = { shape: img.meta.shape, format: storage, srgb: img.meta.srgb, surface: () => raw };
        img.name = img.meta.name;
        img.original = {
          meta: { ...img.meta, source: storage.storage, layout: storage.layout },
          raw: copy,
          w: img.w,
          h: img.h,
        };
        img.meta = img.original.meta;
        img.view = '';
        img.key = '0/0/0/0';
      }
      img.meta.choices ??= Object.keys(gpu.views)
        .filter((k) => gpu.views[k].layout === img.meta.layout)
        .sort();
    }
    const decoded = performance.now();
    const frames = images.map((img, i) => paint(img, data.images[i].display));
    const stats = compare(images, frames, data.options);
    postMessage(
      {
        frames,
        stats,
        ms: decoded - start,
        total: performance.now() - start,
        initialSample: data.files && frames.length === 2 ? inspectPoint([0, 0]) : undefined,
      },
      frames.map((f) => f.pixels.buffer),
    );
  } catch (e) {
    postMessage({ error: e.message || String(e) });
  }
};
