const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const target = 'wasm32-unknown-unknown';
execFileSync('cargo', ['build', '--locked', '--release', '--target', target], { stdio: 'inherit' });
fs.copyFileSync('target/' + target + '/release/texture.wasm', 'media/texture.wasm');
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
fs.writeFileSync('third-party.txt', notices.join('\n\n---------------------------------------\n\n'));
