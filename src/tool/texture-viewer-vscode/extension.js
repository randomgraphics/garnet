const vscode = require('vscode');
const { workspace, window, Uri } = vscode;
const limit = 256 * 1024 * 1024;

async function read(uri) {
  if ((await workspace.fs.stat(uri)).size > limit) throw Error('File exceeds 256 MiB.');
  const bytes = await workspace.fs.readFile(uri);
  if (bytes.byteLength > limit) throw Error('File exceeds 256 MiB.');
  return {
    name: uri.path.split('/').pop(),
    buffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

function activate(context) {
  const root = Uri.joinPath(context.extensionUri, 'media');
  const provider = {
    openCustomDocument(uri) {
      return { uri, dispose() {} };
    },
    resolveCustomEditor(doc, panel) {
      return createView(panel, doc.uri);
    },
  };
  for (const type of ['garnet.texture', 'garnet.image']) {
    context.subscriptions.push(
      window.registerCustomEditorProvider(type, provider, { supportsMultipleEditorsPerDocument: true }),
    );
  }

  async function createView(panel, uri) {
    const view = panel.webview;
    view.options = { enableScripts: true, localResourceRoots: [root] };
    const disposables = [];
    let timer,
      revision = 0,
      disposed = false;
    panel.onDidDispose(() => {
      disposed = true;
      clearTimeout(timer);
      for (const d of disposables) d.dispose();
    });
    async function reload() {
      const ticket = ++revision;
      try {
        const files = await Promise.all([uri].map(read));
        if (!disposed && ticket === revision) await view.postMessage({ files });
      } catch (e) {
        if (!disposed && ticket === revision) await view.postMessage({ error: e.message });
      }
    }
    function watch(file) {
      const watcher = workspace.createFileSystemWatcher(
        new vscode.RelativePattern(Uri.joinPath(file, '..'), '*'),
      );
      const change = (f) => {
        if (f.toString() === file.toString()) {
          clearTimeout(timer);
          timer = setTimeout(reload, 180);
        }
      };
      disposables.push(
        watcher,
        watcher.onDidChange(change),
        watcher.onDidCreate(change),
        watcher.onDidDelete(change),
      );
    }
    watch(uri);
    disposables.push(
      view.onDidReceiveMessage(async (m) => {
        if (m?.action === 'ready' || m?.action === 'reload') await reload();
        if (m?.action === 'dock') await context.globalState.update('bottom', m.bottom === true);
      }),
    );
    const html = new TextDecoder().decode(await workspace.fs.readFile(Uri.joinPath(root, 'index.html')));
    const url = view.asWebviewUri(root).toString();
    view.html = html
      .replaceAll('@root', () => url)
      .replaceAll('@source', () => view.cspSource)
      .replace('@dock', context.globalState.get('bottom') ? 'bottom' : 'side');
  }
}
module.exports = { activate };
