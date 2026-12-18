// Desktop extension host only. All paths and revision names are passed as separate arguments.
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readFile, stat } = require('node:fs/promises');
const { dirname, basename, join } = require('node:path');
const limit = 256 * 1024 * 1024;
function git(file, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'git',
      args,
      {
        cwd: dirname(file),
        encoding: 'buffer',
        windowsHide: true,
        timeout: 90000,
        maxBuffer: limit,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          GIT_LFS_SKIP_SMUDGE: '0',
          GIT_LITERAL_PATHSPECS: '1',
        },
      },
      (error, out, err) => (error ? reject(Error(err?.toString().trim() || error.message)) : resolve(out)),
    );
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
async function resolvePointer(file, bytes, ask) {
  if (bytes.length > 1024) return bytes;
  const text = Buffer.from(bytes).toString('utf8');
  if (!text.startsWith('version https://git-lfs.github.com/spec/v1')) return bytes;
  const oid = /^oid sha256:([a-f0-9]{64})\r?$/m.exec(text)?.[1];
  const size = Number(/^size (\d+)\r?$/m.exec(text)?.[1]);
  if (!oid || !Number.isSafeInteger(size)) throw Error('Malformed Git LFS pointer.');
  if (size > limit) throw Error('Git LFS object exceeds 256 MiB.');
  // Respect linked worktrees and custom lfs.storage locations.
  const env = (await git(file, ['lfs', 'env'])).toString();
  const root = /^LocalMediaDir=(.+)$/m.exec(env)?.[1]?.trim();
  if (!root) throw Error('Cannot find Git LFS media directory.');
  const path = join(root, oid.slice(0, 2), oid.slice(2, 4), oid);
  let result;
  try {
    if ((await stat(path)).size !== size) throw Error('Git LFS object size mismatch.');
    result = await readFile(path);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    if (!(await ask(oid, size)))
      throw Error('Missing Git LFS object ' + oid + '. Fetch the revision with git lfs fetch and reload.');
    // Smudge only the exact pointer from the selected blob. No checkout or index writes.
    result = await git(file, ['lfs', 'smudge'], bytes);
  }
  if (result.length !== size || createHash('sha256').update(result).digest('hex') !== oid)
    throw Error('Git LFS content failed size or SHA-256 verification.');
  return result;
}
async function history(file, ref, ask) {
  if (!ref || /[\0\r\n]/.test(ref)) throw Error('Invalid Git revision.');
  const hash = (await git(file, ['rev-parse', '--verify', '--end-of-options', ref + '^{commit}']))
    .toString()
    .trim();
  if (!/^[a-f0-9]{40,64}$/.test(hash)) throw Error('Invalid Git commit.');
  const blob = hash + ':./' + basename(file);
  if (Number(await git(file, ['cat-file', '-s', blob])) > limit) throw Error('Git blob exceeds 256 MiB.');
  return resolvePointer(file, await git(file, ['cat-file', 'blob', blob]), ask);
}
module.exports = { history, resolvePointer };
