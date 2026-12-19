// Optional regeneration of the bundled ARM ASTC decoder. See README for source pin.
const fs = require('node:fs'),
  path = require('node:path');
const source = path.resolve(process.argv[2], 'Source');
const dir = path.resolve('target/astc-single');
fs.mkdirSync(dir, { recursive: true });
for (const name of fs.readdirSync(source).filter((n) => /^astcenc_.*\.(cpp|h)$/.test(n) || n === 'astcenc.h'))
  fs.copyFileSync(path.join(source, name), path.join(dir, name));
// WASI has no std::mutex. The worker always owns exactly one decoder thread,
// so remove locks and notifications from the private copy of the scheduler.
const header = path.join(dir, 'astcenc_internal_entry.h');
fs.writeFileSync(
  header,
  fs
    .readFileSync(header, 'utf8')
    .replace(
      /^\s*(?:std::(?:mutex|condition_variable|unique_lock|lock_guard)|m_complete\.|lck\.unlock|cblck\.unlock).*$/gm,
      '',
    ),
);
const files = fs
  .readdirSync(dir)
  .filter((x) => /^astcenc_.*\.cpp$/.test(x))
  .map((x) => path.join(dir, x));
require('node:child_process').execFileSync(
  process.env.ZIG || 'zig',
  [
    'c++',
    '-target',
    'wasm32-wasi',
    '-mexec-model=reactor',
    '-std=c++17',
    '-O3',
    '-DNDEBUG',
    '-DASTCENC_DECOMPRESS_ONLY',
    '-DASTCENC_SSE=0',
    '-DASTCENC_AVX=0',
    '-DASTCENC_POPCNT=0',
    '-DASTCENC_F16C=0',
    '-DASTCENC_NEON=0',
    '-fno-exceptions',
    '-fno-rtti',
    '-I',
    dir,
    'astc.cpp',
    ...files,
    '-Wl,--export=unpack',
    '-Wl,--export=malloc',
    '-Wl,--export=free',
    '-o',
    'astc.wasm',
    '-s',
  ],
  { stdio: 'inherit' },
);
