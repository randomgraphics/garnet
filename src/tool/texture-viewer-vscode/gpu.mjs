import { BasisUniversal, TranscoderTextureFormat } from '@h00w/basis-universal-transcoder';
import codec from '@h00w/basis-universal-transcoder/basis_capi_transcoder.wasm';
import containers from './containers.js';
import pixels from './pixels.js';

import arm from './astc.wasm';
pixels.initArm(arm);
export const { parse, render, views } = containers;
export async function basis(texture, bytes) {
  const [w, h, d, mips, layers, faces] = texture.shape;
  if (
    !w ||
    w > 32768 ||
    !h ||
    h > 32768 ||
    w * h > 67108864 ||
    d !== 1 ||
    mips > 32 ||
    layers > 65536 ||
    ![1, 6].includes(faces)
  )
    throw Error('Invalid Basis dimensions');
  const lib = await BasisUniversal.getInstance((imports) => WebAssembly.instantiate(codec, imports));
  const transcoder = lib.createKTX2Transcoder();
  if (!transcoder.init(bytes) || !transcoder.startTranscoding()) throw Error('Unsupported KTX2 Basis stream');
  const dfd = new DataView(bytes.buffer).getUint32(48, true);
  const srgb = bytes[dfd + 14] === 2;
  texture.format = pixels.ids.Vulkan[srgb ? 43 : 37];
  texture.srgb = srgb;
  texture.surface = (level, layer, face) => {
    const result = transcoder.transcodeImageLevel({
      level,
      layer,
      face,
      format: TranscoderTextureFormat.cTFRGBA32,
    });
    if (!result) throw Error('Unable to transcode Basis level');
    return result.data;
  };
}
export function rgba(bytes, float, u16) {
  return pixels.ids.Vulkan[u16 ? 91 : float ? 109 : 43];
}
