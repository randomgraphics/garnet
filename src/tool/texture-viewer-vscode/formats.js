// API enum names describe storage. Components below are listed from the low
// bit of a little-endian word, independently of each API's naming convention.
const enums = require('./formats.json');
const catalog = {},
  ids = {};
const block = (code, bytes, x = 4, y = 4) => ({ code, bytes, x, y });
const video = (bits, layout) => ({ video: layout, bits, bytes: bits === 8 ? 1 : 2 });
function fields(name, type = 'UNORM', reverse = false) {
  const parts = [...name.matchAll(/([RGBAIXLDS])(\d+)/g)];
  if (!parts.length) return;
  if (reverse) parts.reverse();
  let offset = 0;
  const channels = parts.map(([, key, b]) => {
    const bits = +b;
    const result = { key, bits, offset, type: key === 'S' ? 'UINT' : type };
    offset += bits;
    return result;
  });
  return { channels, bytes: offset / 8 };
}
function plain(name, type) {
  return fields(name, type === 'TYPELESS' ? 'UINT' : type);
}
function vk(n, v) {
  if (v >= 131 && v <= 184) {
    const [x, y] = n
      .match(/\d+x\d+/)?.[0]
      .split('x')
      .map(Number) || [4, 4];
    return block(v, /^(BC1_|BC4_|ETC2_R8G8B8(A1)?_|EAC_R11_)/.test(n) ? 8 : 16, x, y);
  }
  if (n.includes('PLANE'))
    return video(
      +n.match(/^G(\d+)/)[1],
      n
        .match(/([23])PLANE_(\d+)/)
        .slice(1)
        .join('-'),
    );
  if (n.includes('_422_')) return video(+n.match(/^[GB](\d+)/)[1], n[0] === 'G' ? 'YUY2' : 'UYVY');
  if (n.startsWith('PVRTC1')) return n.includes('2BPP') ? block(201, 8, 8) : block(202, 8);
  if (n.startsWith('ASTC')) return astc(n, n.includes('SRGB'));
  if (v === 122 || v === 123) return block(v, 4, 1, 1);
  if (v === 125) return fields('D24X8');
  if (v === 128) return fields('D16S8');
  if (v === 129) return fields('D24S8');
  if (v === 130) return fields('D32S8X24', 'FLOAT');
  if (n.includes('BFLOAT')) return fields('R16', 'BFLOAT');
  if (n.includes('FLOAT8')) return fields('R8', n.includes('E4M3') ? 'E4M3' : 'E5M2');
  if (n.includes('SFIXED5')) return fields('R16G16', 'FIXED');
  const [layout, type] = n.split('_');
  if (layout.includes('X') && n.includes('PACK'))
    return fields(layout.replace(/([RGBA]\d+)(X\d+)/g, '$2$1'), type);
  return fields(layout, type, n.endsWith('PACK32') || n.endsWith('PACK16') || n.endsWith('PACK8'));
}
function byVk(v) {
  return ids.Vulkan[v];
}
function dx(n, id) {
  if (n.startsWith('BC')) {
    const family = +n[2],
      codes = [0, 133, 135, 137, 139, 141, 143, 145];
    const desc = byVk(codes[family] + Number(/SRGB|SNORM|SF16/.test(n)));
    return n.endsWith('TYPELESS') ? { ...desc, integerBlock: true } : desc;
  }
  if (id === 26) return byVk(122);
  if (id === 67) return byVk(123);
  if (id === 68 || id === 69) return block(id + 140, 4, 2, 1);
  if (id === 89) return block(207, 4, 1, 1);
  if ([111, 112, 113, 114].includes(id))
    return fields({ 111: 'R4A4', 112: 'A4R4', 113: 'R8', 114: 'R8A8' }[id], 'UINT');
  if (id === 66) return fields('R1');
  if (id === 191) return fields('R4G4B4A4');
  const special = {
    19: ['R32G8X24', 'UINT'],
    20: ['D32S8X24', 'FLOAT'],
    21: ['R32X32', 'FLOAT'],
    22: ['X32G8X24', 'UINT'],
    44: ['R24G8', 'UINT'],
    45: ['D24S8'],
    46: ['R24X8'],
    47: ['X24G8', 'UINT'],
  };
  if (special[id]) return fields(...special[id]);
  if (id >= 100 && id !== 115) {
    const layout = {
      100: 'AYUV',
      101: 'Y410',
      102: 'Y416',
      103: '2-420',
      104: '2-420',
      105: '2-420',
      107: 'YUY2',
      108: 'YUY2',
      109: 'YUY2',
      110: '2-411',
      130: '2-422',
      131: '3-440',
      132: '3-444',
    }[id];
    if (layout)
      return video([101, 104, 108].includes(id) ? 10 : [102, 105, 109].includes(id) ? 16 : 8, layout);
    return;
  }
  const [layout, type] = n.split('_');
  return plain(layout, type);
}
function d3d(n, id) {
  if (id === 40 || id === 41) return fields(id === 40 ? 'R8A8' : 'R8', 'UINT');
  if (n === 'CxV8U8') return { ...fields('R8G8', 'SNORM'), normal: true };
  const codes = {
    20: 30,
    21: 44,
    22: 44,
    23: 4,
    25: 8,
    26: 1000340000,
    28: 1000470001,
    31: 64,
    32: 37,
    34: 77,
    35: 58,
    36: 91,
    60: 17,
    63: 38,
    64: 78,
    70: 124,
    80: 124,
    82: 126,
    85: 127,
    110: 92,
    111: 76,
    112: 83,
    113: 97,
    114: 100,
    115: 103,
    116: 109,
  };
  const layouts = {
    22: 'B8G8R8X8',
    24: 'B5G5R5X1',
    26: 'B4G4R4A4',
    27: 'B2G3R3',
    28: 'A8',
    29: 'B2G3R3A8',
    30: 'B4G4R4X4',
    33: 'R8G8B8X8',
    50: 'L8',
    51: 'L8A8',
    52: 'L4A4',
    71: 'D32',
    73: 'S1D15',
    75: 'S8D24',
    77: 'X8D24',
    79: 'S4X4D24',
    81: 'L16',
    84: 'D32',
    118: 'A1',
  };
  if (layouts[id]) return fields(layouts[id]);
  if (id === 61 || id === 62 || id === 67) {
    const d = fields({ 61: 'R5G5L6', 62: 'R8G8L8X8', 67: 'R10G10B10A2' }[id]);
    d.channels.forEach((c) => {
      if ('RGB'.includes(c.key)) c.type = 'SNORM';
    });
    return d;
  }
  if (n === 'A2B10G10R10_XR_BIAS') return block(207, 4, 1, 1);
  if (n === 'DXT2' || n === 'DXT4') return block(n === 'DXT2' ? 205 : 206, 16);
  if (n === 'UYVY' || n === 'YUY2') return video(8, n);
  if (n === 'R8G8_B8G8' || n === 'G8R8_G8B8') return block(n[0] === 'R' ? 208 : 209, 4, 2, 1);
  return byVk(codes[id] || { DXT1: 133, DXT3: 135, DXT5: 137 }[n]);
}
function astc(n, srgb) {
  const dim = n.match(/\d+x\d+(?:x\d+)?/)?.[0];
  if (!dim) return;
  const [x, y, z = 1] = dim.split('x').map(Number);
  const hdr = /SFLOAT|HDR/.test(n);
  if (hdr || z > 1) return { x, y, z, hdr, bytes: 16, arm: true };
  return byVk(enums.Vulkan['ASTC_' + dim + '_' + (srgb ? 'SRGB' : 'UNORM') + '_BLOCK']);
}
function metal(n) {
  if (n.startsWith('ASTC')) return astc(n, n.includes('sRGB'));
  if (n.startsWith('PVRTC')) return n.includes('2BPP') ? block(201, 8, 8) : block(202, 8);
  if (n.startsWith('BC'))
    return byVk([0, 133, 135, 137, 139, 141, 143, 145][+n[2]] + Number(/sRGB|Snorm|RGBFloat/.test(n)));
  const m = n.replace('_sRGB', '');
  const code = {
    RG11B10Float: 122,
    RGB9E5Float: 123,
    Depth16Unorm: 124,
    Depth32Float: 126,
    Stencil8: 127,
    Depth24Unorm_Stencil8: 129,
    Depth32Float_Stencil8: 130,
    EAC_R11Unorm: 153,
    EAC_R11Snorm: 154,
    EAC_RG11Unorm: 155,
    EAC_RG11Snorm: 156,
    EAC_RGBA8: 151,
    ETC2_RGB8: 147,
    ETC2_RGB8A1: 149,
  }[m];
  if (code) return byVk(code);
  if (m === 'GBGR422' || m === 'BGRG422') return video(8, m[0] === 'G' ? 'YUY2' : 'UYVY');
  if (m === 'X32_Stencil8' || m === 'X24_Stencil8') return fields(m[1] === '3' ? 'X32S8X24' : 'X24S8');
  if (m === 'BGR10_XR' || m === 'BGRA10_XR')
    return fields(m === 'BGR10_XR' ? 'B10G10R10X2' : 'X6B10X6G10X6R10X6A10', 'XR');
  const match = m.match(/^([RGBA0-9]+)(Unorm|Snorm|Uint|Sint|Float)$/);
  if (match)
    return fields(
      match[1].replace(/([RGBA]+)(\d+)/g, (_, keys, b) => [...keys].map((k) => k + b).join('')),
      match[2].toUpperCase(),
    );
}
function gl(n) {
  if (n.includes('FXT1')) return { x: 8, y: 4, bytes: 16, fxt: true };
  if (n === 'ATC_RGBA_EXPLICIT_ALPHA_AMD') return { x: 4, y: 4, bytes: 16, explicit: true };
  // Unsized GL formats need a transfer type. Use the conventional unsigned-byte
  // transfer representation for color and 24/8 for depth-stencil.
  const base = n.replace(/_(OES|MESA|EXT|NV)$/, '');
  const conventional = {
    RGB: 23,
    RGBA: 37,
    RED: 9,
    RG: 16,
    SRGB: 29,
    SRGB_ALPHA: 43,
    STENCIL_INDEX: 127,
    DEPTH_COMPONENT: 126,
  };
  if (conventional[base]) return { ...byVk(conventional[base]), assumed: true };
  if (base === 'INTENSITY') return { ...fields('I8'), assumed: true };
  if (base === 'DEPTH_STENCIL') return { ...fields('S8D24'), assumed: true };
  if (n === 'ATC_RGB_AMD') return block(203, 8);
  if (n === 'ATC_RGBA_INTERPOLATED_ALPHA_AMD') return block(204, 16);
  if (n === '3DC_X_AMD' || n === '3DC_XY_AMD') return byVk(n === '3DC_X_AMD' ? 139 : 141);
  if (n.endsWith('_APPLE')) return gl(n.slice(0, -6));
  if (/^(DUAL|QUAD)_/.test(n)) {
    const bits = +n.match(/\d+/)[0];
    if (n.includes('LUMINANCE_ALPHA')) return fields('R' + bits + 'G' + bits + 'B' + bits + 'A' + bits);
    return fields(
      (n.startsWith('DUAL') ? 'RG' : 'RGBA')
        .split('')
        .map((k) => k + bits)
        .join(''),
    );
  }
  const s = n.replace(/_(EXT|ARB|OES|NV|SGIX|ANGLE|KHR)$/, '');
  const srgb = n.includes('SRGB');
  if (n.includes('ASTC')) return astc(n, srgb);
  if (/PVRTC_.*V1/.test(n)) return n.includes('2BPP') ? block(201, 8, 8) : block(202, 8);
  if (n.includes('DXT')) return byVk({ 1: 133, 3: 135, 5: 137 }[s.at(-1)]);
  if (/RGTC|LATC/.test(n)) return byVk((s.endsWith('1') ? 139 : 141) + Number(s.includes('SIGNED')));
  if (n.includes('BPTC')) return byVk(s.includes('UNORM') ? 145 : s.includes('UNSIGNED') ? 143 : 144);
  if (n.includes('ETC1')) return block(0, 8);
  if (n.includes('ETC2')) return byVk(s.includes('PUNCH') ? 149 : s.includes('EAC') ? 151 : 147);
  if (n.includes('EAC')) return byVk((s.includes('RG11') ? 155 : 153) + Number(s.includes('SIGNED')));
  const map = {
    RGB565: 4,
    RGB5_A1: 6,
    RGB10_A2: 64,
    RGB10_A2UI: 68,
    R11F_G11F_B10F: 122,
    RGB9_E5: 123,
    SRGB8: 29,
    SRGB8_ALPHA8: 43,
    SR8: 15,
    SRG8: 22,
    DEPTH_COMPONENT16: 124,
    DEPTH_COMPONENT32F: 126,
    DEPTH32F_STENCIL8: 130,
    STENCIL_INDEX8: 127,
  };
  if (map[s]) return byVk(map[s]);
  if (s === 'DEPTH24_STENCIL8') return fields('S8D24');
  if (s === 'RGB4' || s === 'RGB5' || s === 'RGB10')
    return fields({ RGB4: 'X4B4G4R4', RGB5: 'X1B5G5R5', RGB10: 'R10G10B10X2' }[s]);
  if (s === 'RGBA4') return byVk(2);
  if (s === 'R3_G3_B2') return fields('B2G3R3');
  const cleaned = s
    .replace('DEPTH_COMPONENT', 'D')
    .replace('STENCIL_INDEX', 'S')
    .replace('LUMINANCE_ALPHA', 'LA')
    .replace('LUMINANCE', 'L')
    .replace('ALPHA', 'A')
    .replace('INTENSITY', 'I')
    .replaceAll('_', '');
  const match = cleaned.match(/^([LRGBAIDS0-9]*\d)(F|UI|I|SNORM)?$/);
  if (match)
    return fields(
      match[1].replace(/([LRGBAIDS]+)(\d+)/g, (_, ks, b) => [...ks].map((k) => k + b).join('')),
      { F: 'FLOAT', UI: 'UINT', I: 'SINT', SNORM: 'SNORM' }[match[2]],
    );
}
for (const [api, translate] of Object.entries({ Vulkan: vk, DXGI: dx, D3D9: d3d, Metal: metal, GL: gl })) {
  ids[api] = {};
  for (const [name, id] of Object.entries(enums[api])) {
    const def = translate(name, id);
    if (!def?.bytes) continue;
    const key = api + ' · ' + name;
    const format = { ...def, key, api, name, id, srgb: /SRGB|sRGB|^SRG?8/.test(name) };
    if (!def.video && !Number.isInteger(def.bytes * 8)) continue;
    format.layout = def.video
      ? def.bits + ':' + def.video.replace('UYVY', 'YUY2')
      : [def.bytes, def.x || 1, def.y || 1, def.z || 1].join('/');
    catalog[key] = format;
    ids[api][id] = format;
  }
}
// Use memory order, low bits first. Keep packing, color transfer and derived
// channels distinct even if two formats happen to have the same byte count.
function storageName(f) {
  if (f.channels) {
    const layout = f.channels.map((c) => c.key + c.bits).join('');
    const types = [
      ...new Set(
        f.channels
          .filter((c) => c.key !== 'X')
          .map((c) => (c.type === 'SFLOAT' ? 'FLOAT' : c.type === 'SRGB' ? 'UNORM' : c.type)),
      ),
    ];
    if (f.srgb) {
      if (types[0] === 'UNORM') types[0] = 'SRGB';
      else types.push('SRGB');
    }
    return layout + '_' + types.join('_') + (f.normal ? '_NORMAL_Z' : '');
  }
  if (f.video) return 'YUV_' + f.video.replace('-', 'PLANE_') + '_' + f.bits;
  if (f.integerBlock) return 'BLOCK_' + f.bytes / 4 + 'xUINT32_4x4';
  const transfer = f.srgb ? 'SRGB' : 'UNORM';
  if (f.arm || (f.code >= 157 && f.code <= 184))
    return 'ASTC_' + [f.x, f.y, ...(f.z > 1 ? [f.z] : [])].join('x') + '_' + (f.hdr ? 'HDR' : transfer);
  if (f.fxt) return 'FXT1_' + (f.name.startsWith('COMPRESSED_RGB_') ? 'RGB' : 'RGBA');
  if (f.explicit) return 'ATC_RGBA_EXPLICIT_ALPHA';
  if (f.code === 201 || f.code === 202)
    return (
      'PVRTC1_' +
      (/PVRTC_RGB_/.test(f.name) ? 'RGB' : 'RGBA') +
      '_' +
      (f.code === 201 ? 2 : 4) +
      'BPP_' +
      transfer
    );
  if (f.code >= 131 && f.code <= 156) {
    // Some APIs specify the transfer curve separately from the codec.
    return byVk(f.code)
      .name.replace(/_BLOCK$/, '')
      .replace(/_(UNORM|SRGB)$/, '_' + transfer);
  }
  const name = {
    0: 'ETC1_RGB',
    122: 'R11G11B10_UFLOAT',
    123: 'R9G9B9E5_UFLOAT',
    203: 'ATC_RGB',
    204: 'ATC_RGBA_INTERPOLATED_ALPHA',
    205: 'BC2_PREMULTIPLIED',
    206: 'BC3_PREMULTIPLIED',
    207: 'R10G10B10A2_XR_BIAS',
    208: 'R8G8_B8G8',
    209: 'G8R8_G8B8',
  }[f.code];
  if (!name) throw Error('Missing format name for ' + f.key);
  return name + (f.srgb ? '_SRGB' : '');
}
const views = Object.create(null);
for (const f of Object.values(catalog)) {
  // Named codecs can also contain packed fields, e.g. R9G9B9E5.
  const key = storageName(f)
    .replaceAll('_', ' ')
    .replace(/(\d)(?=[RGBAIXLDSE]\d)/g, '$1 ');
  f.storage = key;
  const view = (views[key] ??= { ...f, key, aliases: [] });
  if (view.layout !== f.layout) throw Error('Incompatible storage for ' + key);
  view.aliases.push(f.key);
}
module.exports = { catalog, ids, fields, block, views };
