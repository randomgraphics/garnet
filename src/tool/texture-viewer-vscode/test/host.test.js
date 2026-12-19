const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { setTimeout: wait } = require('node:timers/promises');
test('virtual filesystem, delayed reads, reload after recreation, disposal', async (t) => {
  const posted = [],
    handlers = {},
    registered = {};
  let source = Buffer.from([1]),
    onmessage,
    dispose,
    delayed;
  const uri = (path) => ({ path, toString: () => path, scheme: 'virtual' });
  let defaults = false,
    listener;
  let associations = { '*.png': 'other.viewer', '*.custom': 'custom' };
  const vscode = {
    ConfigurationTarget: { Global: 1 },
    Uri: { joinPath: (base, ...parts) => uri([base.path, ...parts].filter(Boolean).join('/')) },
    commands: { registerCommand() {} },
    RelativePattern: class {},
    workspace: {
      getConfiguration: (group) =>
        group === 'workbench'
          ? { inspect: () => ({ globalValue: associations }), update: (_, value) => (associations = value) }
          : { get: () => defaults },
      onDidChangeConfiguration: (cb) => (listener = cb),
      fs: {
        stat: async () => ({ size: source?.length || 0 }),
        readFile: async (u) => {
          if (['media/index.html', 'media/viewer.css'].includes(u.path)) return fs.readFileSync(u.path);
          if (!source) throw Error('File missing');
          return delayed || source;
        },
      },
      createFileSystemWatcher: () =>
        Object.fromEntries(
          ['Change', 'Create', 'Delete']
            .map((k) => [
              'onDid' + k,
              (cb) => {
                handlers[k] = cb;
                return {
                  dispose() {
                    delete handlers[k];
                  },
                };
              },
            ])
            .concat([['dispose', () => {}]]),
        ),
    },
    window: {
      createOutputChannel: () => ({ appendLine() {} }),
      tabGroups: { onDidChangeTabs() {} },
      showInputBox: async () => 'HEAD',
      showOpenDialog: async () => [uri('dir/other.dds')],
      registerCustomEditorProvider: (id, p, options) => {
        assert.equal(options.webviewOptions.retainContextWhenHidden, true);
        registered[id] = p;
      },
    },
  };
  const preferences = new Map();
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync('extension.js', 'utf8'), {
    module: mod,
    require: (id) => {
      assert.equal(id, 'vscode');
      return vscode;
    },
    TextDecoder,
    ArrayBuffer,
    crypto: require('node:crypto').webcrypto,
    btoa,
    clearTimeout,
    setTimeout,
  });
  const disk = {};
  await mod.exports.activate(
    {
      extensionUri: uri(''),
      extension: { packageJSON: require('../package.json') },
      subscriptions: [],
      globalState: { get: (k) => preferences.get(k), update: (k, v) => preferences.set(k, v) },
    },
    null,
    null,
    undefined,
    disk,
  );
  defaults = true;
  await listener({ affectsConfiguration: () => true });
  assert.equal(associations['*.png'], 'garnet.image');
  associations['*.jpg'] = 'manual';
  defaults = false;
  await listener({ affectsConfiguration: () => true });
  assert.equal(associations['*.png'], 'other.viewer');
  assert.equal(associations['*.custom'], 'custom');
  assert.equal(associations['*.jpg'], 'manual');
  const view = {
    postMessage: (m) => posted.push(m),
    asWebviewUri: (u) => u,
    cspSource: 'https://test.invalid',
    onDidReceiveMessage: (cb) => {
      onmessage = cb;
      return { dispose() {} };
    },
  };
  const file = uri('dir/test.dds');
  await registered['garnet.texture'].resolveCustomEditor(
    { uri: file },
    { webview: view, onDidDispose: (cb) => (dispose = cb) },
  );
  assert.match(view.html, /class="bottom"/);
  assert.match(view.html, /data-grid="on"/);
  assert.match(view.html, /data-histogram="off"/);
  assert.match(view.html, /data-hist-scale="linear"/);
  await onmessage({ action: 'scopeMode', value: 'overlay' });
  await onmessage({ action: 'scopeAxis', value: 'y' });
  await onmessage({ action: 'scopeChannel', value: 'a' });
  await onmessage({ action: 'histScale', value: 'ev' });
  assert.equal(preferences.get('histScale'), 'ev');
  await onmessage({ action: 'histScale', value: 'invalid' });
  assert.equal(preferences.get('histScale'), 'ev');
  await onmessage({ action: 'histogram', enabled: true });
  assert.equal(preferences.get('histogram'), true);
  await onmessage({ action: 'histogram', enabled: false });
  assert.equal(preferences.get('histogram'), false);
  assert.match(view.html, /default-src 'none'/);
  assert.equal(view.options.localResourceRoots[0].path, 'media');
  let resolve;
  delayed = new Promise((r) => (resolve = r));
  const pending = onmessage({ action: 'ready' });
  await wait(2);
  delayed = null;
  source = Buffer.from([2]);
  await onmessage({ action: 'reload' });
  resolve(Buffer.from([1]));
  await pending;
  assert.equal(posted.length, 1);
  assert.equal(posted[0].files[0].path, 'dir/test.dds');
  assert.equal(new Uint8Array(posted[0].files[0].buffer)[0], 2);
  source = null;
  handlers.Delete(file);
  await wait(250);
  assert.equal(posted.at(-1).error, 'File missing');
  source = Buffer.from([3]);
  handlers.Create(file);
  handlers.Change(file);
  await wait(250);
  assert.equal(posted.length, 3);
  assert.equal(new Uint8Array(posted[2].files[0].buffer)[0], 3);
  await onmessage({ action: 'history' });
  assert.match(posted.at(-1).error, /trusted desktop/);
  await onmessage({ action: 'single' });
  assert.equal(posted.at(-1).files.length, 1);
  source = Uint8Array.of(99, 42, 98).subarray(1, 2);
  await onmessage({ action: 'reload' });
  assert.deepEqual([...new Uint8Array(posted.at(-1).files[0].buffer)], [42]);
  source = new Uint8Array(new SharedArrayBuffer(1));
  source[0] = 18;
  await onmessage({ action: 'reload' });
  const copied = posted.at(-1).files[0].buffer;
  source[0] = 0;
  assert.equal(new Uint8Array(copied)[0], 18);
  source = Buffer.alloc(1024 * 1024, 44);
  await onmessage({ action: 'compare' });
  const [first, second] = posted.at(-1).files;
  assert.equal(first.buffer, source.buffer);
  assert.notEqual(first.buffer, second.buffer);
  assert.deepEqual(new Uint8Array(second.buffer), new Uint8Array(source.buffer));
  dispose();
  assert.deepEqual(handlers, {});
  const provider = registered['garnet.image'];
  const bmp = { ...uri('dir/image.bmp'), scheme: 'file', fsPath: 'dir/image.bmp' };
  source = Buffer.from([66, 77, 1, 2]);
  const openPreview = async () => {
    const doc = provider.openCustomDocument(bmp);
    await provider.resolveCustomEditor(doc, { webview: view, onDidDispose: (cb) => (dispose = cb) });
    dispose();
    return view.html;
  };
  const html = await openPreview();
  assert.match(html, /data-hist-scale="ev"/);
  assert.match(html, /data-scope-mode="overlay"/);
  assert.match(html, /data-scope-axis="y"/);
  assert.match(html, /data-scope-channel="a"/);
  assert.match(html, /data-histogram="off"/);
  assert.ok(html.includes('data:image/bmp;base64,' + source.toString('base64')));
  assert.match(html, /<style nonce="[0-9a-f]{32}">/);
  source = Buffer.alloc(256 * 1024 + 1);
  assert.ok(!(await openPreview()).includes('id="preview"'));
  source = Buffer.from('version https://git-lfs.github.com/spec/v1');
  assert.ok(!(await openPreview()).includes('id="preview"'));

  await t.test('desktop PNG streaming honors chunk boundaries, reloads and file replacements', async () => {
    const png = { ...uri('dir/image.PNG'), scheme: 'file', fsPath: 'dir/image.PNG' };
    const mib = 1024 * 1024;
    source = { length: 32 * mib + 7 };
    const stat = { size: source.length, ino: 1, isFile: () => true };
    let closed = 0;
    const handle = {
      stat: async () => stat,
      close: async () => closed++,
      read: async (bytes, start, length, offset) => {
        const bytesRead = Math.min(length, mib);
        bytes[start] = Math.floor(offset / mib);
        return { bytesRead };
      },
    };
    disk.open = async () => handle;
    disk.stat = async () => stat;
    await provider.resolveCustomEditor(provider.openCustomDocument(png), {
      webview: view,
      onDidDispose: (cb) => (dispose = cb),
    });
    posted.length = 0;
    await onmessage({ action: 'ready' });
    assert.equal(posted[0].files[0].streamSize, source.length);
    assert.equal(posted.length, 10);
    for (const [i, message] of posted.slice(1).entries()) {
      assert.equal(message.streamId, posted[0].streamId);
      assert.equal(message.offset, i * 4 * mib);
      assert.equal(message.chunk.byteLength, i === 8 ? 7 : 4 * mib);
      const bytes = new Uint8Array(message.chunk);
      for (let j = 0; j < bytes.length; j += mib) assert.equal(bytes[j], 4 * i + j / mib);
    }
    assert.equal(closed, 1);
    disk.stat = async () => ({ ...stat, ino: 2 });
    await onmessage({ action: 'reload' });
    assert.match(posted.at(-1).error, /changed/);
    assert.equal(posted.at(-2).offset, 28 * mib);
    assert.equal(closed, 2);

    posted.length = 0;
    let resume;
    view.postMessage = (m) => {
      posted.push(m);
      if (posted.length === 2) return new Promise((resolve) => (resume = resolve));
    };
    const pending = onmessage({ action: 'reload' });
    await wait(0);
    handle.read = async () => ({ bytesRead: 0 });
    await onmessage({ action: 'reload' });
    resume(true);
    await pending;
    assert.equal(posted.length, 4);
    assert.match(posted.at(-1).error, /Truncated/);
    assert.equal(posted.at(-1).streamId, posted[2].streamId);
    assert.notEqual(posted[0].streamId, posted[2].streamId);
    assert.equal(closed, 4);
    dispose();
  });
});

test('diagnostic logs retain only two bounded files and coalesce repeated failures', async () => {
  const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'garnet-log-'));
  const { log, file } = require('../diagnostics').createLog(dir, 230);
  for (let n = 0; n < 12; n++) await log({ stage: 'render', issue: 'error' + n });
  await log({ stage: 'render', issue: 'error11' });
  assert.equal(fs.readdirSync(dir).length, 2);
  for (const target of [file, file + '.1']) assert.ok(fs.statSync(target).size <= 230);
  assert.equal(fs.readFileSync(file, 'utf8').match(/error11/g).length, 1);
});
