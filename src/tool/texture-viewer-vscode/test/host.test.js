const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const { setTimeout: wait } = require('node:timers/promises');
test('virtual filesystem, delayed reads, reload after recreation, disposal', async () => {
  const posted = [],
    handlers = {},
    registered = {};
  let source = Buffer.from([1]),
    onmessage,
    dispose,
    delayed;
  const uri = (path) => ({ path, toString: () => path, scheme: 'virtual' });
  const vscode = {
    Uri: { joinPath: (base, ...parts) => uri([base.path, ...parts].filter(Boolean).join('/')) },
    commands: { registerCommand() {} },
    RelativePattern: class {},
    workspace: {
      fs: {
        stat: async () => ({ size: source?.length || 0 }),
        readFile: async (u) => {
          if (u.path === 'media/index.html') return fs.readFileSync(u.path);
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
      showInputBox: async () => 'HEAD',
      registerCustomEditorProvider: (id, p) => (registered[id] = p),
    },
  };
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync('extension.js', 'utf8'), {
    module: mod,
    require: (id) => {
      assert.equal(id, 'vscode');
      return vscode;
    },
    TextDecoder,
    clearTimeout,
    setTimeout,
  });
  await mod.exports.activate({ extensionUri: uri(''), subscriptions: [], globalState: { get() {} } });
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
  dispose();
  assert.deepEqual(handlers, {});
});
