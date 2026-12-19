// Run with node test/benchmark-scopes.js file.exr. Exclude decode and fixture preparation from timings.
const fs = require('node:fs');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const source = fs.readFileSync('media/worker.js', 'utf8');
const { select, distribution } = vm.runInThisContext(
  '(function(){let onmessage;' + source + '\nreturn {select,distribution};})()',
);
const file = fs.readFileSync(process.argv[2]);
const wasm = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('media/texture.wasm'))).exports;
const hdr = { wasm, kind: 6, name: 'input.exr', space: 'linear' };
const address = wasm.reserve(file.length);
new Uint8Array(wasm.memory.buffer, address, file.length).set(file);
select(hdr, [0, 0, 0, 0]);
function measure(label, img, ev) {
  for (const axis of ['hist', 'x', 'y']) {
    const samples = [];
    for (let i = 0; i < 4; i++) {
      img.hist = null;
      const start = performance.now();
      distribution(img, ev, axis);
      if (i) samples.push(performance.now() - start);
    }
    const start = performance.now();
    for (let j = 0; j < 1000; j++) distribution(img, ev, axis);
    console.log(
      label,
      img.w + 'x' + img.h,
      axis,
      samples.sort((a, b) => a - b)[1].toFixed(1) +
        ' ms median, cache ' +
        (performance.now() - start).toFixed(3) +
        ' us/call',
    );
  }
}
function preview(w, h) {
  const raw = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const src = 4 * ((y % hdr.h) * hdr.w + (x % hdr.w)),
        dst = 4 * (y * w + x);
      for (let c = 0; c < 4; c++) {
        const n = Math.max(0, hdr.raw[src + c]);
        raw[dst + c] = c === 3 ? 255 : Math.round(255 * Math.sqrt(n / (1 + n)));
      }
    }
  return { w, h, meta: {}, space: 'srgb', raw };
}
measure('EXR HDR (EV)', hdr, true);
measure('Derived RGBA8', preview(3840, 2160), false);
measure('Tiled RGBA8', preview(7680, 4320), false);
