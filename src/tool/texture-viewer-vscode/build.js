const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const target = 'wasm32-unknown-unknown';
// SIMD128 maps to the host CPU (including ARM NEON). Keep a separate portable
// binary because engines without SIMD reject the entire module at validation.
for (const simd of [false, true]) {
  const env = { ...process.env };
  if (simd) env.RUSTFLAGS = ((env.RUSTFLAGS || '') + ' -C target-feature=+simd128').trim();
  execFileSync('cargo', ['build', '--locked', '--release', '--target', target], { stdio: 'inherit', env });
  fs.copyFileSync(
    'target/' + target + '/release/texture.wasm',
    simd ? 'media/texture-simd.wasm' : 'media/texture.wasm',
  );
}
const metadata = JSON.parse(
  execFileSync('cargo', ['metadata', '--locked', '--filter-platform', target, '--format-version=1'], {
    maxBuffer: 16 * 1024 * 1024,
  }),
);
// VSIX contains the compiled Rust dependencies. Collect their notices from the locked sources.
const notices = [];
for (const pkg of metadata.packages) {
  if (pkg.id === metadata.resolve.root) continue;
  // alloc-stdlib shares the Dropbox repository and license with alloc-no-stdlib.
  const owner =
    pkg.name === 'alloc-stdlib' ? metadata.packages.find((x) => x.name === 'alloc-no-stdlib') : pkg;
  const dir = path.dirname(owner.manifest_path);
  const names = fs
    .readdirSync(dir)
    .filter((n) => /^(LICENSE|LICENCE|COPYING|NOTICE)/i.test(n) && fs.statSync(path.join(dir, n)).isFile());
  if (!names.length) throw Error('Missing license for ' + pkg.name);
  notices.push(
    [
      pkg.name + ' ' + pkg.version,
      pkg.license,
      pkg.repository,
      ...names.map((n) => fs.readFileSync(path.join(dir, n), 'utf8')),
    ].join('\n'),
  );
}

for (const dep of ['fzstd', 'fflate'])
  notices.push(dep + '\n' + fs.readFileSync('node_modules/' + dep + '/LICENSE', 'utf8'));
notices.push(fs.readFileSync('mesa-license.txt', 'utf8'));
notices.push(
  'ASTC Encoder 5.3.0, Copyright Arm Limited. Apache 2.0. Single-thread WASI build, scheduler locks removed.',
);
notices.push('Basis Universal transcoder bindings\n' + fs.readFileSync('basis-license.txt', 'utf8'));
notices.push('Basis Universal, Copyright Binomial LLC, licensed under Apache 2.0. See Apache license above.');
fs.writeFileSync('third-party.txt', notices.join('\n\n---------------------------------------\n\n'));
const gpu = require('esbuild').buildSync({
  entryPoints: ['gpu.mjs'],
  bundle: true,
  external: ['fs'],
  define: { 'process.versions.node': 'undefined' },
  write: false,
  format: 'iife',
  globalName: 'gpu',
  loader: { '.wasm': 'binary' },
  minify: true,
}).outputFiles[0].text;
fs.writeFileSync('media/decoder.js', gpu + '\n' + fs.readFileSync('media/worker.js', 'utf8'));
const { views } = require('./formats');
const choices = Object.keys(views).sort();
fs.writeFileSync('media/views.json', JSON.stringify(choices));

require('./coverage');
