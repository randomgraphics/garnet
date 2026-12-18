const { views } = require('./formats');
const { catalog, ids, length, decode } = require('./pixels');
const { decompress } = require('fzstd');
const { unzlibSync } = require('fflate');
const vk = ids.Vulkan;
const four = (b, i) => String.fromCharCode(...b.subarray(i, i + 4));
const astc = [
  '4x4',
  '5x4',
  '5x5',
  '6x5',
  '6x6',
  '8x5',
  '8x6',
  '8x8',
  '10x5',
  '10x6',
  '10x8',
  '10x10',
  '12x10',
  '12x12',
];
function range(data, offset, size) {
  if (!Number.isSafeInteger(offset + size) || size <= 0 || offset < 0 || offset + size > data.length)
    throw Error('Truncated texture surface');
  return data.subarray(offset, offset + size);
}
function parse(file, ext) {
  const bytes = new Uint8Array(file.buffer),
    view = new DataView(file.buffer);
  const u = (i) => view.getUint32(i, true),
    wide = (i) => Number(view.getBigUint64(i, true));
  let w,
    h,
    d = 1,
    mips = 1,
    layers = 1,
    faces = 1,
    format,
    start = 0,
    order = 'mip',
    srgb;
  if (file.raw) {
    ({ w, h, start } = file.raw);
    format = views[file.raw.format] ?? catalog[file.raw.format];
  } else if (ext === 'dds') {
    if (four(bytes, 0) !== 'DDS ' || u(4) !== 124) throw Error('Invalid DDS header');
    w = u(16);
    h = u(12);
    d = u(24) || 1;
    mips = u(28) || 1;
    faces = u(112) & 512 ? 6 : 1;
    order = 'layer';
    start = 128;
    if (four(bytes, 84) === 'DX10') {
      start = 148;
      layers = u(140);
      faces = u(136) & 4 ? 6 : 1;
      format = ids.DXGI[u(128)];
    } else if (u(80) & 4) {
      format =
        ids.D3D9[u(84)] ||
        vk[{ ATI1: 139, ATI2: 141, BC4U: 139, BC4S: 140, BC5U: 141, BC5S: 142 }[four(bytes, 84)]];
    } else {
      const [bits, r, g, b, a] = [88, 92, 96, 100, 104].map(u);
      const id = {
        '32/255/65280/16711680/4278190080': 32,
        '32/16711680/65280/255/4278190080': 21,
        '32/16711680/65280/255/0': 22,
        '32/255/65280/16711680/0': 33,
        '24/16711680/65280/255/0': 20,
        '16/63488/2016/31/0': 23,
        '16/31744/992/31/32768': 25,
        '16/3840/240/15/61440': 26,
        '8/255/0/0/0': 50,
        '8/0/0/0/255': 28,
        '16/65535/0/0/0': 81,
        '16/255/0/0/65280': 51,
      }[[bits, r, g, b, a].join('/')];
      format = ids.D3D9[id];
      if (bits === 24 && r === 255 && b === 16711680) format = vk[23];
    }
    if (!format) return;
  } else if (ext === 'ktx' || ext === 'ktx2') {
    const old = ext === 'ktx';
    if (
      four(bytes, 0) !== '\xabKTX' ||
      four(bytes, 4) !== (old ? ' 11\xbb' : ' 20\xbb') ||
      u(8) !== 0x0a1a0a0d
    )
      throw Error('Invalid KTX signature');
    const i = old ? 36 : 20;
    w = u(i);
    h = u(i + 4) || 1;
    d = u(i + 8) || 1;
    layers = u(i + 12) || 1;
    faces = u(i + 16);
    mips = u(i + 20) || 1;
    if (old) {
      if (u(12) !== 0x04030201) throw Error('Big-endian KTX requires byte swapping');
      start = 64 + u(60);
      order = 'ktx';
      format = ids.GL[u(28)];
      if (u(24) === 0x80e1 && u(16) === 0x1401) format = vk[44];
      if (!format) return;
    } else {
      if (!u(12)) return { basis: true, shape: [w, h, d, mips, layers, faces] };
      order = 'index';
      format = vk[u(12)];
    }
  } else if (ext === 'astc') {
    if (u(0) !== 0x5ca1ab13 || !bytes[6]) throw Error('Invalid ASTC header');
    w = u(7) & 0xffffff;
    h = u(10) & 0xffffff;
    d = u(12) >>> 8;
    start = 16;
    format =
      catalog[
        'Vulkan · ASTC_' +
          bytes[4] +
          'x' +
          bytes[5] +
          (bytes[6] === 1 ? '_UNORM_BLOCK' : 'x' + bytes[6] + '_UNORM_BLOCK_EXT')
      ];
  } else if (ext === 'pkm') {
    if (four(bytes, 0) !== 'PKM ') throw Error('Invalid PKM signature');
    start = 16;
    w = view.getUint16(12);
    h = view.getUint16(14);
    const type = view.getUint16(6);
    format = type === 0 ? ids.GL[0x8d64] : vk[[0, 147, 151, 151, 149, 153, 155, 154, 156][type]];
  } else if (ext === 'pvr') {
    if (u(0) !== 0x03525650) throw Error('Expected a PVR v3 header');
    h = u(24);
    w = u(28);
    d = u(32);
    layers = u(36);
    faces = u(40);
    mips = u(44);
    start = 52 + u(48);
    srgb = u(16) === 1;
    const id = u(8);
    if (u(12)) {
      const channels = four(bytes, 8).toUpperCase().replaceAll('\0', '');
      const name = [...channels].map((k, j) => k + bytes[12 + j]).join('');
      const type = [
        'UNORM',
        'SNORM',
        'UINT',
        'SINT',
        'UNORM',
        'SNORM',
        'UINT',
        'SINT',
        'UNORM',
        'SNORM',
        'UINT',
        'SINT',
        'SFLOAT',
        'UFLOAT',
      ][u(20)];
      format = catalog['Vulkan · ' + name + '_' + type];
    } else if (id <= 3)
      format = catalog['Metal · PVRTC_' + (id % 2 ? 'RGBA' : 'RGB') + '_' + (id < 2 ? 2 : 4) + 'BPP'];
    else if (id === 6) format = ids.GL[0x8d64];
    else if (id >= 27 && id < 41) format = catalog['Vulkan · ASTC_' + astc[id - 27] + '_UNORM_BLOCK'];
    else
      format =
        vk[
          {
            7: 133,
            8: 135,
            9: 135,
            10: 137,
            11: 137,
            12: 139,
            13: 141,
            14: 143,
            15: 145,
            19: 123,
            22: 147,
            23: 151,
            24: 149,
            25: 153,
            26: 155,
          }[id]
        ];
  } else return;
  if (!format) throw Error('Unsupported ' + ext.toUpperCase() + ' storage format');
  if (
    !w ||
    !h ||
    !d ||
    !layers ||
    ![1, 6].includes(faces) ||
    mips < 1 ||
    mips > 32 ||
    w > 32768 ||
    h > 32768 ||
    d > 65536 ||
    layers > 65536
  )
    throw Error('Invalid texture dimensions');
  const shape = [w, h, d, mips, layers, faces];
  const dims = (m) => [w, h, d].map((n) => Math.max(1, n >>> m));
  const stride = (m) => {
    const [a, b] = dims(m);
    return order === 'ktx' && !format.x && !format.video
      ? Math.ceil(length(format, a, 1) / 4) * 4 * b
      : length(format, a, b);
  };
  const slab = format.z || 1;
  const level = (m) => stride(m) * Math.ceil(dims(m)[2] / slab);
  let cache;
  function surface(m, l, f, z) {
    const [a, b, depth] = dims(m),
      c = Math.ceil(depth / slab),
      size = stride(m),
      i = l * faces + f;
    if (m >= mips || l >= layers || f >= faces || z >= depth || a * b > 67108864)
      throw Error('Surface out of range');
    z = Math.floor(z / slab);
    let pos = start;
    if (order === 'index') {
      const p = 80 + 24 * m,
        base = wide(p),
        n = wide(p + 8),
        method = u(44);
      if (!method) return range(bytes, base + checkedOffset(n, i * c + z, size), size);
      if (method !== 2 && method !== 3) throw Error('Unsupported KTX2 compression scheme');
      if (cache?.level !== m) {
        const total = wide(p + 16);
        if (total > 256 * 1024 * 1024 || total !== size * c * layers * faces)
          throw Error('Invalid compressed level size');
        const src = range(bytes, base, n),
          dest = new Uint8Array(total);
        const result = method === 2 ? decompress(src, dest) : unzlibSync(src, { out: dest });
        if (result.length !== total) throw Error('Invalid decompressed length');
        cache = { level: m, data: result };
      }
      return range(cache.data, (i * c + z) * size, size);
    }
    if (order === 'ktx') {
      for (let j = 0; j < m; j++) pos += 4 + Math.ceil(u(pos) / 4) * 4 * (layers === 1 ? faces : 1);
      const span = u(pos) * (layers === 1 ? faces : 1);
      const raw = range(bytes, pos + 4 + checkedOffset(span, i * c + z, size), size);
      const row = length(format, a, 1);
      if (!format.x && !format.video && row % 4) {
        const data = new Uint8Array(row * b),
          pitch = size / b;
        for (let j = 0; j < b; j++) data.set(raw.subarray(j * pitch, j * pitch + row), j * row);
        return data;
      }
      return raw;
    }
    if (order === 'layer') {
      for (let j = 0; j < mips; j++) pos += level(j) * (i + Number(j < m));
      pos += size * z;
    } else {
      for (let j = 0; j < m; j++) pos += level(j) * faces * layers;
      pos += size * (i * c + z);
    }
    return range(bytes, pos, size);
  }
  return { format, shape, surface, srgb: srgb ?? format.srgb };
}
function checkedOffset(span, i, size) {
  if ((i + 1) * size > span) throw Error('Truncated mip level');
  return i * size;
}
function render(img, m, l, f, z, view) {
  const { texture, wasm } = img;
  const { shape, format } = texture;
  const chosen = view ? (views[view] ?? catalog[view]) : format;
  if (chosen?.layout !== format.layout) throw Error('Incompatible pixel or block layout');
  const w = Math.max(1, shape[0] >>> m),
    h = Math.max(1, shape[1] >>> m);
  const src = texture.surface(m, l, f, z);
  const { raw, float, inspect, normalized, labels } = decode(wasm, chosen, src, w, h, z);
  const meta = {
    shape,
    name: img.name,
    float,
    format: chosen.storage + (chosen.name.includes('TYPELESS') && !chosen.aliases ? ' (TYPELESS)' : ''),
    srgb: view ? chosen.srgb : texture.srgb,
    labels,
    source: format.storage,
    alias: format.key,
    layout: format.layout,
  };
  return { w, h, raw, meta, inspect, normalized };
}
module.exports = { parse, render, catalog, views };
