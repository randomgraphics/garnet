const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
function createLog(dir = os.tmpdir(), limit = 512 * 1024) {
  const file = path.join(dir, 'garnet-texture-viewer.log');
  let queue = Promise.resolve(),
    last = '',
    time = 0;
  const log = (entry) => {
    const now = Date.now();
    const key = entry.stage + ' ' + entry.issue;
    if (key === last && now - time < 5000) return queue;
    last = key;
    time = now;
    const line = JSON.stringify({ at: new Date(now).toISOString(), ...entry }) + '\n';
    // Serialize writes so a burst of decode errors cannot rotate away the last useful entry.
    queue = queue
      .then(async () => {
        const stat = await fs.lstat(file).catch((e) => {
          if (e.code !== 'ENOENT') throw e;
        });
        if (stat && (!stat.isFile() || stat.nlink !== 1)) return;
        if (stat && stat.size + Buffer.byteLength(line) > limit) await fs.rename(file, file + '.1');
        await fs.appendFile(file, line, { mode: 0o600 });
      })
      .catch(() => {});
    return queue;
  };
  return { file, log };
}
module.exports = { createLog };
