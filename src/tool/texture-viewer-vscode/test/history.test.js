const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, readFileSync, renameSync, mkdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { history, resolvePointer } = require('../history');
test('Git reads exact blobs and resolves, fetches and authenticates historical LFS data', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'garnet-lfs-'));
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-q');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'commit.gpgsign', 'false');
  git('lfs', 'install', '--local');
  git('init', '--bare', '-q', 'origin.git');
  git('remote', 'add', 'origin', join(dir, 'origin.git'));
  git('lfs', 'track', '*.dds');
  const name = 'nested/with spaces.dds';
  mkdirSync(join(dir, 'nested'));
  const file = join(dir, name);
  const first = Buffer.from([1, 2, 3, 255]),
    second = Buffer.from([5, 6, 7, 0]);
  for (const data of [first, second]) {
    writeFileSync(file, data);
    writeFileSync(join(dir, 'plain.bin'), data);
    git('add', '.gitattributes', name, 'plain.bin');
    git('commit', '-qm', 'fixture');
  }
  git('lfs', 'push', '--all', 'origin');
  assert.deepEqual(await history(file, 'HEAD', () => false), second);
  assert.deepEqual(await history(file, 'HEAD~1', () => false), first);
  assert.deepEqual(await history(join(dir, 'plain.bin'), 'HEAD~1', () => false), first);
  const pointer = git('show', 'HEAD~1:' + name);
  const oid = /sha256:([a-f0-9]+)/.exec(pointer.toString())[1];
  const object = join(dir, '.git/lfs/objects', oid.slice(0, 2), oid.slice(2, 4), oid);
  renameSync(object, object + '.backup');
  await assert.rejects(
    history(file, 'HEAD~1', () => false),
    /Missing Git LFS/,
  );
  assert.deepEqual(await history(file, 'HEAD~1', () => true), first);
  assert.deepEqual(await resolvePointer(file, pointer, () => false), first);
  assert.deepEqual(readFileSync(file), second);
  writeFileSync(object, second);
  await assert.rejects(
    history(file, 'HEAD~1', () => false),
    /SHA-256/,
  );
  await assert.rejects(history(file, '--help', () => false));
});
